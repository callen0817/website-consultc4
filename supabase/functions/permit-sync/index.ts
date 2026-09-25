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
import { fetchSource, GEOMETRY_SOURCES, type PermitRecord, type SourceConfig } from "../_shared/permit-adapters.ts";
import { classifyPermit } from "../_shared/permit-classify.ts";
import { emptyStats, writePermitChunk, type WriteItem } from "../_shared/permit-writer.ts";
import type { Territory } from "../_shared/territory.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-c4-ingest-token, authorization",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

/** Bounded batches: one controlled sample completes inside the execution budget. */
const chunk = <T>(rows: T[], size: number) => {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size));
  return out;
};

/** Market -> city/state defaults, used only when the record omits them. */
const MARKET_CITY: Record<string, string> = {
  Miami: "Miami", "New York": "New York", Atlanta: "Atlanta", Houston: "Houston", "Los Angeles": "Los Angeles",
  "Washington DC": "Washington",
};
const MARKET_STATE: Record<string, string> = {
  Miami: "FL", "New York": "NY", Atlanta: "GA", Houston: "TX", "Los Angeles": "CA",
  "Washington DC": "DC", "Montgomery County MD": "MD", "Prince George's County MD": "MD", "Fairfax County VA": "VA",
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
  const chunkSize = Math.max(1, Math.min(Number(body.chunkSize ?? 40), 100));
  const offset = Math.max(0, Number(body.offset ?? 0));
  const maxRecords = body.maxRecords != null ? Math.max(1, Number(body.maxRecords)) : null;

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

  // Territory rules are admin-configurable data, loaded once per run.
  const { data: territoryRows } = await supabase
    .from("service_territories")
    .select("id,name,market,center_latitude,center_longitude,radius_miles,capture_tier,active")
    .eq("active", true);
  const territories = (territoryRows ?? []) as Territory[];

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
      withGeometry: GEOMETRY_SOURCES.has(s.slug),
    };

    const startedAt = new Date().toISOString();
    const quality: Quality = { address: 0, description: 0, square_feet: 0, valuation: 0, owner: 0, architect: 0, contractor: 0, status: 0 };
    const counts = { examined: 0, relevant: 0, high: 0, medium: 0, low: 0, notRelevant: 0, created: 0, enriched: 0 };
    const stats = emptyStats();
    let writeError: string | null = null;
    let written = 0;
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

    const items: WriteItem[] = [];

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

      if (c.relevance === "NOT_RELEVANT") {
        counts.notRelevant++;
        // Sidewalk-/solar-only scopes never become Opportunities; counted for the run report.
        if (c.exclusion) (counts as Record<string, number>)[c.exclusion] = ((counts as Record<string, number>)[c.exclusion] ?? 0) + 1;
        continue;
      }
      counts.relevant++;
      if (c.relevance === "HIGH") counts.high++;
      else if (c.relevance === "MEDIUM") counts.medium++;
      else counts.low++;

      items.push({ record: r, classification: c });
    }

    // Explicit, resumable chunking: `offset` skips work already committed by a
    // previous call, `maxRecords` bounds this call. Dedupe/provenance unchanged.
    const slice = items.slice(offset, maxRecords ? offset + maxRecords : undefined);

    if (!dryRun) {
      const sourceLabel = `${s.agency} — ${s.dataset}`;
      for (const part of chunk(slice, chunkSize)) {
        try {
          await writePermitChunk(supabase, part, sourceLabel, stats, territories);
          written += part.length;
        } catch (e) {
          writeError = e instanceof Error ? e.message : String(e);
          console.error(`permit-sync ${s.slug} write failed after ${written}: ${writeError}`);
          break;
        }
      }
      counts.created = stats.created;
      counts.enriched = stats.enriched;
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
      quality: { ...qualityPct, entities: stats, written, offset, chunk_size: chunkSize },
      error: writeError, dry_run: dryRun,
    });

    if (!dryRun) {
      await supabase.from("opportunity_sources").update({
        last_run_at: new Date().toISOString(),
        last_cursor: maxCursor ?? s.last_cursor,
        last_run_summary: counts,
        data_quality: qualityPct,
      }).eq("slug", s.slug);
    }

    results.push({
      source: s.slug, market: s.market, status: writeError ? "partial" : "ok", dryRun,
      ...counts, entities: stats, written, offset, chunkSize,
      nextOffset: offset + written, error: writeError, quality: qualityPct,
    });
  }

  return json({ windowDays, dryRun, sources: results });
});
