/**
 * Participant recovery from the SAME official NYC DOB sources C4 already uses.
 * - DOB NOW filings (w9ak-ipjd)   → DOB NOW Approved Permits (rbx6-tga4) by job_filing_number
 * - Legacy filings (ic3t-wcy2)    → DOB Permit Issuance (ipu4-2q9a) by job__
 * Joins on stable official identifiers only (never address matching). Adds the
 * permittee (licensed contractor), its published business phone and license, and
 * named owner representatives. Never removes or overwrites existing participants.
 * Auth: x-c4-ingest-token, x-c4-cron-token, or staff JWT. Body: { limit?, force? }
 */
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const NOW_SRC = "w9ak-ipjd"; const LEGACY_SRC = "ic3t-wcy2";
const s = (v: unknown) => { const t = String(v ?? "").replace(/\s+/g, " ").trim(); return t && !/^(n\/?a|not applicable|none|pr|null)$/i.test(t) ? t : null; };
const normName = (t: string) => t.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
const phoneFmt = (p: string | null) => { const d = (p ?? "").replace(/\D/g, ""); return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : null; };
const quote = (v: string) => `'${v.replace(/'/g, "''")}'`;

async function socrata(dataset: string, field: string, ids: string[]) {
  const url = new URL(`https://data.cityofnewyork.us/resource/${dataset}.json`);
  url.searchParams.set("$where", `${field} in (${ids.map(quote).join(",")})`);
  url.searchParams.set("$limit", "5000");
  const r = await fetch(url, { headers: { Accept: "application/json" } });
  if (!r.ok) throw new Error(`[${r.status}] ${dataset}: ${(await r.text()).slice(0, 200)}`);
  return (await r.json()) as Record<string, unknown>[];
}

type P = { role: string; name: string; source_field: string; phone: string | null; license: string | null; record: string };

function fromApproved(r: Record<string, unknown>): P[] {
  const rec = `rbx6-tga4:${s(r.work_permit) ?? s(r.job_filing_number)}`;
  const out: P[] = [];
  const lic = s(r.permittee_s_license_type);
  const biz = s(r.applicant_business_name);
  const person = [s(r.applicant_first_name), s(r.applicant_last_name)].filter(Boolean).join(" ") || null;
  if (biz) out.push({ role: "contractor", name: biz, source_field: "rbx6-tga4.applicant_business_name (permittee)", phone: null, license: lic ? `${lic} ${s(r.applicant_license) ?? ""}`.trim() : null, record: rec });
  if (person) out.push({ role: "contractor_person", name: person, source_field: "rbx6-tga4.applicant_first/last_name (permittee)", phone: null, license: null, record: rec });
  const ob = s(r.owner_business_name); const on = s(r.owner_name);
  if (ob) out.push({ role: "owner", name: ob, source_field: "rbx6-tga4.owner_business_name", phone: null, license: null, record: rec });
  if (on) out.push({ role: "owner_person", name: on, source_field: "rbx6-tga4.owner_name", phone: null, license: null, record: rec });
  return out;
}

function fromIssuance(r: Record<string, unknown>): P[] {
  const rec = `ipu4-2q9a:${s(r.permit_si_no) ?? s(r.job__)}`;
  const out: P[] = [];
  const lic = s(r.permittee_s_license_type);
  const phone = phoneFmt(s(r.permittee_s_phone__));
  const biz = s(r.permittee_s_business_name);
  const person = [s(r.permittee_s_first_name), s(r.permittee_s_last_name)].filter(Boolean).join(" ") || null;
  const license = lic ? `${lic} ${s(r.permittee_s_license__) ?? ""}`.trim() : null;
  if (biz) out.push({ role: "contractor", name: biz, source_field: "ipu4-2q9a.permittee_s_business_name", phone, license, record: rec });
  if (person) out.push({ role: "contractor_person", name: person, source_field: "ipu4-2q9a.permittee_s_first/last_name", phone, license, record: rec });
  const ob = s(r.owner_s_business_name);
  const on = [s(r.owner_s_first_name), s(r.owner_s_last_name)].filter(Boolean).join(" ") || null;
  if (ob) out.push({ role: "owner", name: ob, source_field: "ipu4-2q9a.owner_s_business_name", phone: null, license: null, record: rec });
  if (on) out.push({ role: "owner_person", name: on, source_field: "ipu4-2q9a.owner_s_first/last_name", phone: null, license: null, record: rec });
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  try {
    let ok = req.headers.get("x-c4-ingest-token") === Deno.env.get("OPPORTUNITY_INGEST_TOKEN") && !!Deno.env.get("OPPORTUNITY_INGEST_TOKEN");
    const cron = req.headers.get("x-c4-cron-token");
    if (!ok && cron) { const { data } = await db.rpc("verify_acquisition_cron_token", { _token: cron }); ok = !!data; }
    if (!ok) {
      const { data: u } = await db.auth.getUser((req.headers.get("authorization") ?? "").replace("Bearer ", ""));
      if (u?.user) { const { data: r } = await db.from("user_roles").select("role").eq("user_id", u.user.id); ok = (r ?? []).some((x: any) => ["admin", "staff"].includes(x.role)); }
    }
    if (!ok) return json({ error: "Unauthorized" }, 401);

    const body = await req.json().catch(() => ({}));
    const limit = Math.min(Number(body.limit) || 200, 400);
    const { data: opps, error } = await db.from("opportunities")
      .select("id,source,source_record_id,intel_project_id")
      .or(`source.ilike.%${NOW_SRC}%,source.ilike.%${LEGACY_SRC}%`)
      .is("participants_backfilled_at", null).not("source_record_id", "is", null)
      .order("created_at", { ascending: false }).limit(limit);
    if (error) throw error;

    const stats = { examined: 0, matched: 0, participants_added: 0, companies_added: 0, contacts_added: 0, phones_added: 0, relationships_added: 0, no_official_match: 0 };
    const now = new Date().toISOString();
    const groups = [
      { rows: (opps ?? []).filter((o) => o.source?.includes(NOW_SRC)), dataset: "rbx6-tga4", field: "job_filing_number", key: "job_filing_number", map: fromApproved },
      { rows: (opps ?? []).filter((o) => o.source?.includes(LEGACY_SRC)), dataset: "ipu4-2q9a", field: "job__", key: "job__", map: fromIssuance },
    ];
    for (const g of groups) {
      for (let i = 0; i < g.rows.length; i += 40) {
        const batch = g.rows.slice(i, i + 40);
        const recs = await socrata(g.dataset, g.field, batch.map((o) => String(o.source_record_id)));
        const byId = new Map<string, Record<string, unknown>[]>();
        for (const r of recs) { const k = String(r[g.key]); byId.set(k, [...(byId.get(k) ?? []), r]); }
        for (const o of batch) {
          stats.examined++;
          const rows = byId.get(String(o.source_record_id)) ?? [];
          if (!rows.length) stats.no_official_match++; else stats.matched++;
          const found = new Map<string, P>();
          for (const r of rows) for (const p of g.map(r)) { const k = `${p.role}|${normName(p.name)}`; if (!found.has(k) || (!found.get(k)!.phone && p.phone)) found.set(k, p); }
          const { data: existing } = await db.from("opportunity_participants").select("role,normalized_name").eq("opportunity_id", o.id);
          const have = new Set((existing ?? []).map((e: any) => `${e.role}|${e.normalized_name}`));
          const orgByPerson = new Map<string, string>();
          for (const p of found.values()) {
            const nn = normName(p.name);
            if (have.has(`${p.role}|${nn}`)) continue; // never duplicate or overwrite stronger evidence
            await db.from("opportunity_participants").insert({
              opportunity_id: o.id, role: p.role, name: p.name, normalized_name: nn, source_field: p.source_field,
              source: `NYC Department of Buildings — ${g.dataset}`, confidence: "HIGH", phone: p.phone, license: p.license, source_record: p.record, observed_at: now,
            });
            stats.participants_added++; if (p.phone) stats.phones_added++;
            if (p.role === "contractor" || p.role === "owner") {
              let { data: co } = await db.from("intel_companies").select("id,phone").eq("normalized_name", nn).maybeSingle();
              if (!co) {
                ({ data: co } = await db.from("intel_companies").insert({ canonical_name: p.name, normalized_name: nn, company_type: p.role === "contractor" ? "CONTRACTOR" : "OWNER", state: "NY", phone: p.phone, source_confidence: "OFFICIAL_PERMIT_RECORD", review_required: false }).select("id,phone").single());
                stats.companies_added++;
              } else if (!co.phone && p.phone) await db.from("intel_companies").update({ phone: p.phone }).eq("id", co.id);
              if (co && o.intel_project_id) {
                const { data: rel } = await db.from("intel_project_companies").select("id").eq("project_id", o.intel_project_id).eq("company_id", co.id).eq("role", p.role).maybeSingle();
                if (!rel) { await db.from("intel_project_companies").insert({ project_id: o.intel_project_id, company_id: co.id, role: p.role, source: g.dataset, source_field: p.source_field, source_record: p.record, confidence: "HIGH", link_method: "OFFICIAL_IDENTIFIER", review_required: false }); stats.relationships_added++; }
              }
              if (co) orgByPerson.set(p.role, co.id);
            }
          }
          // Named people become contacts only under the company the same official record names.
          for (const p of found.values()) {
            if (!p.role.endsWith("_person")) continue;
            const coId = orgByPerson.get(p.role.replace("_person", "")) ?? null;
            if (!coId) continue;
            const { data: ex } = await db.from("intel_contacts").select("id").eq("company_id", coId).ilike("full_name", p.name).maybeSingle();
            if (!ex) { await db.from("intel_contacts").insert({ company_id: coId, full_name: p.name, title: p.role === "contractor_person" ? `Permittee${p.license ? ` (${p.license})` : ""}` : "Owner representative", phone: p.phone, source: `NYC DOB ${g.dataset}`, source_url: `https://data.cityofnewyork.us/resource/${g.dataset}.json?${g.field}=${o.source_record_id}`, confidence: "OFFICIAL_RECORD" }); stats.contacts_added++; }
          }
          await db.from("opportunities").update({ participants_backfilled_at: now }).eq("id", o.id);
        }
      }
    }
    return json({ ...stats, examined: stats.examined, updated: stats.matched, created: stats.participants_added });
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
});
