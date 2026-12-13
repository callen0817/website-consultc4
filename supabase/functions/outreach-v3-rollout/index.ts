/** Generate and safely adopt deterministic C4_OUTREACH_V3 drafts. Staff only. Never sends. */
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.25.76";
import { factsFromOpportunityRow, OUTREACH_V3_VERSION, renderOutreachV3 } from "../_shared/outreach-v3.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const Body = z.object({ mode: z.enum(["report", "generate", "replace"]), ids: z.array(z.string().uuid()).max(500).optional(), limit: z.number().int().min(1).max(250).optional() });
const COLS = "id,company,organization_type,contact_name,contact_title,email,contact_candidate_id,property_name,address,city,state,square_feet,recommended_services,existing_client,notes,notice_id,title,permit_relevance,permit_number,permit_type,permit_category,trigger,detected_project_type,lead_id,outreach_status,outreach_subject,outreach_body,outreach_url,is_demo,outreach_sent_at";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const cronTok = req.headers.get("x-c4-cron-token");
  if (cronTok) {
    const { data: okTok } = await db.rpc("verify_acquisition_cron_token", { _token: cronTok });
    if (!okTok) return json({ error: "Unauthorized" }, 401);
  } else {
    const { data: u } = await db.auth.getUser((req.headers.get("authorization") ?? "").replace("Bearer ", ""));
    if (!u?.user) return json({ error: "Staff sign-in required" }, 401);
    const { data: roles } = await db.from("user_roles").select("role").eq("user_id", u.user.id);
    if (!(roles ?? []).some((r: any) => ["admin", "staff"].includes(r.role))) return json({ error: "Forbidden" }, 403);
  }
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
  const { mode, ids, limit = 150 } = parsed.data;

  const rows: any[] = [];
  for (let from = 0; ; from += 1000) {
    let q = db.from("opportunities").select(COLS).eq("outreach_status", "READY_TO_SEND").eq("is_demo", false).is("outreach_sent_at", null).is("archived_at", null).is("promoted_lead_id", null).order("id").range(from, from + 999);
    if (ids?.length) q = q.in("id", ids);
    const { data, error } = await q; if (error) return json({ error: error.message }, 500);
    rows.push(...(data ?? [])); if ((data ?? []).length < 1000 || ids?.length) break;
  }
  const existing = new Map<string, any>();
  const maxVersions = new Map<string, number>();
  for (let i = 0; i < rows.length; i += 200) {
    const opportunityIds = rows.slice(i, i + 200).map((r) => r.id);
    const [{ data }, { data: versions, error: versionsError }] = await Promise.all([
      db.from("outreach_drafts").select("*").eq("generator", OUTREACH_V3_VERSION).in("opportunity_id", opportunityIds).order("version", { ascending: false }),
      db.from("outreach_drafts").select("opportunity_id,version").in("opportunity_id", opportunityIds).order("version", { ascending: false }),
    ]);
    if (versionsError) return json({ error: versionsError.message }, 500);
    for (const d of data ?? []) if (!existing.has(d.opportunity_id)) existing.set(d.opportunity_id, d);
    for (const d of versions ?? []) if (!maxVersions.has(d.opportunity_id)) maxVersions.set(d.opportunity_id, Number(d.version));
  }
  if (mode === "report") return json({ eligible: rows.length, generated: existing.size, remaining: rows.length - existing.size, emailsSent: 0, aiRequests: 0, statusChanges: 0, approvedDraftChanges: 0 });

  let generated = 0; let replaced = 0; let skipped = 0; const errors: string[] = [];
  const work = (mode === "generate" ? rows.filter((r) => !existing.has(r.id)) : rows.filter((r) => existing.has(r.id))).slice(0, limit);
  for (const r of work) {
    try {
      let draft = existing.get(r.id);
      if (!draft && mode === "generate") {
        let recipientContext: any = r.contact_name ? "DIRECT_PROJECT" : "UNKNOWN";
        if (r.contact_candidate_id) {
          const { data: c } = await db.from("contact_candidates").select("email_kind,project_relationship").eq("id", r.contact_candidate_id).maybeSingle();
          recipientContext = c?.email_kind === "GENERAL" ? "GENERAL_COMPANY" : /permit|project/i.test(c?.project_relationship ?? "") ? "DIRECT_PROJECT" : "COMPANY_PERSON";
        }
        const d = renderOutreachV3({ ...factsFromOpportunityRow(r), recipientContext });
        const nextVersion = (maxVersions.get(r.id) ?? 0) + 1;
        const { data, error } = await db.from("outreach_drafts").insert({
          opportunity_id: r.id, version: nextVersion, is_current: false, generator: OUTREACH_V3_VERSION,
          template_family: d.angle, template_version: OUTREACH_V3_VERSION, recipient_name: r.contact_name,
          recipient_role: d.role, recipient_email: r.email, subject: d.subject, body: d.body,
          evidence_snapshot: { facts: d.factsUsed, rules: d.rules, ai_requests: 0 }, status: "OPTIONAL_V3", contains_pricing: false,
        }).select("*").single();
        if (error) throw error; draft = data; generated++;
        maxVersions.set(r.id, nextVersion);
        const supersede = await db.from("outreach_drafts").update({ status: "SUPERSEDED", is_current: false }).eq("opportunity_id", r.id).eq("status", "OPTIONAL_V3").neq("id", draft.id);
        if (supersede.error) throw supersede.error;
        // A project entering the queue must not overwrite a staff draft.
        // Existing copy keeps the new version optional until explicit replacement.
        if (r.outreach_subject?.trim() || r.outreach_body?.trim()) continue;
        const h = await db.from("outreach_drafts").insert({ opportunity_id: r.id, version: nextVersion + 1, is_current: false, generator: "PRESERVED_PRE_V3", template_family: "PRESERVED", template_version: "PRE_V3", subject: r.outreach_subject ?? "", body: r.outreach_body ?? "", evidence_snapshot: { preserved_before_v3: true }, status: "SUPERSEDED", contains_pricing: false });
        if (h.error) throw h.error;
        const up = await db.from("opportunities").update({ outreach_subject: draft.subject, outreach_body: draft.body }).eq("id", r.id).eq("outreach_status", "READY_TO_SEND").is("outreach_sent_at", null);
        if (up.error) throw up.error;
        await db.from("outreach_drafts").update({ status: "ACTIVE_V3", is_current: true }).eq("id", draft.id);
      } else if (mode === "generate") { skipped++; }
      if (mode === "replace") {
        if (!draft || draft.status !== "OPTIONAL_V3") { skipped++; continue; }
        const { data: max } = await db.from("outreach_drafts").select("version").eq("opportunity_id", r.id).order("version", { ascending: false }).limit(1);
        const next = Number(max?.[0]?.version ?? 0) + 1;
        const h = await db.from("outreach_drafts").insert({ opportunity_id: r.id, version: next, is_current: false, generator: "PRESERVED_PRE_V3", template_family: "PRESERVED", template_version: "PRE_V3", subject: r.outreach_subject ?? "", body: r.outreach_body ?? "", evidence_snapshot: { preserved_before_v3: true }, status: "SUPERSEDED", contains_pricing: false });
        if (h.error) throw h.error;
        const up = await db.from("opportunities").update({ outreach_subject: draft.subject, outreach_body: draft.body }).eq("id", r.id).eq("outreach_status", "READY_TO_SEND").is("outreach_sent_at", null);
        if (up.error) throw up.error;
        await db.from("outreach_drafts").update({ status: "ACTIVE_V3", is_current: true }).eq("id", draft.id);
        replaced++;
      }
    } catch (e) { errors.push(`${r.id}: ${(e as Error).message}`); }
  }
  return json({ generator: OUTREACH_V3_VERSION, eligible: rows.length, generated, replaced, skipped, remaining: Math.max(0, rows.length - existing.size - generated), errors, emailsSent: 0, aiRequests: 0, statusChanges: 0, approvedDraftChanges: replaced });
});