import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AdminShell from "./AdminShell";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

/**
 * Phase 5C — recovery intelligence source management and research runs.
 * Events from official federal feeds. Preview never writes; Sync retains events
 * and signals. Properties and projects are never created from place names or
 * declarations. Nothing is ever sent to a customer.
 */

interface SourceRow {
  slug: string;
  name: string;
  status: string;
  last_run_at: string | null;
  last_run_summary: Record<string, unknown> | null;
}

interface RunRow {
  id: string;
  adapter: string;
  started_at: string;
  completed_at: string | null;
  status: string;
  window_days: number | null;
  request_count: number;
  records_fetched: number;
  records_created: number;
  records_updated: number;
  records_skipped: number;
  errors: string[];
  dry_run: boolean;
}

interface EventRow {
  id: string;
  event_type: string;
  official_name: string | null;
  source: string;
  source_event_id: string | null;
  source_url: string | null;
  starts_at: string | null;
  ends_at: string | null;
  severity: string | null;
  magnitude: number | null;
  declaration_status: string | null;
  affected_jurisdictions: { name?: string; state?: string; county?: string; fips?: string }[];
  geometry_type: string | null;
  service_relevance: string[];
  created_at: string;
}

const ADAPTER_LABELS: Record<string, string> = {
  spc: "SPC Storm Reports",
  usgs: "USGS Earthquakes",
  nhc: "NHC Tropical Cyclones",
  fema: "FEMA Declarations",
  nifc: "NIFC Wildfires",
};

const EVENT_TYPES = ["ALL", "hail", "wind", "tornado", "hurricane", "tropical_storm", "flood", "wildfire", "earthquake", "severe_storm"];

const Stat = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="border border-border p-4">
    <p className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
    <p className="mt-1 text-2xl">{value}</p>
  </div>
);

const RecoveryIntelligence = () => {
  const [source, setSource] = useState<SourceRow | null>(null);
  const [runs, setRuns] = useState<RunRow[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [windowDays, setWindowDays] = useState(30);
  const [eventTypeFilter, setEventTypeFilter] = useState("ALL");
  const [summary, setSummary] = useState<Record<string, unknown> | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventRow | null>(null);

  const load = async () => {
    const [{ data: src }, { data: runRows }, { data: evts }] = await Promise.all([
      supabase.from("opportunity_sources").select("slug,name,status,last_run_at,last_run_summary").eq("slug", "recovery-intelligence").maybeSingle(),
      supabase.from("recovery_sync_runs" as never).select("*").order("started_at", { ascending: false }).limit(20),
      supabase.from("intel_events").select("*").order("created_at", { ascending: false }).limit(200),
    ]);
    setSource((src as unknown as SourceRow) ?? null);
    setRuns((runRows as unknown as RunRow[]) ?? []);
    setEvents((evts as unknown as EventRow[]) ?? []);
  };

  useEffect(() => { load(); }, []);

  const run = async (adapter: string | null, dryRun: boolean) => {
    const key = adapter ? `${adapter}-${dryRun ? "preview" : "sync"}` : `all-${dryRun ? "preview" : "sync"}`;
    setBusy(key);
    const { data, error } = await supabase.functions.invoke("recovery-sync", {
      body: { adapter: adapter ?? undefined, windowDays, dryRun, limit: 200 },
    });
    setBusy(null);
    if (error) {
      const detail = "context" in error && error.context ? await (error.context as Response).text() : error.message;
      toast.error("Recovery sync failed");
      setSummary({ error: detail });
      return;
    }
    setSummary(data as Record<string, unknown>);
    toast.success(dryRun ? "Preview complete — nothing written" : "Sync complete");
    if (!dryRun) load();
  };

  const visible = useMemo(
    () => events.filter((e) => eventTypeFilter === "ALL" || e.event_type === eventTypeFilter),
    [events, eventTypeFilter],
  );

  const counts = useMemo(() => {
    const byType: Record<string, number> = {};
    let withGeometry = 0;
    let declared = 0;
    for (const e of events) {
      byType[e.event_type] = (byType[e.event_type] ?? 0) + 1;
      if (e.geometry_type) withGeometry++;
      if (e.declaration_status === "declared") declared++;
    }
    return { total: events.length, byType, withGeometry, declared };
  }, [events]);

  const adapterStats = useMemo(() => {
    const stats: Record<string, { events: number; lastRun: string | null; lastStatus: string | null }> = {};
    for (const a of Object.keys(ADAPTER_LABELS)) {
      stats[a] = { events: 0, lastRun: null, lastStatus: null };
    }
    for (const e of events) {
      if (stats[e.source]) stats[e.source].events++;
    }
    for (const r of runs) {
      if (stats[r.adapter] && (!stats[r.adapter].lastRun || r.started_at > stats[r.adapter].lastRun!)) {
        stats[r.adapter].lastRun = r.started_at;
        stats[r.adapter].lastStatus = r.status;
      }
    }
    return stats;
  }, [events, runs]);

  return (
    <AdminShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl">Recovery intelligence</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Official federal disaster and recovery feeds. Events are signals and context, not leads.
            Properties and projects are never created from place names or declarations.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2">
            <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Window</span>
            <select
              value={windowDays}
              onChange={(e) => setWindowDays(Number(e.target.value))}
              className="border border-border bg-background px-2 py-1.5 text-xs"
            >
              {[7, 30, 90, 180].map((d) => <option key={d} value={d}>{d} days</option>)}
            </select>
          </label>
          <button onClick={() => run(null, true)} disabled={busy !== null} className="btn-outline">
            {busy === "all-preview" ? "Previewing…" : "Preview all"}
          </button>
          <button onClick={() => run(null, false)} disabled={busy !== null} className="btn-solid">
            {busy === "all-sync" ? "Syncing…" : "Sync all"}
          </button>
        </div>
      </div>

      {source && (
        <div className="mt-8 border border-border p-5 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-medium">{source.name}</p>
            <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              {source.status} · last run {source.last_run_at ? new Date(source.last_run_at).toLocaleString() : "never"}
            </span>
          </div>
        </div>
      )}

      <div className="mt-8 grid gap-3 sm:grid-cols-4">
        <Stat label="Total events" value={counts.total} />
        <Stat label="With geometry" value={counts.withGeometry} />
        <Stat label="Declared" value={counts.declared} />
        <Stat label="Event types" value={Object.keys(counts.byType).length} />
      </div>

      <div className="mt-8">
        <p className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Adapters</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {Object.entries(ADAPTER_LABELS).map(([key, label]) => {
            const stat = adapterStats[key];
            return (
              <div key={key} className="border border-border p-4">
                <p className="text-sm font-medium">{label}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {stat.events} event{stat.events !== 1 ? "s" : ""}
                </p>
                <p className="mt-1 mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  {stat.lastRun ? `${new Date(stat.lastRun).toLocaleDateString()} · ${stat.lastStatus}` : "never run"}
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={() => run(key, true)}
                    disabled={busy !== null}
                    className="btn-outline px-2 py-1 text-[10px]"
                  >
                    {busy === `${key}-preview` ? "…" : "Preview"}
                  </button>
                  <button
                    onClick={() => run(key, false)}
                    disabled={busy !== null}
                    className="btn-solid px-2 py-1 text-[10px]"
                  >
                    {busy === `${key}-sync` ? "…" : "Sync"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {summary && (
        <div className="mt-8 border border-border p-5">
          <p className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Last run report</p>
          <pre className="mt-3 max-h-80 overflow-auto text-xs leading-relaxed">{JSON.stringify(summary, null, 2)}</pre>
        </div>
      )}

      <div className="mt-10 flex flex-wrap items-center gap-2">
        {EVENT_TYPES.map((t) => (
          <button
            key={t}
            onClick={() => setEventTypeFilter(t)}
            className={`border px-3 py-1.5 mono text-[10px] uppercase tracking-[0.12em] ${
              eventTypeFilter === t ? "border-foreground" : "border-border text-muted-foreground hover:border-foreground"
            }`}
          >
            {t}
          </button>
        ))}
        <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
          {visible.length} events
        </span>
      </div>

      <div className="mt-3 border-t border-border">
        {visible.map((e) => (
          <div key={e.id} className="border-b border-border py-4 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <button
                onClick={() => setSelectedEvent(selectedEvent?.id === e.id ? null : e)}
                className="max-w-3xl text-left underline-offset-4 hover:underline"
              >
                {e.official_name ?? e.event_type}
              </button>
              <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                {e.event_type}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {[e.source, e.severity, e.magnitude != null ? `M${e.magnitude}` : null, e.declaration_status]
                .filter(Boolean).join(" · ")}
            </p>
            <p className="mt-1 mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              {e.starts_at ? `started ${new Date(e.starts_at).toLocaleDateString()}` : "start unknown"}
              {e.ends_at ? ` · ended ${new Date(e.ends_at).toLocaleDateString()}` : ""}
              {e.geometry_type ? ` · geometry: ${e.geometry_type}` : " · no geometry"}
              {e.affected_jurisdictions.length > 0 ? ` · ${e.affected_jurisdictions.length} jurisdiction(s)` : ""}
            </p>
            {e.service_relevance.length > 0 && (
              <p className="mt-1 text-xs text-muted-foreground">
                Possible C4 relevance: {e.service_relevance.join(" / ")}
              </p>
            )}
            {e.source_url && (
              <a href={e.source_url} target="_blank" rel="noreferrer" className="mt-1 inline-block mono text-[10px] uppercase tracking-[0.12em] underline">
                Source
              </a>
            )}

            {selectedEvent?.id === e.id && (
              <div className="mt-4 border border-border p-4">
                <p className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Event detail</p>
                <div className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
                  <div>
                    <p className="font-medium">Event facts</p>
                    <p className="mt-1 text-muted-foreground">Type: {e.event_type}</p>
                    <p className="text-muted-foreground">Severity: {e.severity ?? "—"}</p>
                    <p className="text-muted-foreground">Magnitude: {e.magnitude ?? "—"}</p>
                    <p className="text-muted-foreground">Status: {e.declaration_status ?? "—"}</p>
                  </div>
                  <div>
                    <p className="font-medium">Affected geography</p>
                    <p className="mt-1 text-muted-foreground">
                      {e.affected_jurisdictions.length > 0
                        ? e.affected_jurisdictions.map((j) => j.name).join("; ")
                        : "None recorded"}
                    </p>
                  </div>
                  <div>
                    <p className="font-medium">Potential C4 service relevance</p>
                    <p className="mt-1 text-muted-foreground">
                      {e.service_relevance.length > 0 ? e.service_relevance.join(" / ") : "None classified"}
                    </p>
                  </div>
                  <div>
                    <p className="font-medium">Linked entities</p>
                    <p className="mt-1 text-muted-foreground">
                      <Link to={`/admin/entities/event/${e.id}`} className="underline">
                        View linked properties, projects, companies
                      </Link>
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
        {visible.length === 0 && (
          <p className="py-8 text-sm text-muted-foreground">
            No recovery events yet. Run a preview or sync to fetch official federal events.
          </p>
        )}
      </div>

      {runs.length > 0 && (
        <div className="mt-10">
          <p className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Run history</p>
          <div className="mt-3 border-t border-border">
            {runs.map((r) => (
              <div key={r.id} className="grid grid-cols-2 gap-2 border-b border-border py-3 text-xs sm:grid-cols-8">
                <span>{new Date(r.started_at).toLocaleString()}</span>
                <span className="uppercase">{r.adapter}</span>
                <span>{r.window_days}d</span>
                <span>{r.records_fetched} fetched</span>
                <span>{r.records_created} created</span>
                <span>{r.records_updated} updated</span>
                <span>{r.records_skipped} skipped</span>
                <span className={r.status === "error" ? "text-accent" : "text-muted-foreground"}>
                  {r.dry_run ? "preview" : r.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </AdminShell>
  );
};

export default RecoveryIntelligence;
