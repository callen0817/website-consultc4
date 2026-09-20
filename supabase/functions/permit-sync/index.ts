/**
 * Phase 4A — live permit intelligence sync.
 *
 *   PUBLIC PERMIT DATA -> DETECT -> NORMALIZE -> DEDUPLICATE -> SCORE
 *   -> SERVICE MATCH -> OPPORTUNITY -> C4 REVIEWS
 *
 * Reuses the Phase 3 opportunity engine: records land as NOT_RESEARCHED with the
 * permit text as the trigger, then the admin hub scores and drafts them. This
 * function never sends outreach and never invents a fact the source did not supply.
 *
 * Auth: same shared secret as the n8n ingestion endpoint (x-c4-ingest-token), so a
 * scheduled n8n job can call it daily. There is no unauthenticated path.
 *
 * POST body (all optional):
 *   { "sources": ["miami-city-building-permits"], "windowDays": 30,
 *     "limit": 500, "dryRun": false, "useCursor": true }
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { fetchSource, type PermitRecord, type SourceConfig } from "../_shared/permit-adapters.ts";
import { classifyPermit, normalizeOrg, orgTypeForRole } from "../_shared/permit-classify.ts";
import { upsertPermitEntities } from "../_shared/permit-entities.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-c4-ingest-token, authorization",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const STREET: Record<string, string> = {
  street: "st", str: "st", avenue: "ave", av: "ave", boulevard: "blvd", road: "rd", drive: "dr",
  lane: "ln", court: "ct", place: "pl", terrace: "ter", parkway: "pkwy", highway: "hwy",
  north: "n", south: "s", east: "e", west: "w", suite: "", ste: "", unit: "", floor: "", fl: "",
};

const normalizeAddress = (address: string, city: string, state: string) =>
  `${address} ${city} ${state}`
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .split(/\s+/)
    .map((t) => (t in STREET ? STREET[t] : t))
    .filter(Boolean)
    .join("-");

/**
 * Identity for permit records. The property comes first on purpose: municipalities
 * issue several trade sub-permits for one job, and two agencies can publish the same
 * building. Keying on the normalized property merges them into one opportunity with
 * several pieces of evidence instead of near-duplicates. Only when no address is
 * published do we fall back to the source record id.
 */
const dedupeKey = (r: PermitRecord) => {
  const addr = normalizeAddress(r.address ?? "", r.city ?? "", r.state ?? "");
  if (r.address && addr) return `prop:${addr}`;
  return `rec:${normalizeOrg(r.sourceSlug) || r.sourceSlug}:${(r.recordId ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "")}`;
};

/** Market -> city/state defaults, used only when the record omits them. */
const MARKET_CITY: Record<string, string> = {
  Miami: "Miami", "New York": "New York", Atlanta: "Atlanta", Houston: "Houston", "Los Angeles": "Los Angeles",
};
const MARKET_STATE: Record<string, string> = {
  Miami: "FL", "New York": "NY", Atlanta: "GA", Houston: "TX", "Los Angeles": "CA",
};

interface Quality {
  address: number; description: number; square_feet: number; valuation: number;
  owner: number; architect: number; contractor: number; status: number;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  // Two authenticated callers, no anonymous path: the scheduled n8n job presents the
  // shared ingest token, a signed-in C4 staff member presents their own JWT.
  const expected = Deno.env.get("OPPORTUNITY_INGEST_TOKEN");
  const tokenOk = Boolean(expected) && req.headers.get("x-c4-ingest-token") === expected;
  let staffOk = false;
  const authHeader = req.headers.get("authorization") ?? "";
  if (!tokenOk && authHeader.startsWith("Bearer ")) {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false },
    });
    const { data: userData } = await admin.auth.getUser(authHeader.replace("Bearer ", ""));
    if (userData?.user) {
      const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", userData.user.id);
      staffOk = (roles ?? []).some((r) => r.role === "admin" || r.role === "staff");
    }
  }
  if (!tokenOk && !staffOk) return json({ error: "Unauthorized" }, 401);

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const windowDays = Number(body.windowDays ?? 30);
  const limit = Math.min(Number(body.limit ?? 500), 2000);
  const dryRun = body.dryRun === true;
  const useCursor = body.useCursor !== false;
  const wanted = Array.isArray(body.sources) ? (body.sources as string[]) : null;

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  const { data: sources, error: sourceError } = await supabase
    .from("opportunity_sources")
    .select("slug,market,agency,dataset,adapter,endpoint,cursor_field,record_url_template,status,last_cursor")
    .eq("category", "permits")
    .in("status", ["CONNECTED", "AVAILABLE"]);
  if (sourceError) return json({ error: sourceError.message }, 500);

  const selected = (sources ?? []).filter((s) => (wanted ? wanted.includes(s.slug) : true) && s.endpoint && s.adapter !== "csv");
  if (selected.length === 0) return json({ error: "No connectable permit sources matched" }, 400);

  const results: Record<string, unknown>[] = [];

  for (const s of selected) {
    const config: SourceConfig = {
      slug: s.slug,
      market: s.market ?? "",
      agency: s.agency ?? "",
      dataset: s.dataset ?? "",
      adapter: s.adapter === "socrata" ? "socrata" : "arcgis",
      endpoint: s.endpoint!,
      cursorField: s.cursor_field ?? "issued_date",
      recordUrlTemplate: s.record_url_template,
      city: MARKET_CITY[s.market ?? ""] ?? s.market ?? undefined,
      state: MARKET_STATE[s.market ?? ""] ?? undefined,
    };

    const startedAt = new Date().toISOString();
    const quality: Quality = { address: 0, description: 0, square_feet: 0, valuation: 0, owner: 0, architect: 0, contractor: 0, status: 0 };
    const counts = { examined: 0, relevant: 0, high: 0, medium: 0, low: 0, notRelevant: 0, created: 0, enriched: 0 };
    const entities = { propertiesCreated: 0, projectsCreated: 0, companiesCreated: 0, withCoordinates: 0, spatialPending: 0, spatialUnavailable: 0 };
    let maxCursor: string | null = null;
    let records: PermitRecord[] = [];

    try {
      records = await fetchSource(config, {
        windowDays,
        limit,
        cursor: useCursor ? s.last_cursor : null,
        appToken: Deno.env.get("SOCRATA_APP_TOKEN") ?? null,
      });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      console.error(`permit-sync ${s.slug} failed: ${message}`);
      await supabase.from("permit_sync_runs").insert({
        source_slug: s.slug, market: s.market, agency: s.agency, dataset: s.dataset,
        window_days: windowDays, started_at: startedAt, finished_at: new Date().toISOString(),
        error: message, dry_run: dryRun,
      });
      results.push({ source: s.slug, status: "error", error: message });
      continue;
    }

    for (const r of records) {
      counts.examined++;
      if (r.address) quality.address++;
      if (r.description) quality.description++;
      if (r.squareFeet != null) quality.square_feet++;
      if (r.valuation != null) quality.valuation++;
      if (r.permitStatus) quality.status++;
      if (r.participants.some((p) => p.role === "owner")) quality.owner++;
      if (r.participants.some((p) => p.role === "architect")) quality.architect++;
      if (r.participants.some((p) => p.role === "contractor")) quality.contractor++;

      const cursorValue = r.lastUpdate ?? r.issuedDate ?? r.filedDate;
      if (cursorValue && (!maxCursor || cursorValue > maxCursor)) maxCursor = cursorValue;

      const c = classifyPermit({
        description: r.description,
        permitType: r.permitType,
        propertyType: r.propertyType,
        squareFeet: r.squareFeet,
        valuation: r.valuation,
      });

      if (c.relevance === "NOT_RELEVANT") { counts.notRelevant++; continue; }
      counts.relevant++;
      if (c.relevance === "HIGH") counts.high++;
      else if (c.relevance === "MEDIUM") counts.medium++;
      else counts.low++;

      if (dryRun) continue;

      // The company on the record is the strongest named organization available;
      // when the source names nobody, the property itself carries the opportunity.
      const lead = r.participants.find((p) => p.role === "architect")
        ?? r.participants.find((p) => p.role === "owner")
        ?? r.participants.find((p) => p.role === "developer")
        ?? r.participants.find((p) => p.role === "contractor")
        ?? r.participants[0]
        ?? null;

      const key = dedupeKey(r);
      const record = {
        title: r.address ?? r.permitNumber ?? r.recordId,
        stage: "DISCOVERED",
        kind: "PROJECT",
        company: lead?.name ?? r.address ?? r.dataset,
        organization_type: lead ? orgTypeForRole(lead.role) : null,
        property_name: r.address,
        address: r.address,
        city: r.city,
        state: r.state,
        country: "USA",
        source: `${r.agency} — ${r.dataset}`,
        source_url: r.recordUrl,
        source_record_id: r.recordId,
        source_agency: r.agency,
        source_dataset: r.dataset,
        source_market: r.market,
        source_retrieved_at: new Date().toISOString(),
        trigger: r.description,
        trigger_date: r.issuedDate ?? r.filedDate ?? r.appliedDate,
        square_feet: r.squareFeet,
        permit_number: r.permitNumber,
        permit_type: r.permitType,
        permit_status: r.permitStatus,
        permit_valuation: r.valuation,
        permit_applied_date: r.appliedDate,
        permit_filed_date: r.filedDate,
        permit_issued_date: r.issuedDate,
        permit_last_update: r.lastUpdate,
        permit_relevance: c.relevance,
        permit_category: c.category?.slug ?? null,
        recommended_services: c.services,
        recommended_service: c.services[0] ?? null,
        recommended_equipment: c.equipmentHint,
        notes: c.reasons.join(" "),
        detail: r.description,
        dedupe_key: key,
        outreach_status: "NOT_RESEARCHED",
        is_demo: false,
        last_activity_at: new Date().toISOString(),
      };

      const { data: existing } = await supabase
        .from("opportunities")
        .select("id,signal_count")
        .eq("dedupe_key", key)
        .maybeSingle();

      let id: string;
      if (existing) {
        const patch: Record<string, unknown> = {
          signal_count: (existing.signal_count ?? 1) + 1,
          last_activity_at: record.last_activity_at,
          permit_status: record.permit_status,
          permit_last_update: record.permit_last_update,
          permit_relevance: record.permit_relevance,
          permit_category: record.permit_category,
          outreach_status: "NOT_RESEARCHED",
        };
        for (const field of ["square_feet", "permit_valuation", "trigger", "trigger_date", "address", "city", "source_url", "permit_issued_date", "permit_filed_date"] as const) {
          const v = (record as Record<string, unknown>)[field];
          if (v !== null && v !== undefined && v !== "") patch[field] = v;
        }
        const { error } = await supabase.from("opportunities").update(patch).eq("id", existing.id);
        if (error) { console.error(`update ${key}: ${error.message}`); continue; }
        id = existing.id;
        counts.enriched++;
      } else {
        const { data, error } = await supabase.from("opportunities").insert(record).select("id").single();
        if (error) { console.error(`insert ${key}: ${error.message}`); continue; }
        id = data.id;
        counts.created++;
      }

      const { data: signalRow } = await supabase.from("opportunity_signals").insert({
        opportunity_id: id,
        source: `${r.agency} — ${r.dataset}`,
        source_url: r.recordUrl,
        source_record_id: r.recordId,
        source_agency: r.agency,
        source_dataset: r.dataset,
        trigger: r.description,
        trigger_date: r.issuedDate ?? r.filedDate,
        permit_status: r.permitStatus,
        permit_valuation: r.valuation,
        relevance: c.relevance,
        intent_strength: c.relevance === "LOW" ? "PROSPECTING" : "STRONG SIGNAL",
        signal_type: "PERMIT",
        signal_date: r.issuedDate ?? r.filedDate ?? r.appliedDate ?? r.lastUpdate,
        retrieved_at: new Date().toISOString(),
        summary: c.reasons.join(" "),
        metadata: {
          permit_number: r.permitNumber, permit_type: r.permitType,
          square_feet: r.squareFeet, valuation: r.valuation, market: r.market,
          bin: r.bin, block: r.block, lot: r.lot, apn: r.apn, filing_number: r.filingNumber,
        },
        is_demo: false,
      }).select("id").single();

      // Phase 5D: flow the same permit facts into the Property/Project/Company
      // entity layer. Only source-published facts are used; never geocoded.
      const ent = await upsertPermitEntities(supabase, r, signalRow?.id ?? null, `${r.agency} — ${r.dataset}`);
      entities.propertiesCreated += ent.propertyCreated ? 1 : 0;
      entities.projectsCreated += ent.projectCreated ? 1 : 0;
      entities.companiesCreated += ent.companiesCreated;
      if (r.latitude != null && r.longitude != null) entities.withCoordinates++;
      else if (r.bin || r.apn || (r.block && r.lot)) entities.spatialPending++;
      else entities.spatialUnavailable++;
      if (ent.propertyId || ent.projectId || ent.companyIds.length) {
        await supabase.from("opportunities").update({
          intel_property_id: ent.propertyId,
          intel_project_id: ent.projectId,
          intel_company_id: ent.companyIds[0] ?? null,
        }).eq("id", id);
      }

      for (const p of r.participants) {
        await supabase.from("opportunity_participants").upsert({
          opportunity_id: id,
          role: p.role,
          name: p.name,
          normalized_name: normalizeOrg(p.name),
          source_field: p.sourceField,
          source: `${r.agency} — ${r.dataset}`,
          confidence: p.confidence,
        }, { onConflict: "opportunity_id,role,normalized_name", ignoreDuplicates: true });
      }
    }

    const qualityPct = Object.fromEntries(
      Object.entries(quality).map(([k, v]) => [k, counts.examined ? Math.round((v / counts.examined) * 100) : 0]),
    );

    await supabase.from("permit_sync_runs").insert({
      source_slug: s.slug, market: s.market, agency: s.agency, dataset: s.dataset,
      window_days: windowDays, started_at: startedAt, finished_at: new Date().toISOString(),
      records_examined: counts.examined, relevant: counts.relevant,
      high: counts.high, medium: counts.medium, low: counts.low, not_relevant: counts.notRelevant,
      created: counts.created, enriched: counts.enriched,
      quality: { ...qualityPct, entities }, dry_run: dryRun,
    });

    if (!dryRun) {
      await supabase.from("opportunity_sources").update({
        last_run_at: new Date().toISOString(),
        last_cursor: maxCursor ?? s.last_cursor,
        last_run_summary: counts,
        data_quality: qualityPct,
      }).eq("slug", s.slug);
    }

    results.push({ source: s.slug, market: s.market, status: "ok", dryRun, ...counts, entities, quality: qualityPct });
  }

  return json({ windowDays, dryRun, sources: results });
});
