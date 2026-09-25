/**
 * C4_OUTREACH_V2 rollout. Staff JWT only. Zero AI. Never sends anything.
 *
 * POST { mode: "report" | "apply" | "samples" }
 *  - report:  counts by current state and what each category will get
 *  - apply:   idempotent. Changes only the draft layer, never statuses:
 *               READY_TO_SEND with an approved message → message preserved exactly,
 *                 V2 stored as an optional version ("New personal version available")
 *               READY_TO_SEND without a message → V2 written as the message, status kept
 *               unsent editable drafts → V2 replaces the copy, old copy kept as history
 *               NOT_INTERESTED / closed states → untouched
 *               NOT_RESEARCHED → untouched now; V2 is generated when each is qualified
 *  - samples: 20 diverse V2 drafts from real records, with the facts/rules used; nothing saved
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { factsFromOpportunityRow, renderOutreachV2, OUTREACH_V2_VERSION } from "../_shared/outreach-v2.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

const EDITABLE = new Set(["RESEARCHED", "CONTACT_FOUND", "DRAFT_READY", "NEEDS_REVIEW"]);
const APPROVED = new Set(["READY_TO_SEND", "APPROVED"]);
const COLS =
  "id,company,organization_type,contact_name,contact_title,email,property_name,address,city,state,square_feet,recommended_services,existing_client,notes,notice_id,title,permit_relevance,permit_number,permit_type,permit_category,trigger,detected_project_type,lead_id,outreach_status,outreach_subject,outreach_body,outreach_url,source,source_market,is_demo,dedupe_key";

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const auth = req.headers.get("authorization") ?? "";
  let ok = false;
  if (auth.startsWith("Bearer ")) {
    const { data: u } = await admin.auth.getUser(auth.slice(7));
    if (u?.user) {
      const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", u.user.id);
      ok = (roles ?? []).some((r: Row) => r.role === "admin" || r.role === "staff");
    }
  }
  if (!ok) return json({ error: "Staff sign-in required" }, 401);

  let mode = "report";
  try {
    const body = await req.json();
    if (["report", "apply", "samples"].includes(body?.mode)) mode = body.mode;
    else if (body?.mode) return json({ error: "mode must be report, apply or samples" }, 400);
  } catch { /* default report */ }

  // Full paged read — never assume ≤ 1,000 rows.
  const rows: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from("opportunities").select(COLS).order("id").range(from, from + 999);
    if (error) return json({ error: error.message }, 500);
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  const companyCount = new Map<string, number>();
  const companyPlaces = new Map<string, Set<string>>();
  for (const r of rows) {
    const k = String(r.company ?? "").trim().toLowerCase();
    if (k) {
      companyCount.set(k, (companyCount.get(k) ?? 0) + 1);
      const place = String(r.address ?? r.property_name ?? "").trim().toLowerCase();
      if (place) {
        const places = companyPlaces.get(k) ?? new Set<string>();
        places.add(place);
        companyPlaces.set(k, places);
      }
    }
  }
  const facts = (r: Row) => {
    const companyKey = String(r.company ?? "").trim().toLowerCase();
    return factsFromOpportunityRow(r, {
      companyOpportunityCount: companyCount.get(companyKey) ?? 0,
      verifiedMultiProperty: (companyPlaces.get(companyKey)?.size ?? 0) >= 2,
    });
  };

  const existingV2 = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data } = await admin.from("outreach_drafts").select("opportunity_id").eq("generator", OUTREACH_V2_VERSION).range(from, from + 999);
    for (const d of data ?? []) existingV2.add(d.opportunity_id);
    if (!data || data.length < 1000) break;
  }

  const byState: Record<string, number> = {};
  const plan = { REGENERATE: 0, OFFER_OPTIONAL_V2: 0, GENERATE_NEW: 0, UNCHANGED: 0, V2_ON_QUALIFICATION: 0 };
  const classify = (r: Row) => {
    const st = String(r.outreach_status);
    const hasBody = Boolean(r.outreach_body && String(r.outreach_body).trim());
    if (st === "NOT_RESEARCHED") return "V2_ON_QUALIFICATION";
    if (APPROVED.has(st)) return hasBody ? "OFFER_OPTIONAL_V2" : "GENERATE_NEW";
    if (EDITABLE.has(st)) return hasBody ? "REGENERATE" : "GENERATE_NEW";
    return "UNCHANGED";
  };
  for (const r of rows) {
    const st = String(r.outreach_status);
    const key = `${st}${r.outreach_body ? "" : " (no draft)"}`;
    byState[key] = (byState[key] ?? 0) + 1;
    plan[classify(r) as keyof typeof plan]++;
  }
  const withEmail = rows.filter((r) => r.email).length;

  if (mode === "report") return json({ total: rows.length, withEmail, byState, plan, alreadyRolledOut: existingV2.size });

  if (mode === "samples") {
    // Diversity: one per (source market × angle × role × scope) combination, spread by seed.
    const seen = new Set<string>();
    const out: Row[] = [];
    const pool = rows.filter((r) => !r.is_demo && r.outreach_status !== "NOT_INTERESTED");
    pool.sort((a, b) => String(a.id).localeCompare(String(b.id)));
    for (const pass of [0, 1, 2]) {
      for (const r of pool) {
        if (out.length >= 20) break;
        const d = renderOutreachV2(facts(r));
        const key = pass === 0 ? `${r.source_market}|${d.angle}|${d.role}` : pass === 1 ? `${d.angle}|${d.scope}|${d.greeting}` : String(r.id);
        if (seen.has(key) || out.some((o) => o.id === r.id)) continue;
        seen.add(key);
        out.push({
          id: r.id, status: r.outreach_status, market: r.source_market, source: r.source,
          subject: d.subject, body: d.body, angle: d.angle, scope: d.scope, role: d.role,
          facts: d.factsUsed, rules: d.rules,
        });
      }
    }
    return json({ generator: OUTREACH_V2_VERSION, aiRequests: 0, samples: out });
  }

  /* ----------------------------------------------------------------- apply */
  const result = { regenerated: 0, optionalOffered: 0, generatedNew: 0, preservedApproved: 0, untouched: 0, skippedAlreadyDone: 0, errors: [] as string[] };
  for (const r of rows) {
    const action = classify(r);
    if (action === "UNCHANGED" || action === "V2_ON_QUALIFICATION") { result.untouched++; continue; }
    if (existingV2.has(r.id)) { result.skippedAlreadyDone++; continue; }
    try {
      const d = renderOutreachV2(facts(r));
      const snapshot = { facts: d.factsUsed, rules: d.rules, angle: d.angle, scope: d.scope, role: d.role, ai_requests: 0 };
      const base = {
        opportunity_id: r.id, generator: OUTREACH_V2_VERSION, template_family: d.angle, template_version: OUTREACH_V2_VERSION,
        subject: d.subject, body: d.body, evidence_snapshot: snapshot, contains_pricing: false, is_current: false,
        recipient_name: r.contact_name ?? null, recipient_role: d.role, recipient_email: r.email ?? null,
      };
      if (action === "OFFER_OPTIONAL_V2") {
        // Preserve the approved message exactly: keep a history copy, offer V2 alongside.
        const h = await admin.from("outreach_drafts").insert({ ...base, version: 1, generator: "LEGACY_V1", template_family: "LEGACY", template_version: "1.0.0", subject: r.outreach_subject ?? "", body: r.outreach_body, status: "APPROVED_PRESERVED", evidence_snapshot: { preserved_from: "opportunities.outreach_body" } });
        if (h.error) throw h.error;
        const v = await admin.from("outreach_drafts").insert({ ...base, version: 2, status: "OPTIONAL_V2" });
        if (v.error) throw v.error;
        result.optionalOffered++;
        result.preservedApproved++;
        continue;
      }
      if (action === "REGENERATE") {
        const h = await admin.from("outreach_drafts").insert({ ...base, version: 1, generator: "LEGACY_V1", template_family: "LEGACY", template_version: "1.0.0", subject: r.outreach_subject ?? "", body: r.outreach_body, status: "SUPERSEDED" });
        if (h.error) throw h.error;
      }
      // Only the copy changes; status and every decision stay exactly as they are.
      const { error } = await admin.from("opportunities").update({ outreach_subject: d.subject, outreach_body: d.body }).eq("id", r.id);
      if (error) throw error;
      const v = await admin.from("outreach_drafts").insert({ ...base, version: 2, status: "ACTIVE_V2" });
      if (v.error) throw v.error;
      if (action === "REGENERATE") result.regenerated++;
      else result.generatedNew++;
    } catch (e) {
      result.errors.push(`${r.id}: ${(e as Error).message}`);
    }
  }
  return json({ generator: OUTREACH_V2_VERSION, aiRequests: 0, emailsSent: 0, ...result });
});
