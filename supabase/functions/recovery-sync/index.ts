/**
 * Phase 5C — recovery intelligence sync.
 *
 *   OFFICIAL FEDERAL FEEDS -> RETAIN EVENT -> CLASSIFY -> SIGNAL
 *   -> LINK TO ENTITIES ONLY WHEN REAL EVIDENCE EXISTS -> C4 REVIEWS
 *
 * Events are signals and context, not leads. Properties and projects are never
 * created from place names, jurisdictions, or disaster declarations. Geometry is
 * preserved when the official source publishes it; we never geocode or invent
 * coordinates.
 *
 * Auth: shared ingest token (x-c4-ingest-token) or a signed-in C4 staff JWT.
 *
 * POST body (all optional):
 *   { "adapter": "spc|usgs|nhc|fema|nifc", "windowDays": 30, "limit": 200,
 *     "dryRun": false }
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { ADAPTERS, computeGeometryHash, type RecoveryEvent } from "../_shared/recovery-adapters.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-c4-ingest-token, authorization",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const SOURCE_SLUG = "recovery-intelligence";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  // Two authenticated callers, no anonymous path.
  const expected = Deno.env.get("OPPORTUNITY_INGEST_TOKEN");
  const tokenOk = Boolean(expected) && req.headers.get("x-c4-ingest-token") === expected;
  let staffOk = false;
  const authHeader = req.headers.get("authorization") ?? "";
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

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

  const adapterName = typeof body.adapter === "string" ? body.adapter.toLowerCase() : null;
  const windowDays = Math.min(Number(body.windowDays ?? 30), 365);
  const limit = Math.min(Number(body.limit ?? 200), 500);
  const dryRun = body.dryRun === true;

  const adaptersToRun = adapterName
    ? [adapterName]
    : Object.keys(ADAPTERS);

  const invalid = adaptersToRun.filter((a) => !(a in ADAPTERS));
  if (invalid.length > 0) {
    return json({ error: `Unknown adapter(s): ${invalid.join(", ")}. Available: ${Object.keys(ADAPTERS).join(", ")}` }, 400);
  }

  const results: Record<string, unknown>[] = [];

  for (const name of adaptersToRun) {
    const startedAt = new Date().toISOString();
    const runId = crypto.randomUUID();
    const errors: string[] = [];
    const counts = { fetched: 0, created: 0, updated: 0, skipped: 0 };
    let requestCount = 0;

    // Start run log
    if (!dryRun) {
      await supabase.from("recovery_sync_runs").insert({
        id: runId,
        adapter: name,
        started_at: startedAt,
        status: "running",
        window_days: windowDays,
        dry_run: dryRun,
      });
    }

    try {
      const result = await ADAPTERS[name]({ windowDays, limit });
      requestCount = result.requestCount;
      counts.fetched = result.events.length;
      errors.push(...result.errors);

      for (const ev of result.events) {
        const geometryHash = computeGeometryHash(ev.geometry);

        const eventRecord = {
          event_type: ev.event_type,
          official_name: ev.official_name,
          source: ev.source,
          source_event_id: ev.source_event_id,
          source_url: ev.source_url,
          starts_at: ev.starts_at,
          ends_at: ev.ends_at,
          affected_jurisdictions: ev.affected_jurisdictions,
          geometry: ev.geometry,
          geometry_type: ev.geometry?.type ?? null,
          geometry_hash: geometryHash,
          geometry_source_note: ev.geometry?.source_note ?? null,
          severity: ev.severity,
          magnitude: ev.magnitude,
          declaration_status: ev.declaration_status,
          source_updated_at: ev.source_updated_at,
          retrieved_at: new Date().toISOString(),
          raw_payload: ev.raw_payload,
          service_relevance: ev.service_relevance,
          service_relevance_reasons: ev.service_relevance_reasons,
        };

        if (dryRun) continue;

        // Dedupe by adapter + source_event_id. Update existing events; never duplicate.
        const { data: existing } = await supabase
          .from("intel_events")
          .select("id, source_updated_at, geometry_hash")
          .eq("source", ev.source)
          .eq("source_event_id", ev.source_event_id)
          .maybeSingle();

        let eventId: string;
        if (existing) {
          // Update only when the source has newer information or geometry changed.
          const sourceNewer = ev.source_updated_at && existing.source_updated_at
            ? ev.source_updated_at > existing.source_updated_at
            : true;
          const geometryChanged = geometryHash !== existing.geometry_hash;

          if (sourceNewer || geometryChanged) {
            const { error: updateError } = await supabase
              .from("intel_events")
              .update(eventRecord)
              .eq("id", existing.id);
            if (updateError) {
              errors.push(`update ${ev.source_event_id}: ${updateError.message}`);
              counts.skipped++;
              continue;
            }
            counts.updated++;
          } else {
            counts.skipped++;
            continue;
          }
          eventId = existing.id;
        } else {
          const { data: inserted, error: insertError } = await supabase
            .from("intel_events")
            .insert(eventRecord)
            .select("id")
            .single();
          if (insertError) {
            errors.push(`insert ${ev.source_event_id}: ${insertError.message}`);
            counts.skipped++;
            continue;
          }
          eventId = inserted.id;
          counts.created++;
        }

        // Create the event signal.
        const signalRecord = {
          event_id: eventId,
          source: ev.source,
          source_url: ev.source_url,
          source_record_id: ev.source_event_id,
          source_agency: ev.source_agency,
          source_dataset: ev.source_dataset,
          trigger: ev.event_type,
          trigger_slug: ev.event_type,
          trigger_date: ev.starts_at ? ev.starts_at.split("T")[0] : null,
          summary: ev.official_name ?? `${ev.event_type} event`,
          metadata: {
            event_type: ev.event_type,
            severity: ev.severity,
            magnitude: ev.magnitude,
            declaration_status: ev.declaration_status,
            affected_jurisdictions: ev.affected_jurisdictions,
            source_updated_at: ev.source_updated_at,
          },
          is_demo: false,
          retrieved_at: new Date().toISOString(),
          signal_type: "EVENT_SIGNAL",
          intent_strength: "EVENT_SIGNAL",
          signal_date: ev.starts_at ? ev.starts_at.split("T")[0] : null,
          event_type: ev.event_type,
          severity: ev.severity,
          magnitude: ev.magnitude,
          declaration_status: ev.declaration_status,
          service_relevance: ev.service_relevance,
          service_relevance_reasons: ev.service_relevance_reasons,
          raw_payload: ev.raw_payload,
          geometry: ev.geometry,
          geometry_type: ev.geometry?.type ?? null,
          geometry_hash: geometryHash,
        };

        const { data: existingSignal } = await supabase
          .from("event_signals")
          .select("id")
          .eq("event_id", eventId)
          .eq("source", ev.source)
          .eq("source_record_id", ev.source_event_id)
          .maybeSingle();

        if (existingSignal) {
          await supabase.from("event_signals").update(signalRecord).eq("id", existingSignal.id);
        } else {
          await supabase.from("event_signals").insert(signalRecord);
        }
      }

      // Complete run log
      if (!dryRun) {
        await supabase.from("recovery_sync_runs").update({
          completed_at: new Date().toISOString(),
          status: errors.length > 0 ? "completed_with_errors" : "completed",
          request_count: requestCount,
          records_fetched: counts.fetched,
          records_created: counts.created,
          records_updated: counts.updated,
          records_skipped: counts.skipped,
          errors,
        }).eq("id", runId);
      }

      results.push({
        adapter: name,
        status: errors.length > 0 ? "completed_with_errors" : "completed",
        dryRun,
        ...counts,
        requestCount,
        errors: errors.length > 0 ? errors : undefined,
      });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      errors.push(message);
      if (!dryRun) {
        await supabase.from("recovery_sync_runs").update({
          completed_at: new Date().toISOString(),
          status: "error",
          request_count: requestCount,
          errors,
        }).eq("id", runId);
      }
      results.push({ adapter: name, status: "error", error: message, dryRun });
    }
  }

  // Update source metadata
  if (!dryRun) {
    const totalCreated = results.reduce((s, r) => s + (r.created as number ?? 0), 0);
    const totalUpdated = results.reduce((s, r) => s + (r.updated as number ?? 0), 0);
    await supabase.from("opportunity_sources").update({
      last_run_at: new Date().toISOString(),
      last_run_summary: { adapters: results, created: totalCreated, updated: totalUpdated },
    }).eq("slug", SOURCE_SLUG);
  }

  return json({ windowDays, dryRun, adapters: results });
});
