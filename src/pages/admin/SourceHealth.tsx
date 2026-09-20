/**
 * Daily acquisition — source health and run history.
 *
 * Answers one question first: did C4 check for new opportunities today?
 * Everything shown comes from stored run records; nothing is inferred.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import AdminShell from "./AdminShell";
import { supabase } from "@/integrations/supabase/client";

type Run = {
  id: string;
  sweep_id: string | null;
  step: string;
  source_slug: string | null;
  triggered_by: string;
  started_at: string;
  finished_at: string | null;
  status: string;
  records_examined: number;
  records_created: number;
  records_updated: number;
  records_skipped: number;
  error_text: string | null;
};

type Source = {
  slug: string;
  name: string;
  category: string;
  status: string;
  adapter: string | null;
  market: string | null;
  update_frequency: string | null;
};

const SCHEDULE_LABEL = "Daily · 09:15 UTC";

/** Sources the scheduler polls once a day. */
const isScheduled = (s: Source) =>
  s.category === "permits" && s.adapter !== null && s.adapter !== "csv" && ["CONNECTED", "AVAILABLE"].includes(s.status);

const health = (source: Source, last: Run | undefined) => {
  if (source.status === "WAITING_FOR_REGISTRATION") return "WAITING";
  if (!isScheduled(source) && source.category !== "recovery") return "DISABLED";
  if (!last) return "DISABLED";
  if (last.status === "FAILED") return "FAILED";
  const ageHours = (Date.now() - new Date(last.started_at).getTime()) / 3_600_000;
  if (ageHours > 36) return "DEGRADED";
  return "HEALTHY";
};

const tone: Record<string, string> = {
  HEALTHY: "text-foreground",
  DEGRADED: "text-accent",
  FAILED: "text-destructive",
  WAITING: "text-muted-foreground",
  DISABLED: "text-muted-foreground",
};

const when = (value: string | null) =>
  value ? new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—";

const nextExpected = () => {
  const next = new Date();
  next.setUTCHours(9, 15, 0, 0);
  if (next.getTime() < Date.now()) next.setUTCDate(next.getUTCDate() + 1);
  return next;
};

const SourceHealth = () => {
  const [runs, setRuns] = useState<Run[]>([]);
  const [sources, setSources] = useState<Source[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [{ data: runRows }, { data: sourceRows }] = await Promise.all([
      supabase.from("acquisition_runs").select("*").order("started_at", { ascending: false }).limit(300),
      supabase.from("opportunity_sources").select("slug,name,category,status,adapter,market,update_frequency").order("slug"),
    ]);
    setRuns((runRows as Run[]) ?? []);
    setSources((sourceRows as Source[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const sweeps = useMemo(() => runs.filter((r) => r.step === "SWEEP"), [runs]);
  const steps = useMemo(() => runs.filter((r) => r.step !== "SWEEP"), [runs]);

  const lastBySource = useMemo(() => {
    const map = new Map<string, Run>();
    for (const r of steps) {
      const key = (r.source_slug ?? "").split(":")[0];
      if (key && !map.has(key)) map.set(key, r);
    }
    return map;
  }, [steps]);

  const lastSuccessBySource = useMemo(() => {
    const map = new Map<string, Run>();
    for (const r of steps) {
      const key = (r.source_slug ?? "").split(":")[0];
      if (key && r.status === "SUCCESS" && !map.has(key)) map.set(key, r);
    }
    return map;
  }, [steps]);

  const todayUtc = new Date().toISOString().slice(0, 10);
  const todaysSweeps = sweeps.filter((s) => s.started_at.slice(0, 10) === todayUtc);
  const checkedToday = todaysSweeps.length > 0;
  const todaysBest = todaysSweeps[0];

  const retry = async (payload: Record<string, unknown>, label: string) => {
    setBusy(label);
    try {
      const { data, error } = await supabase.functions.invoke("daily-acquisition", { body: payload });
      if (error) throw error;
      const failures = (data as { failures?: number } | null)?.failures ?? 0;
      toast[failures > 0 ? "warning" : "success"](
        failures > 0 ? `${label} finished with ${failures} failure(s)` : `${label} completed`,
      );
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `${label} failed`);
    } finally {
      setBusy(null);
    }
  };

  const scheduled = sources.filter((s) => isScheduled(s) || s.category === "recovery" || s.status === "WAITING_FOR_REGISTRATION");

  return (
    <AdminShell>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="font-display text-4xl">Daily acquisition</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {SCHEDULE_LABEL} · bounded runs of the approved sources · no AI cost · nothing is sent automatically.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            disabled={busy !== null}
            onClick={() => retry({ step: "all", windowDays: 3, limit: 200 }, "Full sweep")}
            className="btn-solid disabled:opacity-40"
          >
            {busy === "Full sweep" ? "Running…" : "Run sweep now"}
          </button>
          <button disabled={busy !== null} onClick={load} className="btn-outline">Refresh</button>
        </div>
      </div>

      <div className="mt-8 border border-border p-6">
        <span className="mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
          Did C4 check for new opportunities today?
        </span>
        <p className={`font-display text-4xl ${checkedToday ? "" : "text-accent"}`}>{checkedToday ? "Yes" : "Not yet"}</p>
        {todaysBest ? (
          <p className="mt-2 text-sm text-muted-foreground">
            {when(todaysBest.started_at)} · {todaysBest.triggered_by.toLowerCase()} · status {todaysBest.status.toLowerCase()} ·{" "}
            {todaysBest.records_examined} records examined · {todaysBest.records_created} created · {todaysBest.records_updated} updated
          </p>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            Next scheduled run {when(nextExpected().toISOString())}. You can run it now with the button above.
          </p>
        )}
      </div>

      <h2 className="mt-14 font-display text-2xl">Source health</h2>
      <div className="mt-4 overflow-x-auto border-t border-border">
        <table className="w-full text-sm">
          <thead>
            <tr className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              <th className="py-3 text-left">Source</th>
              <th className="text-left">Schedule</th>
              <th className="text-left">Last attempt</th>
              <th className="text-left">Last success</th>
              <th className="text-right">Examined</th>
              <th className="text-right">New</th>
              <th className="text-right">Updated</th>
              <th className="text-left">Health</th>
              <th className="text-right">Retry</th>
            </tr>
          </thead>
          <tbody>
            {scheduled.map((s) => {
              const last = lastBySource.get(s.slug);
              const ok = lastSuccessBySource.get(s.slug);
              const state = health(s, last);
              const isRecovery = s.category === "recovery";
              return (
                <tr key={s.slug} className="border-b border-border/60 align-top">
                  <td className="py-3">
                    <span className="block">{s.name}</span>
                    <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                      {s.market ?? s.category} · {s.status.replace(/_/g, " ")}
                    </span>
                    {last?.error_text && <span className="mt-1 block text-[11px] text-destructive">{last.error_text}</span>}
                  </td>
                  <td className="text-[11px] text-muted-foreground">
                    {state === "WAITING" ? "On hold — awaiting SAM registration" : state === "DISABLED" ? "Not scheduled" : SCHEDULE_LABEL}
                  </td>
                  <td className="text-[11px] text-muted-foreground">{when(last?.started_at ?? null)}</td>
                  <td className="text-[11px] text-muted-foreground">{when(ok?.finished_at ?? null)}</td>
                  <td className="text-right text-[11px]">{last?.records_examined ?? "—"}</td>
                  <td className="text-right text-[11px]">{last?.records_created ?? "—"}</td>
                  <td className="text-right text-[11px]">{last?.records_updated ?? "—"}</td>
                  <td className={`text-[11px] ${tone[state]}`}>{state}</td>
                  <td className="text-right">
                    {state === "WAITING" || state === "DISABLED" ? (
                      <span className="text-[11px] text-muted-foreground">—</span>
                    ) : (
                      <button
                        disabled={busy !== null}
                        onClick={() =>
                          retry(
                            isRecovery ? { step: "recovery", windowDays: 3 } : { step: "permits", sources: [s.slug], windowDays: 7 },
                            s.name,
                          )
                        }
                        className="mono text-[10px] uppercase tracking-[0.12em] underline disabled:opacity-40"
                      >
                        {busy === s.name ? "Running…" : "Retry"}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h2 className="mt-14 font-display text-2xl">Recent runs</h2>
      <p className="mt-2 text-xs text-muted-foreground">{loading ? "Loading…" : `${sweeps.length} sweeps recorded`}</p>
      <div className="mt-4 overflow-x-auto border-t border-border">
        <table className="w-full text-sm">
          <thead>
            <tr className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              <th className="py-3 text-left">Started</th>
              <th className="text-left">Finished</th>
              <th className="text-left">Trigger</th>
              <th className="text-left">Step</th>
              <th className="text-left">Source</th>
              <th className="text-right">Examined</th>
              <th className="text-right">New</th>
              <th className="text-right">Updated</th>
              <th className="text-left">Status</th>
            </tr>
          </thead>
          <tbody>
            {runs.slice(0, 80).map((r) => (
              <tr key={r.id} className={`border-b border-border/60 ${r.step === "SWEEP" ? "bg-muted/30" : ""}`}>
                <td className="py-3 text-[11px]">{when(r.started_at)}</td>
                <td className="text-[11px] text-muted-foreground">{when(r.finished_at)}</td>
                <td className="text-[11px] text-muted-foreground">{r.triggered_by}</td>
                <td className="text-[11px]">{r.step}</td>
                <td className="text-[11px] text-muted-foreground">{r.source_slug ?? "—"}</td>
                <td className="text-right text-[11px]">{r.records_examined}</td>
                <td className="text-right text-[11px]">{r.records_created}</td>
                <td className="text-right text-[11px]">{r.records_updated}</td>
                <td className={`text-[11px] ${tone[r.status] ?? ""}`}>
                  {r.status}
                  {r.error_text && <span className="block text-destructive">{r.error_text.slice(0, 80)}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
};

export default SourceHealth;
