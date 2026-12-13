/**
 * Phase 5B — SAM.gov direct-demand intelligence.
 *
 *   OFFICIAL GSA API -> RETAIN NOTICE -> CLASSIFY -> ENTITIES -> SIGNAL
 *   -> OPPORTUNITY (only when genuinely relevant, actionable and active) -> C4 REVIEWS
 *
 * Only the documented public API (https://api.sam.gov/opportunities/v2/search) is
 * used; SAM.gov HTML is never scraped. The API key lives server-side only.
 *
 * This function never contacts a buyer, never submits a response and never drafts a
 * bid. It classifies and organizes federal notices for human review.
 *
 * Auth: shared ingest token (x-c4-ingest-token) or a signed-in C4 staff JWT.
 *
 * POST body (all optional):
 *   { "windowDays": 90, "limit": 500, "requestBudget": 8, "dryRun": true,
 *     "queries": [{ "ncode": "541330" }, { "title": "laser scanning" }],
 *     "fetchDescriptions": true, "descriptionBudget": 0, "ptype": "o,k,p,r,s" }
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import {
  classifyNotice, classifyNoticeType, deadlineStatus, eligibilityReview,
  shouldCreateOpportunity, normCompany, normText,
} from "../_shared/sam-classify.ts";

const SOURCE_SLUG = "sam-gov-contract-opportunities";
const SOURCE_NAME = "SAM.gov — Contract Opportunities";
const AGENCY_SOURCE = "U.S. General Services Administration";
const DATASET = "Contract Opportunities (Get Opportunities Public API v2)";
const ENDPOINT = "https://api.sam.gov/opportunities/v2/search";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-c4-ingest-token, authorization",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

/** Default discovery set: broad enough to measure the market, narrow enough to stay inside a small request budget. */
const DEFAULT_QUERIES: Record<string, string>[] = [
  { title: "laser scanning" },
  { title: "scan to BIM" },
  { title: "point cloud" },
  { title: "as-built" },
  { title: "existing conditions" },
  { ncode: "541370" },
  { ncode: "541330" },
  { ncode: "541310" },
];

const mmddyyyy = (d: Date) =>
  `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}/${d.getFullYear()}`;

interface SamNotice {
  noticeId: string;
  title?: string;
  solicitationNumber?: string;
  fullParentPathName?: string;
  department?: string;
  subTier?: string;
  office?: string;
  postedDate?: string;
  type?: string;
  baseType?: string;
  archiveDate?: string;
  typeOfSetAside?: string;
  typeOfSetAsideDescription?: string;
  naicsCode?: string;
  naicsCodes?: string[];
  classificationCode?: string;
  active?: string;
  responseDeadLine?: string | null;
  description?: string;
  uiLink?: string;
  award?: Record<string, unknown> | null;
  pointOfContact?: Array<Record<string, unknown>> | null;
  placeOfPerformance?: Record<string, any> | null;
  resourceLinks?: string[] | null;
  officeAddress?: Record<string, any> | null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const apiKey = Deno.env.get("SAM_GOV_API_KEY");
  const expected = Deno.env.get("OPPORTUNITY_INGEST_TOKEN");
  const tokenOk = Boolean(expected) && req.headers.get("x-c4-ingest-token") === expected;

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  let staffOk = false;
  const authHeader = req.headers.get("authorization") ?? "";
  if (!tokenOk && authHeader.startsWith("Bearer ")) {
    const { data: userData } = await admin.auth.getUser(authHeader.replace("Bearer ", ""));
    if (userData?.user) {
      const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", userData.user.id);
      staffOk = (roles ?? []).some((r) => r.role === "admin" || r.role === "staff");
    }
  }
  if (!tokenOk && !staffOk) return json({ error: "Unauthorized" }, 401);
  if (!apiKey) {
    return json({
      error: "SAM_GOV_API_KEY is not configured",
      detail: "A free public API key from a SAM.gov account is required before any federal notice can be retrieved.",
    }, 503);
  }

  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { body = {}; }

  const windowDays = Math.min(Number(body.windowDays ?? 90), 365);
  const limit = Math.min(Number(body.limit ?? 500), 1000);
  const requestBudget = Math.min(Number(body.requestBudget ?? 8), 20);
  const dryRun = body.dryRun === true;
  const ptype = typeof body.ptype === "string" ? body.ptype : "o,k,p,r,s,a";
  const queries = Array.isArray(body.queries) && body.queries.length
    ? (body.queries as Record<string, string>[])
    : DEFAULT_QUERIES;

  const to = new Date();
  const from = new Date(to.getTime() - windowDays * 86_400_000);
  const startedAt = new Date().toISOString();

  const counts = {
    apiRequests: 0, retrieved: 0, unique: 0,
    high: 0, medium: 0, low: 0, irrelevant: 0,
    opportunitiesCreated: 0, opportunitiesUpdated: 0, candidatesRetained: 0,
    contactsCreated: 0, companiesCreated: 0, projectsCreated: 0, propertiesCreated: 0,
    expired: 0, active: 0, setAside: 0, contactAvailable: 0,
  };
  const serviceDistribution: Record<string, number> = {};
  const deliveryDistribution: Record<string, number> = {};
  const noticeTypeDistribution: Record<string, number> = {};
  const agencyDistribution: Record<string, number> = {};
  const falsePositiveThemes: Record<string, number> = {};
  const errors: string[] = [];
  const preview: Record<string, unknown>[] = [];

  const seen = new Map<string, SamNotice>();

  // "reclassify" replays notices already retained in federal_notice_candidates.
  // It spends ZERO API requests, so classification rules can be tuned and
  // re-measured against the same real sample without touching the daily quota.
  const mode = body.mode === "reclassify" ? "reclassify" : "fetch";

  if (mode === "reclassify") {
    let offset = 0;
    for (;;) {
      const { data, error } = await admin.from("federal_notice_candidates")
        .select("notice_id,raw").order("posted_date", { ascending: false, nullsFirst: false })
        .range(offset, offset + 499);
      if (error) { errors.push(`reclassify read: ${error.message}`); break; }
      for (const row of data ?? []) {
        const raw = row.raw as SamNotice | null;
        if (raw?.noticeId) seen.set(raw.noticeId, raw);
      }
      if (!data || data.length < 500) break;
      offset += 500;
    }
    counts.retrieved = seen.size;
  }

  for (const q of mode === "reclassify" ? [] : queries) {
    if (counts.apiRequests >= requestBudget) break;
    const params = new URLSearchParams({
      api_key: apiKey,
      postedFrom: mmddyyyy(from),
      postedTo: mmddyyyy(to),
      limit: String(Math.min(limit, 1000)),
      offset: "0",
      ptype,
      ...q,
    });
    counts.apiRequests++;
    try {
      const res = await fetch(`${ENDPOINT}?${params.toString()}`, { headers: { Accept: "application/json" } });
      const text = await res.text();
      if (!res.ok) {
        errors.push(`[${res.status}] ${JSON.stringify(q)}: ${text.slice(0, 300)}`);
        continue;
      }
      const data = JSON.parse(text) as { opportunitiesData?: SamNotice[]; totalRecords?: number };
      const list = data.opportunitiesData ?? [];
      counts.retrieved += list.length;
      for (const n of list) if (n?.noticeId && !seen.has(n.noticeId)) seen.set(n.noticeId, n);
    } catch (e) {
      errors.push(`${JSON.stringify(q)}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  counts.unique = seen.size;

  // Resumable processing: a run is bounded so it always finishes inside the
  // function's time budget. `remaining` tells the caller to run it again.
  const maxRecords = Math.min(Number(body.maxRecords ?? 250), 1000);
  if (body.skipExisting === true && mode === "fetch") {
    const ids = [...seen.keys()];
    for (let i = 0; i < ids.length; i += 200) {
      const { data } = await admin.from("federal_notice_candidates")
        .select("notice_id").in("notice_id", ids.slice(i, i + 200));
      for (const row of data ?? []) seen.delete(row.notice_id);
    }
  }
  let notices = [...seen.values()];
  const remaining = Math.max(0, notices.length - maxRecords);
  notices = notices.slice(0, maxRecords);

  /** Candidate rows are written in chunks — one round trip per 50 notices. */
  const candidateRows: Record<string, unknown>[] = [];


  /* ------------------------------------------------------------- entity helpers */

  const companyCache = new Map<string, string>();

  async function upsertCompany(name: string, type: string): Promise<string | null> {
    const normalized = normCompany(name);
    if (!normalized) return null;
    if (companyCache.has(normalized)) return companyCache.get(normalized)!;
    const { data: found } = await admin.from("intel_companies").select("id").eq("normalized_name", normalized).maybeSingle();
    if (found) { companyCache.set(normalized, found.id); return found.id; }
    const { data, error } = await admin.from("intel_companies")
      .insert({ canonical_name: name, normalized_name: normalized, company_type: type, source_confidence: "HIGH" })
      .select("id").single();
    if (error || !data) return null;
    counts.companiesCreated++;
    companyCache.set(normalized, data.id);
    await admin.from("intel_company_aliases").insert({
      company_id: data.id, alias: name, normalized_alias: normText(name),
      source: SOURCE_NAME, confidence: "HIGH",
    });
    return data.id;
  }

  /* --------------------------------------------------------- classify + persist */

  for (const n of notices) {
    const naics = [n.naicsCode, ...(n.naicsCodes ?? [])].filter(Boolean).map(String);
    const kind = classifyNoticeType(n.type ?? n.baseType);
    const c = classifyNotice({
      title: n.title, description: null, noticeType: n.type,
      naics, psc: n.classificationCode, setAside: n.typeOfSetAsideDescription,
    });
    const dl = deadlineStatus(n.responseDeadLine ?? null);
    const setAside = n.typeOfSetAsideDescription ?? n.typeOfSetAside ?? null;
    const elig = eligibilityReview(setAside);
    const contacts = (n.pointOfContact ?? []).filter((p) => p && (p.email || p.fullName));
    const decision = shouldCreateOpportunity({ relevance: c.relevance, actionable: kind.actionable, deadline: dl.status });

    if (c.relevance === "HIGH") counts.high++;
    else if (c.relevance === "MEDIUM") counts.medium++;
    else if (c.relevance === "LOW") counts.low++;
    else counts.irrelevant++;
    if (dl.status === "EXPIRED") counts.expired++; else if (dl.status !== "UNKNOWN") counts.active++;
    if (setAside) counts.setAside++;
    if (contacts.length) counts.contactAvailable++;
    noticeTypeDistribution[kind.label] = (noticeTypeDistribution[kind.label] ?? 0) + 1;
    if (c.falsePositiveTheme) falsePositiveThemes[c.falsePositiveTheme] = (falsePositiveThemes[c.falsePositiveTheme] ?? 0) + 1;
    if (c.relevance === "HIGH" || c.relevance === "MEDIUM") {
      for (const s of c.services) serviceDistribution[s] = (serviceDistribution[s] ?? 0) + 1;
      if (c.deliveryType) deliveryDistribution[c.deliveryType] = (deliveryDistribution[c.deliveryType] ?? 0) + 1;
      const agency = n.department ?? n.fullParentPathName?.split(".")[0] ?? "Unknown";
      agencyDistribution[agency] = (agencyDistribution[agency] ?? 0) + 1;
    }

    if (preview.length < 120) {
      preview.push({
        noticeId: n.noticeId, title: n.title, noticeType: kind.label, relevance: c.relevance,
        intent: kind.intent, services: c.services, delivery: c.deliveryType,
        deadline: n.responseDeadLine ?? null, deadlineStatus: dl.status, daysRemaining: dl.daysRemaining,
        agency: n.fullParentPathName ?? null, state: n.placeOfPerformance?.state?.code ?? null,
        setAside, contactAvailable: contacts.length > 0, naics, psc: n.classificationCode ?? null,
        reasons: c.reasons, opportunity: decision.create, decision: decision.reason,
        url: n.uiLink ?? null,
      });
    }

    if (dryRun) continue;

    const place = n.placeOfPerformance ?? {};
    const city = place.city?.name ?? null;
    const state = place.state?.code ?? place.state?.name ?? null;
    const street = place.streetAddress ?? null;

    // Everything retained: LOW / IRRELEVANT / expired notices stay as auditable
    // research evidence, without cluttering the active review queue.
    const candidate = {
      notice_id: n.noticeId,
      title: n.title ?? null,
      notice_type: kind.label,
      agency: n.fullParentPathName ?? n.department ?? null,
      office: n.office ?? null,
      posted_date: n.postedDate ?? null,
      response_deadline: n.responseDeadLine ?? null,
      relevance: c.relevance,
      intent_strength: kind.intent,
      reasons: c.reasons,
      service_match: c.services,
      delivery_type: c.deliveryType,
      set_aside: setAside,
      naics_codes: naics,
      psc_code: n.classificationCode ?? null,
      city, state,
      contact_available: contacts.length > 0,
      expired: dl.status === "EXPIRED",
      became_opportunity: decision.create,
      decision_reason: decision.reason,
      source_url: n.uiLink ?? null,
      retrieved_at: new Date().toISOString(),
      raw: n as unknown as Record<string, unknown>,
    };
    candidateRows.push(candidate);

    // Agency organization and published buyer contacts are recorded even when the
    // notice itself is historical — that is the account intelligence value.
    let agencyCompanyId: string | null = null;
    if (c.relevance === "HIGH" || c.relevance === "MEDIUM" || kind.signalType === "FEDERAL_AWARD") {
      const agencyName = n.subTier ?? n.department ?? n.fullParentPathName?.split(".")[0] ?? null;
      if (agencyName) agencyCompanyId = await upsertCompany(agencyName, "government");
      const awardee = (n.award as any)?.awardee?.name ?? null;
      if (awardee) await upsertCompany(String(awardee), "general-contractor");
      if (agencyCompanyId) {
        for (const p of contacts) {
          const email = p.email ? String(p.email) : null;
          const fullName = p.fullName ? String(p.fullName) : null;
          const { data: existingContact } = await admin.from("intel_contacts")
            .select("id").eq("company_id", agencyCompanyId)
            .eq("full_name", fullName ?? "").maybeSingle();
          if (existingContact) continue;
          const { error } = await admin.from("intel_contacts").insert({
            company_id: agencyCompanyId, full_name: fullName, title: p.title ? String(p.title) : null,
            email, phone: p.phone ? String(p.phone) : null,
            source: SOURCE_NAME, source_url: n.uiLink ?? null, confidence: "HIGH",
          });
          if (!error) counts.contactsCreated++;
        }
      }
    }

    if (!decision.create) continue;

    // A place of performance region is not an address — no property is fabricated.
    let propertyId: string | null = null;
    if (street) {
      const normalizedAddress = normText(`${street} ${city ?? ""} ${state ?? ""}`).replace(/\s+/g, "-");
      const { data: prop } = await admin.from("intel_properties").select("id").eq("normalized_address", normalizedAddress).maybeSingle();
      if (prop) propertyId = prop.id;
      else {
        const { data } = await admin.from("intel_properties").insert({
          normalized_address: normalizedAddress, source_address: street, street,
          city, state, country: place.country?.code ?? "USA", source_confidence: "MEDIUM",
        }).select("id").single();
        propertyId = data?.id ?? null;
        if (propertyId) counts.propertiesCreated++;
      }
    }

    let projectId: string | null = null;
    {
      const { data: existingProject } = await admin.from("intel_projects").select("id").eq("external_ref", n.noticeId).maybeSingle();
      if (existingProject) projectId = existingProject.id;
      else {
        const { data } = await admin.from("intel_projects").insert({
          property_id: propertyId, name: n.title ?? n.noticeId,
          description: `${kind.label} — ${n.fullParentPathName ?? ""}`.trim(),
          project_type: "federal-procurement", status: kind.label,
          external_ref: n.noticeId,
          service_delivery_type: c.deliveryType ?? "HYBRID",
          solicitation_date: n.postedDate ?? null,
          source_confidence: "HIGH",
        }).select("id").single();
        projectId = data?.id ?? null;
        if (projectId) counts.projectsCreated++;
      }
      if (projectId && agencyCompanyId) {
        await admin.from("intel_project_companies").upsert({
          project_id: projectId, company_id: agencyCompanyId, role: "OWNER",
          source: SOURCE_NAME, source_field: "fullParentPathName", source_record: n.noticeId,
          confidence: "HIGH", link_method: "AUTOMATIC", review_required: false,
        }, { onConflict: "project_id,company_id,role", ignoreDuplicates: true });
      }
    }

    const dedupe = `sam:${n.noticeId}`;
    const record = {
      title: n.title ?? n.noticeId,
      stage: "DISCOVERED",
      kind: "PROJECT",
      company: n.fullParentPathName ?? n.department ?? "Federal agency",
      organization_type: "government",
      address: street, city, state, country: "USA",
      source: SOURCE_NAME,
      source_url: n.uiLink ?? null,
      source_record_id: n.noticeId,
      source_agency: n.department ?? AGENCY_SOURCE,
      source_dataset: DATASET,
      source_market: "FEDERAL",
      source_retrieved_at: new Date().toISOString(),
      trigger: n.title ?? null,
      trigger_date: n.postedDate ? String(n.postedDate).slice(0, 10) : null,
      notice_id: n.noticeId,
      notice_type: kind.label,
      response_deadline: n.responseDeadLine ?? null,
      archive_date: n.archiveDate ?? null,
      naics_codes: naics,
      psc_code: n.classificationCode ?? null,
      set_aside: setAside,
      set_aside_code: n.typeOfSetAside ?? null,
      office: n.office ?? null,
      attachments: n.resourceLinks ?? [],
      award: (n.award ?? null) as Record<string, unknown> | null,
      eligibility_review: elig.review,
      relevance: c.relevance,
      relevance_reasons: c.reasons,
      recommended_services: c.services,
      recommended_service: c.services[0] ?? null,
      service_delivery_type: c.deliveryType,
      solicitation_number: n.solicitationNumber ?? null,
      intel_property_id: propertyId,
      intel_project_id: projectId,
      intel_company_id: agencyCompanyId,
      contact_name: contacts[0]?.fullName ? String(contacts[0].fullName) : null,
      contact_title: contacts[0]?.title ? String(contacts[0].title) : null,
      email: contacts[0]?.email ? String(contacts[0].email) : null,
      phone: contacts[0]?.phone ? String(contacts[0].phone) : null,
      contact_source: contacts.length ? SOURCE_NAME : null,
      contact_confidence: contacts.length ? "HIGH" : null,
      notes: [...c.reasons, elig.reason].filter(Boolean).join(" "),
      detail: n.title ?? null,
      dedupe_key: dedupe,
      outreach_status: "NOT_RESEARCHED",
      is_demo: false,
      last_activity_at: new Date().toISOString(),
    };

    const { data: existing } = await admin.from("opportunities")
      .select("id,signal_count,email,contact_name,phone,contact_title,outreach_status").eq("dedupe_key", dedupe).maybeSingle();

    let opportunityId: string;
    if (existing) {
      const patch = { ...record } as Record<string, unknown>;
      for (const key of ["stage", "outreach_status", "is_demo", "signal_count"]) delete patch[key];
      for (const key of ["email", "phone", "contact_name", "contact_title", "contact_source", "contact_confidence"]) {
        if (existing.email || existing[key] || !patch[key] || !["NOT_RESEARCHED", "APPROVED"].includes(existing.outreach_status)) delete patch[key];
      }
      const { error } = await admin.from("opportunities")
        .update({ ...patch, signal_count: (existing.signal_count ?? 1) + 1 })
        .eq("id", existing.id).eq("outreach_status", existing.outreach_status);
      if (error) { errors.push(`update ${dedupe}: ${error.message}`); continue; }
      opportunityId = existing.id;
      counts.opportunitiesUpdated++;
    } else {
      const { data, error } = await admin.from("opportunities").insert({ ...record, signal_count: 1 }).select("id").single();
      if (error) { errors.push(`insert ${dedupe}: ${error.message}`); continue; }
      opportunityId = data.id;
      counts.opportunitiesCreated++;
    }

    // Immutable evidence: one signal per retrieved version of the notice.
    const { data: signal } = await admin.from("opportunity_signals").insert({
      opportunity_id: opportunityId,
      source: SOURCE_NAME,
      source_url: n.uiLink ?? null,
      source_record_id: n.noticeId,
      source_agency: n.department ?? AGENCY_SOURCE,
      source_dataset: DATASET,
      trigger: n.title ?? null,
      trigger_date: n.postedDate ? String(n.postedDate).slice(0, 10) : null,
      signal_date: n.postedDate ? String(n.postedDate).slice(0, 10) : null,
      signal_type: kind.signalType,
      intent_strength: kind.intent,
      relevance: c.relevance,
      notice_type: kind.label,
      response_deadline: n.responseDeadLine ?? null,
      retrieved_at: new Date().toISOString(),
      summary: c.reasons.join(" "),
      metadata: {
        naics, psc: n.classificationCode ?? null, set_aside: setAside,
        solicitation_number: n.solicitationNumber ?? null,
        deadline_status: dl.status, days_remaining: dl.daysRemaining,
        attachments: n.resourceLinks ?? [], award: n.award ?? null,
      },
      is_demo: false,
    }).select("id").single();

    if (signal?.id) {
      const links: Record<string, unknown>[] = [];
      if (projectId) links.push({ signal_id: signal.id, entity_type: "PROJECT", entity_id: projectId, relationship: "EVIDENCE_FOR", match_basis: "SAM.gov notice id", confidence: "HIGH", link_method: "AUTOMATIC", source: SOURCE_NAME, source_record: n.noticeId });
      if (agencyCompanyId) links.push({ signal_id: signal.id, entity_type: "COMPANY", entity_id: agencyCompanyId, relationship: "NAMES_COMPANY", match_basis: "Contracting agency published in the notice", confidence: "HIGH", link_method: "AUTOMATIC", source: SOURCE_NAME, source_record: n.noticeId });
      if (propertyId) links.push({ signal_id: signal.id, entity_type: "PROPERTY", entity_id: propertyId, relationship: "OCCURS_AT", match_basis: "Street address published as place of performance", confidence: "MEDIUM", link_method: "AUTOMATIC", source: SOURCE_NAME, source_record: n.noticeId });
      if (links.length) await admin.from("intel_signal_links").upsert(links, { ignoreDuplicates: true });
    }
  }

  for (let i = 0; i < candidateRows.length; i += 50) {
    const chunk = candidateRows.slice(i, i + 50);
    const { error } = await admin.from("federal_notice_candidates")
      .upsert(chunk, { onConflict: "notice_id" });
    if (error) errors.push(`candidates ${i}-${i + chunk.length}: ${error.message}`);
    else counts.candidatesRetained += chunk.length;
  }

  const summary = {
    ...counts,
    mode,
    processed: notices.length,
    remaining,
    windowDays,
    window: { from: mmddyyyy(from), to: mmddyyyy(to) },
    noticeTypes: noticeTypeDistribution,
    services: serviceDistribution,
    delivery: deliveryDistribution,
    agencies: agencyDistribution,
    falsePositiveThemes,
    queries,
    errors: errors.slice(0, 20),
  };

  if (!dryRun) {
    await admin.from("permit_sync_runs").insert({
      source_slug: SOURCE_SLUG, market: "FEDERAL", agency: AGENCY_SOURCE, dataset: DATASET,
      window_days: windowDays, started_at: startedAt, finished_at: new Date().toISOString(),
      records_examined: counts.unique, relevant: counts.high + counts.medium,
      high: counts.high, medium: counts.medium, low: counts.low, not_relevant: counts.irrelevant,
      created: counts.opportunitiesCreated, enriched: counts.opportunitiesUpdated,
      quality: summary as unknown as Record<string, unknown>,
      error: errors.length ? errors[0] : null, dry_run: false,
    });
    await admin.from("opportunity_sources").update({
      status: errors.length && counts.unique === 0 ? "AVAILABLE" : "CONNECTED",
      last_run_at: new Date().toISOString(),
      last_run_summary: summary as unknown as Record<string, unknown>,
    }).eq("slug", SOURCE_SLUG);
  }

  return json({ dryRun, mode, remaining, summary, preview });
});
