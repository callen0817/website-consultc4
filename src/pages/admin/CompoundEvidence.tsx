import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AdminShell from "./AdminShell";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

/**
 * Phase 5D — compound evidence surface.
 *
 * Every row here is derived (link_method = COMPOUND_DERIVED) from source facts
 * that are never modified: official event geometry, official permit records and
 * the property / project / company entities those records produced. No numerical
 * scoring, no automatic opportunity creation, no outreach.
 */

interface CompoundRow {
  id: string;
  compound_type: string;
  event_id: string | null;
  event_signal_id: string | null;
  property_id: string | null;
  project_id: string | null;
  company_id: string | null;
  permit_signal_ids: string[];
  event_date: string | null;
  permit_date: string | null;
  elapsed_days: number | null;
  event_type: string | null;
  permit_type: string | null;
  service_relevance_match: string[];
  intersection_basis: string | null;
  reason: string;
  affected_project_count: number | null;
  affected_property_count: number | null;
  event_count: number | null;
  time_window_days: number | null;
  supporting_project_ids: string[];
  supporting_signal_ids: string[];
  link_method: string;
  created_at: string;
  updated_at: string;
}

interface RunRow {
  id: string;
  started_at: string;
  completed_at: string | null;
  status: string;
  dry_run: boolean;
  error: string | null;
  stats: Record<string, unknown> | null;
}

const TYPE_LABELS: Record<string, string> = {
  EVENT_INTERSECTS_PROPERTY: "Event intersects property",
  EVENT_MATCHES_PERMIT_SCOPE: "Event matches permit scope",
  RECENT_EVENT_PLUS_REPAIR_PERMIT: "Recent event + repair permit",
  REPEAT_COMPANY_IN_EVENT_AREA: "Repeat company in event area",
  MULTIPLE_AFFECTED_PROJECTS_SAME_COMPANY: "Multiple affected projects, same company",
  EVENT_PLUS_PERMIT_PLUS_COMPANY: "Event + permit + company",
};

const ORDER = Object.keys(TYPE_LABELS);

const Stat = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="border border-border p-4">
    <p className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
    <p className="mt-1 text-2xl">{value}</p>
  </div>
);

const Field = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div>
    <p className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
    <p className="mt-0.5 text-sm">{value}</p>
  </div>
);

const CompoundEvidence = () => {
  const [rows, setRows] = useState<CompoundRow[]>([]);
  const [runs, setRuns] = useState<RunRow[]>([]);
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [busy, setBusy] = useState<string | null>(null);
  const [summary, setSummary] = useState<Record<string, unknown> | null>(null);

  const load = async () => {
    const [{ data: ev }, { data: runRows }] = await Promise.all([
      supabase.from("compound_evidence" as never).select("*").order("created_at", { ascending: false }).limit(500),
      supabase.from("compounding_runs" as never).select("*").order("started_at", { ascending: false }).limit(20),
    ]);
    setRows((ev as unknown as CompoundRow[]) ?? []);
    setRuns((runRows as unknown as RunRow[]) ?? []);
  };

  useEffect(() => { load(); }, []);

  const run = async (dryRun: boolean) => {
    setBusy(dryRun ? "preview" : "run");
    const { data, error } = await supabase.functions.invoke("compound-sync", { body: { dryRun } });
    setBusy(null);
    if (error) {
      const detail = "context" in error && error.context ? await (error.context as Response).text() : error.message;
      toast.error("Compounding run failed");
      setSummary({ error: detail });
      return;
    }
    setSummary(data as Record<string, unknown>);
    toast.success(dryRun ? "Preview complete — nothing written" : "Compounding run complete");
    if (!dryRun) load();
  };

  const byType = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const t of ORDER) counts[t] = 0;
    for (const r of rows) counts[r.compound_type] = (counts[r.compound_type] ?? 0) + 1;
    return counts;
  }, [rows]);

  const visible = useMemo(
    () => rows.filter((r) => typeFilter === "ALL" || r.compound_type === typeFilter),
    [rows, typeFilter],
  );

  const latest = runs[0];
  const stats = (latest?.stats ?? {}) as Record<string, unknown>;

  return (
    <AdminShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl">Compound evidence</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Derived facts linking official events, permits, properties, projects and companies.
            Source records are never modified. Nothing here creates an opportunity or sends anything.
            Zero results are shown as zero — matching rules are fixed and never loosened.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={() => run(true)} disabled={busy !== null} className="btn-outline">
            {busy === "preview" ? "Previewing…" : "Preview"}
          </button>
          <button onClick={() => run(false)} disabled={busy !== null} className="btn-solid">
            {busy === "run" ? "Running…" : "Run compounding"}
          </button>
        </div>
      </div>

      <div className="mt-8 grid gap-3 sm:grid-cols-4">
        <Stat label="Compound records" value={rows.length} />
        <Stat label="Spatial match ready" value={String(stats.spatialMatchReady ?? "—")} />
        <Stat label="Pending identifiers" value={String(stats.spatialMatchPending ?? "—")} />
        <Stat label="No geometry" value={String(stats.spatialMatchUnavailable ?? "—")} />
      </div>

      <div className="mt-8">
        <p className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Compounds by type</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ORDER.map((t) => (
            <button
              key={t}
              onClick={() => setTypeFilter(typeFilter === t ? "ALL" : t)}
              className={`border p-4 text-left ${typeFilter === t ? "border-foreground" : "border-border"}`}
            >
              <p className="text-sm">{TYPE_LABELS[t]}</p>
              <p className="mt-1 text-2xl">{byType[t] ?? 0}</p>
            </button>
          ))}
        </div>
      </div>

      {summary && (
        <pre className="mono mt-6 overflow-auto border border-border p-4 text-[11px]">
          {JSON.stringify(summary, null, 2)}
        </pre>
      )}

      <div className="mt-10">
        <div className="flex items-center justify-between">
          <p className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
            Derived records {typeFilter === "ALL" ? "" : `· ${TYPE_LABELS[typeFilter]}`}
          </p>
          {typeFilter !== "ALL" && (
            <button onClick={() => setTypeFilter("ALL")} className="mono text-[10px] uppercase tracking-[0.12em] underline">
              Clear filter
            </button>
          )}
        </div>

        {visible.length === 0 ? (
          <p className="mt-4 border border-border p-5 text-sm text-muted-foreground">
            No compound evidence for this selection. Zero is a real result — nothing was loosened to produce matches.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {visible.map((r) => (
              <div key={r.id} className="border border-border p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-medium">{TYPE_LABELS[r.compound_type] ?? r.compound_type}</p>
                  <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                    {r.link_method} · {new Date(r.created_at).toLocaleString()}
                  </span>
                </div>
                <p className="mt-2 text-sm">{r.reason}</p>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Field label="Event type" value={r.event_type ?? "—"} />
                  <Field label="Event date" value={r.event_date ?? "—"} />
                  <Field label="Permit date" value={r.permit_date ?? "—"} />
                  <Field
                    label="Elapsed"
                    value={r.elapsed_days == null ? "—" : `${r.elapsed_days} days after event`}
                  />
                  <Field label="Permit type" value={r.permit_type ?? "—"} />
                  <Field
                    label="Service relevance"
                    value={r.service_relevance_match.length ? r.service_relevance_match.join(", ") : "none recorded"}
                  />
                  <Field label="Permit signals" value={r.permit_signal_ids.length || "—"} />
                  <Field
                    label="Company pattern"
                    value={
                      r.affected_project_count == null
                        ? "—"
                        : `${r.affected_project_count} project(s) · ${r.affected_property_count ?? 0} property(ies) · ${r.time_window_days ?? "—"} day window`
                    }
                  />
                </div>
                {r.intersection_basis && (
                  <p className="mt-4 text-xs text-muted-foreground">Basis: {r.intersection_basis}</p>
                )}
                <div className="mono mt-4 flex flex-wrap gap-4 text-[10px] uppercase tracking-[0.12em]">
                  {r.event_id && <Link className="underline" to={`/admin/entities/event/${r.event_id}`}>Event</Link>}
                  {r.property_id && <Link className="underline" to={`/admin/entities/property/${r.property_id}`}>Property</Link>}
                  {r.project_id && <Link className="underline" to={`/admin/entities/project/${r.project_id}`}>Project</Link>}
                  {r.company_id && <Link className="underline" to={`/admin/entities/company/${r.company_id}`}>Company</Link>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-12">
        <p className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Compounding runs</p>
        <div className="mt-3 overflow-x-auto border border-border">
          <table className="w-full text-sm">
            <thead className="bg-secondary/40">
              <tr className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                <th className="px-4 py-3 text-left">Started</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-right">Pairs examined</th>
                <th className="px-4 py-3 text-right">Intersections</th>
                <th className="px-4 py-3 text-right">Priority changes</th>
                <th className="px-4 py-3 text-left">Compounds</th>
              </tr>
            </thead>
            <tbody>
              {runs.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-5 text-muted-foreground">No runs recorded yet.</td></tr>
              )}
              {runs.map((run) => {
                const s = (run.stats ?? {}) as Record<string, unknown>;
                const types = (s.compoundsByType ?? {}) as Record<string, number>;
                return (
                  <tr key={run.id} className="border-t border-border align-top">
                    <td className="px-4 py-3">{new Date(run.started_at).toLocaleString()}</td>
                    <td className="px-4 py-3">
                      {run.status}{run.dry_run ? " (preview)" : ""}
                      {run.error && <span className="block text-xs text-destructive">{run.error}</span>}
                    </td>
                    <td className="px-4 py-3 text-right">{String(s.pairsExamined ?? "—")}</td>
                    <td className="px-4 py-3 text-right">{String(s.intersections ?? "—")}</td>
                    <td className="px-4 py-3 text-right">{String(s.priorityChanges ?? "—")}</td>
                    <td className="px-4 py-3 text-xs">
                      {Object.keys(types).length
                        ? Object.entries(types).map(([k, v]) => `${TYPE_LABELS[k] ?? k}: ${v}`).join(" · ")
                        : "none"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
};

export default CompoundEvidence;
