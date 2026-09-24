/**
 * Phase 5D — cross-signal compounding.
 *
 *   EVENT + PROPERTY + REPAIR PERMIT  ->  COMPOUND EVIDENCE  ->  explainable priority
 *
 * Amendment 2: NO numerical weights. Compound evidence is deterministic facts with
 * plain-language reasons. Existing HIGH/MEDIUM/LOW priority may be RAISED one level
 * with a transparent categorical reason appended — never lowered, never scored.
 *
 * Spatial matching (Amendment 1):
 *   - uses ONLY official event geometry (intel_events.geometry) against
 *     source-provided property coordinates (SPATIAL_MATCH_READY properties).
 *   - SPATIAL_MATCH_PENDING / UNAVAILABLE properties are never intersected and
 *     never geocoded; their counts are reported.
 *   - Polygon events (NIFC perimeters etc.): point-in-polygon.
 *   - Point events (SPC reports, USGS epicenters): fixed documented radius per
 *     event type — these constants are never loosened to manufacture matches.
 *
 * REAL-DATA ZERO RESULTS is an acceptable, reportable outcome.
 *
 * Auth: x-c4-ingest-token or staff JWT (same pattern as permit-sync).
 * POST body (optional): { "dryRun": true, "windowDays": 90, "maxPairs": 200000 }
 */
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

/* ---------------------------------------------- fixed, documented constants */

/** Point-event search radius in km per event type. Fixed; never tuned per run. */
const POINT_RADIUS_KM: Record<string, number> = {
  hail: 25, tornado: 25, wind: 25, severe_storm: 25,
  flood: 50, hurricane: 75,
  earthquake: 50,
  wildfire: 10, // point fallback only; perimeters use polygon intersection
};

/** Permit date must fall within this many days AFTER the event date. */
const RECENT_WINDOW_DAYS = 90;

/** Repair-scope keywords per event type — deterministic, documented. */
const SCOPE_KEYWORDS: Record<string, string[]> = {
  hail: ["roof"],
  tornado: ["roof", "repair", "restor"],
  wind: ["roof"],
  hurricane: ["roof", "repair", "restor", "demol", "build"],
  flood: ["restor", "repair", "renov", "demol"],
  earthquake: ["structur", "seismic", "retrofit", "repair"],
  wildfire: ["rebuild", "new", "demol", "repair", "restor"],
  severe_storm: ["roof", "repair", "restor"],
};

const COMPOUND = {
  INTERSECT: "EVENT_INTERSECTS_PROPERTY",
  SCOPE: "EVENT_MATCHES_PERMIT_SCOPE",
  RECENT: "RECENT_EVENT_PLUS_REPAIR_PERMIT",
  REPEAT: "REPEAT_COMPANY_IN_EVENT_AREA",
  MULTI: "MULTIPLE_AFFECTED_PROJECTS_SAME_COMPANY",
  TRIPLE: "EVENT_PLUS_PERMIT_PLUS_COMPANY",
} as const;

/* -------------------------------------------------------------- geo helpers */

type Ring = [number, number][];

const isCoord = (v: unknown): v is [number, number] =>
  Array.isArray(v) && typeof v[0] === "number" && typeof v[1] === "number";

const isRing = (v: unknown): v is Ring =>
  Array.isArray(v) && v.length > 2 && v.every(isCoord);

/**
 * GeoJSON polygon coordinates -> rings. Official sources nest differently
 * (Polygon, MultiPolygon, and ArcGIS-derived variants), so rings are collected by
 * shape rather than by assumed depth. Malformed nesting is skipped, never guessed.
 */
function polygonRings(geometry: Record<string, unknown>): Ring[] {
  const rings: Ring[] = [];
  const walk = (node: unknown, depth: number) => {
    if (depth > 6 || !Array.isArray(node)) return;
    if (isRing(node)) { rings.push(node); return; }
    for (const child of node) walk(child, depth + 1);
  };
  const t = String(geometry.type ?? "");
  if (t === "Polygon" || t === "MultiPolygon") walk(geometry.coordinates, 0);
  return rings;
}

/** Ray-casting point-in-polygon; coordinates are [lon, lat]. */
function pointInRing(lon: number, lat: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]; const [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function eventPoint(geometry: Record<string, unknown>): { lat: number; lon: number } | null {
  if (geometry.type === "Point" && Array.isArray(geometry.coordinates)) {
    const [lon, lat] = geometry.coordinates as number[];
    if (Number.isFinite(lat) && Number.isFinite(lon)) return { lat, lon };
  }
  return null;
}

/* ------------------------------------------------------------------- server */

// deno-lint-ignore no-explicit-any
async function pageAll(fetchPage: (from: number, to: number) => any): Promise<any[]> {
  // deno-lint-ignore no-explicit-any
  const out: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await fetchPage(from, from + 999);
    if (error) throw new Error(`paged load failed: ${error.message}`);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const expected = Deno.env.get("OPPORTUNITY_INGEST_TOKEN");
  const tokenOk = Boolean(expected) && req.headers.get("x-c4-ingest-token") === expected;
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
  let staffOk = false;
  const authHeader = req.headers.get("authorization") ?? "";
  if (!tokenOk && authHeader.startsWith("Bearer ")) {
    const { data: userData } = await supabase.auth.getUser(authHeader.replace("Bearer ", ""));
    if (userData?.user) {
      const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", userData.user.id);
      staffOk = (roles ?? []).some((r) => r.role === "admin" || r.role === "staff");
    }
  }
  if (!tokenOk && !staffOk) return json({ error: "Unauthorized" }, 401);

  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { body = {}; }
  const dryRun = body.dryRun === true;
  const windowDays = Number(body.windowDays ?? RECENT_WINDOW_DAYS);
  const maxPairs = Number(body.maxPairs ?? 200_000);

  const { data: runRow } = await supabase.from("compounding_runs")
    .insert({ status: "RUNNING", dry_run: dryRun }).select("id").single();
  const runId = runRow?.id ?? null;

  const stats: Record<string, unknown> = {
    spatialMatchReady: 0, spatialMatchPending: 0, spatialMatchUnavailable: 0,
    eventsExamined: 0, pairsExamined: 0, intersections: 0,
    compoundsByType: {} as Record<string, number>,
    repeatCompanies: 0, priorityChanges: 0,
  };
  const bump = (type: string) => {
    const m = stats.compoundsByType as Record<string, number>;
    m[type] = (m[type] ?? 0) + 1;
  };

  try {
    /* ---- load inputs: official event geometry + READY property coordinates */
    const since = new Date(Date.now() - windowDays * 86_400_000).toISOString().slice(0, 10);
    const { data: events } = await supabase.from("intel_events")
      .select("id,event_type,geometry,geometry_type,starts_at,service_relevance")
      .not("geometry", "is", null)
      .gte("starts_at", since)
      .limit(5000);
    // Paged reads: a single request is capped at 1,000 rows by the API, which
    // previously dropped every property/signal past the first 1,000.
    const props = await pageAll((f, t) => supabase.from("intel_properties")
      .select("id,latitude,longitude,spatial_eligibility").order("id").range(f, t));
    const elig = props;
    for (const p of elig ?? []) {
      if (p.spatial_eligibility === "SPATIAL_MATCH_READY") stats.spatialMatchReady++;
      else if (p.spatial_eligibility === "SPATIAL_MATCH_PENDING") stats.spatialMatchPending++;
      else stats.spatialMatchUnavailable++;
    }
    const readyProps = (props ?? []).filter(
      (p) => p.spatial_eligibility === "SPATIAL_MATCH_READY" && p.latitude != null && p.longitude != null,
    );
    stats.eventsExamined = (events ?? []).length;

    /* --------------------------------------- event x property intersections */
    interface Hit {
      eventId: string; eventType: string; eventDate: string | null;
      propertyId: string; basis: string; serviceRelevance: string[];
    }
    const hits: Hit[] = [];
    let truncated = false;
    outer:
    for (const ev of events ?? []) {
      const geom = ev.geometry as Record<string, unknown>;
      const rings = polygonRings(geom);
      const point = eventPoint(geom);
      const radius = POINT_RADIUS_KM[ev.event_type] ?? 25;
      for (const p of readyProps) {
        stats.pairsExamined++;
        if ((stats.pairsExamined as number) > maxPairs) { truncated = true; break outer; }
        const lat = Number(p.latitude); const lon = Number(p.longitude);
        let basis: string | null = null;
        if (rings.length && pointInRing(lon, lat, rings[0])) {
          basis = `property coordinates inside official ${ev.event_type} perimeter polygon`;
        } else if (point && haversineKm(lat, lon, point.lat, point.lon) <= radius) {
          basis = `property coordinates within fixed ${radius} km of official ${ev.event_type} event point`;
        }
        if (basis) {
          stats.intersections = (stats.intersections as number) + 1;
          hits.push({
            eventId: ev.id, eventType: ev.event_type,
            eventDate: ev.starts_at ? String(ev.starts_at).slice(0, 10) : null,
            propertyId: p.id, basis, serviceRelevance: ev.service_relevance ?? [],
          });
        }
      }
    }

    /* ------------------------------------------------- write compound facts */
    const upsertCompound = async (c: Record<string, unknown>) => {
      bump(String(c.compound_type));
      if (dryRun) return;
      await supabase.from("compound_evidence").upsert(c, { onConflict: "dedupe_key" });
    };

    for (const h of hits) {
      await upsertCompound({
        compound_type: COMPOUND.INTERSECT, event_id: h.eventId, property_id: h.propertyId,
        event_date: h.eventDate, event_type: h.eventType,
        service_relevance_match: h.serviceRelevance, intersection_basis: h.basis,
        reason: `Recent ${h.eventType} event intersects this property: ${h.basis}.`,
        dedupe_key: `${COMPOUND.INTERSECT}:${h.eventId}:${h.propertyId}`,
      });
    }

    /* ----------------- match intersections against permit signals + projects */
    const permits = await pageAll((f, t) => supabase.from("opportunity_signals")
      .select("id,opportunity_id,signal_date,permit_status,trigger,metadata,relevance")
      .eq("signal_type", "PERMIT").eq("is_demo", false).order("id").range(f, t));
    stats.permitSignalsLoaded = (permits ?? []).length;
    const oppIds = [...new Set((permits ?? []).map((s) => s.opportunity_id))];
    // Bounded `in` chunks: a single filter with hundreds of ids overruns the
    // request line and silently returns nothing.
    const opps: Record<string, unknown>[] = [];
    for (let i = 0; i < oppIds.length; i += 100) {
      const { data, error } = await supabase.from("opportunities")
        .select("id,intel_property_id,intel_project_id,intel_company_id,permit_type,priority,priority_reasons")
        .in("id", oppIds.slice(i, i + 100)).limit(1000);
      if (error) throw new Error(`opportunity load failed: ${error.message}`);
      opps.push(...(data ?? []));
    }
    stats.opportunitiesLoaded = opps.length;
    const oppById = new Map(opps.map((o) => [o.id as string, o]));

    interface Triple { hit: Hit; signalId: string; projectId: string | null; companyId: string | null; permitDate: string | null; permitType: string | null; oppId: string }
    const triples: Triple[] = [];
    // event x company occurrence counts for repeat-company compounds
    const repeat = new Map<string, { companyId: string; eventId: string; projectIds: Set<string>; propertyIds: Set<string>; signalIds: Set<string> }>();

    for (const h of hits) {
      const keywords = SCOPE_KEYWORDS[h.eventType] ?? [];
      for (const s of permits ?? []) {
        const opp = oppById.get(s.opportunity_id);
        if (!opp) continue;
        if (opp.intel_property_id !== h.propertyId) continue;
        stats.permitsAtIntersectedProperty = (Number(stats.permitsAtIntersectedProperty) || 0) + 1;
        const text = `${s.trigger ?? ""} ${(s.metadata as Record<string, unknown>)?.permit_type ?? ""}`.toLowerCase();
        if (!keywords.some((k) => text.includes(k))) continue;

        const permitDate = s.signal_date ? String(s.signal_date).slice(0, 10) : null;
        const elapsed = h.eventDate && permitDate
          ? Math.round((new Date(permitDate).getTime() - new Date(h.eventDate).getTime()) / 86_400_000)
          : null;
        const scopeBasis = `permit scope matches documented ${h.eventType} repair keywords [${keywords.join(", ")}]`;
        await upsertCompound({
          compound_type: COMPOUND.SCOPE, event_id: h.eventId, property_id: h.propertyId,
          project_id: opp.intel_project_id, permit_signal_ids: [s.id],
          event_date: h.eventDate, permit_date: permitDate, elapsed_days: elapsed,
          event_type: h.eventType, permit_type: opp.permit_type,
          service_relevance_match: h.serviceRelevance, intersection_basis: `${h.basis}; ${scopeBasis}`,
          reason: `${h.eventType} event intersects property and permit scope matches: ${scopeBasis}.`,
          dedupe_key: `${COMPOUND.SCOPE}:${h.eventId}:${h.propertyId}:${s.id}`,
        });

        const isRecent = elapsed != null && elapsed >= 0 && elapsed <= windowDays;
        if (isRecent) {
          await upsertCompound({
            compound_type: COMPOUND.RECENT, event_id: h.eventId, property_id: h.propertyId,
            project_id: opp.intel_project_id, permit_signal_ids: [s.id],
            event_date: h.eventDate, permit_date: permitDate, elapsed_days: elapsed,
            event_type: h.eventType, permit_type: opp.permit_type,
            service_relevance_match: h.serviceRelevance, intersection_basis: h.basis,
            reason: `Recent ${h.eventType} event (${h.eventDate}) intersects property + matching repair permit ${elapsed} days later (${permitDate}).`,
            dedupe_key: `${COMPOUND.RECENT}:${h.eventId}:${h.propertyId}:${s.id}`,
          });
        }

        const companyId = opp.intel_company_id as string | null;
        if (isRecent && companyId) {
          await upsertCompound({
            compound_type: COMPOUND.TRIPLE, event_id: h.eventId, property_id: h.propertyId,
            project_id: opp.intel_project_id, company_id: companyId, permit_signal_ids: [s.id],
            event_date: h.eventDate, permit_date: permitDate, elapsed_days: elapsed,
            event_type: h.eventType, permit_type: opp.permit_type,
            service_relevance_match: h.serviceRelevance, intersection_basis: h.basis,
            reason: `Recent ${h.eventType} event intersects property + matching repair permit + named company.`,
            dedupe_key: `${COMPOUND.TRIPLE}:${h.eventId}:${h.propertyId}:${s.id}:${companyId}`,
          });
          const key = `${h.eventId}:${companyId}`;
          if (!repeat.has(key)) {
            repeat.set(key, { companyId, eventId: h.eventId, projectIds: new Set(), propertyIds: new Set(), signalIds: new Set() });
          }
          const r = repeat.get(key)!;
          if (opp.intel_project_id) r.projectIds.add(opp.intel_project_id as string);
          r.propertyIds.add(h.propertyId);
          r.signalIds.add(s.id);
        }

        if (isRecent) triples.push({
          hit: h, signalId: s.id, projectId: (opp.intel_project_id as string | null) ?? null,
          companyId, permitDate, permitType: (opp.permit_type as string | null) ?? null, oppId: s.opportunity_id,
        });
      }
    }

    /* ---------------- repeat-company compounds (admin surfaces from N >= 2) */
    for (const r of repeat.values()) {
      if (r.projectIds.size < 2 && r.propertyIds.size < 2) continue;
      stats.repeatCompanies = (stats.repeatCompanies as number) + 1;
      const type = r.projectIds.size >= 2 ? COMPOUND.MULTI : COMPOUND.REPEAT;
      await upsertCompound({
        compound_type: type, event_id: r.eventId, company_id: r.companyId,
        affected_project_count: r.projectIds.size, affected_property_count: r.propertyIds.size,
        event_count: 1, time_window_days: windowDays,
        supporting_project_ids: [...r.projectIds], supporting_signal_ids: [...r.signalIds],
        reason: `Company named on ${r.projectIds.size} affected project(s) across ${r.propertyIds.size} property(ies) within the event area in a ${windowDays}-day window.`,
        dedupe_key: `${type}:${r.eventId}:${r.companyId}`,
      });
    }

    /* ------- categorical priority raise: one level up, transparent reason --- */
    const RAISE: Record<string, string> = { LOW: "MEDIUM", MEDIUM: "HIGH" };
    const byOpp = new Map<string, Triple[]>();
    for (const t of triples) {
      if (!byOpp.has(t.oppId)) byOpp.set(t.oppId, []);
      byOpp.get(t.oppId)!.push(t);
    }
    for (const [oppId, list] of byOpp) {
      const opp = oppById.get(oppId);
      if (!opp) continue;
      const next = RAISE[String(opp.priority ?? "")];
      if (!next) continue; // HIGH stays HIGH; unset priorities are not touched
      const t = list[0];
      const companyNote = t.companyId ? " + named company" : "";
      const reason = `Compound evidence: recent ${t.hit.eventType} event intersects property + matching repair permit (${t.permitDate})${companyNote}.`;
      const reasons = [...(opp.priority_reasons ?? [])];
      if (!reasons.includes(reason)) reasons.push(reason);
      bump("PRIORITY_RAISED");
      stats.priorityChanges = (stats.priorityChanges as number) + 1;
      if (!dryRun) {
        await supabase.from("opportunities").update({
          priority: next, priority_reasons: reasons, last_activity_at: new Date().toISOString(),
        }).eq("id", oppId);
      }
    }

    stats.truncated = truncated;
    if (runId && !dryRun) {
      await supabase.from("compounding_runs").update({
        status: "COMPLETED", completed_at: new Date().toISOString(), stats,
      }).eq("id", runId);
    } else if (runId) {
      await supabase.from("compounding_runs").update({
        status: "DRY_RUN", completed_at: new Date().toISOString(), stats,
      }).eq("id", runId);
    }
    return json({ ok: true, dryRun, stats });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (runId) {
      await supabase.from("compounding_runs").update({
        status: "FAILED", completed_at: new Date().toISOString(), stats, error: message,
      }).eq("id", runId);
    }
    return json({ ok: false, error: message }, 500);
  }
});
