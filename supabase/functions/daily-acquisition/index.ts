/**
 * Daily acquisition sweep — orchestration only.
 *
 *   SCHEDULER -> bounded permit runs -> bounded recovery runs -> compounding
 *   -> flag changed opportunities for qualification -> run history in admin
 *
 * This function adds no new source, no scraping, no enrichment, no AI call and
 * never sends outreach. It invokes the already-approved adapters through their
 * existing functions with bounded parameters, one source at a time, and records
 * every attempt in public.acquisition_runs so /admin can prove the run happened.
 *
 * A failed source is recorded and skipped; the remaining sources still run.
 *
 * Auth (no anonymous path):
 *   - x-c4-cron-token   verified against the vault secret (scheduler)
 *   - x-c4-ingest-token shared machine token
 *   - Bearer <staff JWT> for a manual retry from admin
 *
 * POST body (all optional):
 *   { "step": "all|permits|recovery|compound",
 *     "sources": ["nyc-dob-job-filings"], "adapters": ["usgs"],
 *     "windowDays": 3, "limit": 200 }
 */
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-c4-ingest-token, x-c4-cron-token, authorization",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const RECOVERY_ADAPTERS = ["spc", "usgs", "nhc", "fema", "nifc"];
const PERMIT_STATUSES = ["CONNECTED", "AVAILABLE"];
/** Per-source ceiling: bounded so a sweep finishes inside the execution budget. */
const PERMIT_LIMIT = 200;
const RECOVERY_LIMIT = 100;

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

type Counts = { examined: number; created: number; updated: number; skipped: number };

const pickFrom = (t: Record<string, unknown>): Counts => {
  const pick = (...keys: string[]) => {
    for (const k of keys) if (t[k] != null) return num(t[k]);
    return 0;
  };
  return {
    examined: pick("examined", "fetched", "pairsExamined", "records_examined"),
    created: pick("created", "written", "intersections", "inserted"),
    updated: pick("updated", "enriched"),
    skipped: pick("skipped", "irrelevant", "duplicates"),
  };
};

/**
 * Normalize counters across the child functions: permit-sync reports per-source
 * rows under `sources`, recovery-sync under `adapters`, compound-sync under
 * `stats`. Everything is summed so admin shows one honest set of numbers.
 */
const counters = (payload: Record<string, unknown>): Counts => {
  const rows = (Array.isArray(payload.sources) ? payload.sources : Array.isArray(payload.adapters) ? payload.adapters : null) as
    | Record<string, unknown>[]
    | null;
  if (rows) {
    return rows.reduce<Counts>(
      (acc, row) => {
        const c = pickFrom(row);
        return {
          examined: acc.examined + c.examined,
          created: acc.created + c.created,
          updated: acc.updated + c.updated,
          skipped: acc.skipped + c.skipped,
        };
      },
      { examined: 0, created: 0, updated: 0, skipped: 0 },
    );
  }
  return pickFrom((payload.stats ?? payload.totals ?? payload) as Record<string, unknown>);
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const ingestToken = Deno.env.get("OPPORTUNITY_INGEST_TOKEN") ?? "";
  const admin: SupabaseClient = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  /* ------------------------------------------------------------------ auth */
  let authorized = false;
  let triggeredBy = "CRON";

  const cronToken = req.headers.get("x-c4-cron-token");
  if (cronToken) {
    const { data } = await admin.rpc("verify_acquisition_cron_token", { _token: cronToken });
    authorized = data === true;
  }
  if (!authorized && ingestToken && req.headers.get("x-c4-ingest-token") === ingestToken) {
    authorized = true;
    triggeredBy = "MANUAL";
  }
  const authHeader = req.headers.get("authorization") ?? "";
  if (!authorized && authHeader.startsWith("Bearer ")) {
    const { data: userData } = await admin.auth.getUser(authHeader.replace("Bearer ", ""));
    if (userData?.user) {
      const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", userData.user.id);
      if ((roles ?? []).some((r) => r.role === "admin" || r.role === "staff")) {
        authorized = true;
        triggeredBy = "MANUAL";
      }
    }
  }
  if (!authorized) return json({ error: "Unauthorized" }, 401);

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const step = String(body.step ?? "all");
  const wantedSources = Array.isArray(body.sources) ? (body.sources as string[]) : null;
  const wantedAdapters = Array.isArray(body.adapters) ? (body.adapters as string[]) : null;
  const windowDays = Math.max(1, Math.min(Number(body.windowDays ?? 3), 30));
  const limit = Math.max(1, Math.min(Number(body.limit ?? PERMIT_LIMIT), 500));

  /* ------------------------------------------------------------- run header */
  const { data: sweep, error: sweepError } = await admin
    .from("acquisition_runs")
    .insert({ step: "SWEEP", triggered_by: triggeredBy, status: "RUNNING", detail: { step, windowDays, limit } })
    .select("id")
    .single();
  if (sweepError) return json({ error: sweepError.message }, 500);
  const sweepId = sweep.id as string;
  await admin.from("acquisition_runs").update({ sweep_id: sweepId }).eq("id", sweepId);

  const startedAt = Date.now();
  const results: Record<string, unknown>[] = [];
  let failures = 0;

  const invoke = async (
    fn: string,
    payload: Record<string, unknown>,
    stepName: string,
    sourceSlug: string | null,
  ) => {
    const { data: row } = await admin
      .from("acquisition_runs")
      .insert({
        sweep_id: sweepId,
        step: stepName,
        source_slug: sourceSlug,
        triggered_by: triggeredBy,
        status: "RUNNING",
      })
      .select("id")
      .single();
    const runId = (row?.id ?? null) as string | null;

    try {
      const res = await fetch(`${supabaseUrl}/functions/v1/${fn}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-c4-ingest-token": ingestToken,
          Authorization: `Bearer ${serviceKey}`,
        },
        body: JSON.stringify(payload),
      });
      const text = await res.text();
      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(text) as Record<string, unknown>;
      } catch {
        parsed = { raw: text.slice(0, 2000) };
      }
      if (!res.ok) throw new Error(`[${res.status}] ${text.slice(0, 500)}`);

      const c = counters(parsed);
      if (runId) {
        await admin
          .from("acquisition_runs")
          .update({
            status: "SUCCESS",
            finished_at: new Date().toISOString(),
            records_examined: c.examined,
            records_created: c.created,
            records_updated: c.updated,
            records_skipped: c.skipped,
            detail: parsed,
          })
          .eq("id", runId);
      }
      results.push({ step: stepName, source: sourceSlug, status: "SUCCESS", ...c });
      return { ok: true as const, payload: parsed };
    } catch (err) {
      failures += 1;
      const message = err instanceof Error ? err.message : String(err);
      console.error(`${stepName} ${sourceSlug ?? ""} failed: ${message}`);
      if (runId) {
        await admin
          .from("acquisition_runs")
          .update({ status: "FAILED", finished_at: new Date().toISOString(), error_text: message.slice(0, 2000) })
          .eq("id", runId);
      }
      results.push({ step: stepName, source: sourceSlug, status: "FAILED", error: message.slice(0, 300) });
      return { ok: false as const, payload: {} as Record<string, unknown> };
    }
  };

  /* --------------------------------------------------------------- permits */
  if (step === "all" || step === "permits") {
    const { data: sources } = await admin
      .from("opportunity_sources")
      .select("slug,adapter,status,category")
      .eq("category", "permits")
      .in("status", PERMIT_STATUSES);

    const selected = (sources ?? [])
      .filter((s) => s.adapter && s.adapter !== "csv")
      .filter((s) => (wantedSources ? wantedSources.includes(s.slug) : true));

    for (const source of selected) {
      await invoke(
        "permit-sync",
        { sources: [source.slug], windowDays, limit, useCursor: true, chunkSize: 40 },
        "PERMITS",
        source.slug,
      );
    }
    // Recover permittee/owner participants for new NYC records from the same official DOB datasets.
    await invoke("participant-backfill", { limit: 100 }, "PARTICIPANTS", "nyc-dob-participants");
  }

  /* -------------------------------------------------------------- recovery */
  if (step === "all" || step === "recovery") {
    const adapters = RECOVERY_ADAPTERS.filter((a) => (wantedAdapters ? wantedAdapters.includes(a) : true));
    for (const adapter of adapters) {
      await invoke(
        "recovery-sync",
        { adapter, windowDays, limit: RECOVERY_LIMIT },
        "RECOVERY",
        `recovery-intelligence:${adapter}`,
      );
    }
  }

  /* ------------------------------------------------------------ compounding */
  if (step === "all" || step === "compound") {
    await invoke("compound-sync", { windowDays: 90 }, "COMPOUND", "compound-engine");
  }

  /* ------------------------------- flag changed opportunities for the queue */
  let flagged = 0;
  if (step === "all" || step === "permits") {
    const since = new Date(startedAt - 60_000).toISOString();
    // One set-based update: every record created/changed by this run is queued,
    // with no row ceiling (previously the first 500 only). The queue flag is the
    // durable checkpoint; rejected records are never re-queued.
    const { count, error: flagErr } = await admin
      .from("opportunities")
      .update({ qualification_pending: true }, { count: "exact" })
      .or(`created_at.gte.${since},updated_at.gte.${since}`)
      .neq("outreach_status", "NOT_INTERESTED")
      .eq("qualification_pending", false);
    if (flagErr) console.error("qualification flagging failed", flagErr.message);
    flagged = count ?? 0;
  }

  const created = results.reduce((sum, r) => sum + num(r.created), 0);
  const updated = results.reduce((sum, r) => sum + num(r.updated), 0);
  const examined = results.reduce((sum, r) => sum + num(r.examined), 0);

  await admin
    .from("acquisition_runs")
    .update({
      status: failures === 0 ? "SUCCESS" : results.some((r) => r.status === "SUCCESS") ? "DEGRADED" : "FAILED",
      finished_at: new Date().toISOString(),
      records_examined: examined,
      records_created: created,
      records_updated: updated,
      error_text: failures > 0 ? `${failures} step(s) failed` : null,
      detail: { step, windowDays, limit, flagged_for_qualification: flagged, steps: results },
    })
    .eq("id", sweepId);

  return json({
    sweep_id: sweepId,
    triggered_by: triggeredBy,
    duration_ms: Date.now() - startedAt,
    failures,
    totals: { examined, created, updated, flagged_for_qualification: flagged },
    steps: results,
  });
});
