import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AdminShell from "./AdminShell";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

/**
 * Phase 5B — federal procurement (SAM.gov) source management and research runs.
 * Preview never writes; Sync retains evidence and creates opportunities only for
 * relevant, actionable, active notices. Nothing is ever sent to a buyer.
 */

interface SourceRow {
  slug: string;
  name: string;
  status: string;
  agency: string | null;
  dataset: string | null;
  endpoint: string | null;
  update_frequency: string | null;
  historical_depth: string | null;
  access_limits: string | null;
  notes: string | null;
  last_run_at: string | null;
  last_run_summary: Record<string, unknown> | null;
}

interface RunRow {
  id: string;
  started_at: string;
  finished_at: string | null;
  window_days: number | null;
  records_examined: number;
  relevant: number;
  high: number;
  medium: number;
  low: number;
  not_relevant: number;
  created: number;
  enriched: number;
  error: string | null;
  dry_run: boolean;
  quality: Record<string, unknown> | null;
}

interface CandidateRow {
  notice_id: string;
  title: string | null;
  notice_type: string | null;
  agency: string | null;
  relevance: string;
  intent_strength: string | null;
  delivery_type: string | null;
  service_match: string[] | null;
  set_aside: string | null;
  state: string | null;
  contact_available: boolean;
  expired: boolean;
  became_opportunity: boolean;
  response_deadline: string | null;
  posted_date: string | null;
  reasons: string[] | null;
  source_url: string | null;
}

const Stat = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="border border-border p-4">
    <p className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
    <p className="mt-1 text-2xl">{value}</p>
  </div>
);

const RELEVANCES = ["ALL", "HIGH", "MEDIUM", "LOW", "IRRELEVANT"];

const FederalProcurement = () => {
  const [source, setSource] = useState<SourceRow | null>(null);
  const [runs, setRuns] = useState<RunRow[]>([]);
  const [candidates, setCandidates] = useState<CandidateRow[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [windowDays, setWindowDays] = useState(90);
  const [relevance, setRelevance] = useState("ALL");
  const [preview, setPreview] = useState<Record<string, unknown>[] | null>(null);
  const [summary, setSummary] = useState<Record<string, unknown> | null>(null);

  const load = async () => {
    const [{ data: src }, { data: runRows }, { data: cands }] = await Promise.all([
      supabase.from("opportunity_sources").select("slug,name,status,agency,dataset,endpoint,update_frequency,historical_depth,access_limits,notes,last_run_at,last_run_summary").eq("slug", "sam-gov-contract-opportunities").maybeSingle(),
      supabase.from("permit_sync_runs").select("*").eq("source_slug", "sam-gov-contract-opportunities").order("started_at", { ascending: false }).limit(10),
      supabase.from("federal_notice_candidates").select("notice_id,title,notice_type,agency,relevance,intent_strength,delivery_type,service_match,set_aside,state,contact_available,expired,became_opportunity,response_deadline,posted_date,reasons,source_url").order("posted_date", { ascending: false }).limit(300),
    ]);
    setSource((src as SourceRow) ?? null);
    setRuns((runRows as RunRow[]) ?? []);
    setCandidates((cands as CandidateRow[]) ?? []);
  };

  useEffect(() => { load(); }, []);

  const run = async (dryRun: boolean) => {
    setBusy(dryRun ? "preview" : "sync");
    const { data, error } = await supabase.functions.invoke("sam-sync", {
      body: { windowDays, dryRun, limit: 1000, requestBudget: 8 },
    });
    setBusy(null);
    if (error) {
      const detail = "context" in error && error.context ? await (error.context as Response).text() : error.message;
      toast.error("Federal sync failed");
      setSummary({ error: detail });
      return;
    }
    const result = data as { summary: Record<string, unknown>; preview: Record<string, unknown>[] };
    setSummary(result.summary);
    setPreview(result.preview ?? []);
    toast.success(dryRun ? "Preview complete — nothing written" : "Sync complete");
    if (!dryRun) load();
  };

  const visible = useMemo(
    () => candidates.filter((c) => relevance === "ALL" || c.relevance === relevance),
    [candidates, relevance],
  );

  const counts = useMemo(() => {
    const by = (r: string) => candidates.filter((c) => c.relevance === r).length;
    return { high: by("HIGH"), medium: by("MEDIUM"), low: by("LOW"), irrelevant: by("IRRELEVANT") };
  }, [candidates]);

  const isWaiting = source?.status === "WAITING_FOR_REGISTRATION";

  return (
    <AdminShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl">Federal procurement</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Official SAM.gov Contract Opportunities API. Notices are classified and organised for C4 review only —
            nothing is bid, submitted or sent to a contracting officer.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className={`flex items-center gap-2 ${isWaiting ? "opacity-50" : ""}`}>
            <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Window</span>
            <select
              value={windowDays}
              onChange={(e) => setWindowDays(Number(e.target.value))}
              disabled={isWaiting}
              className="border border-border bg-background px-2 py-1.5 text-xs"
            >
              {[7, 30, 90, 180, 365].map((d) => <option key={d} value={d}>{d} days</option>)}
            </select>
          </label>
          <button
            onClick={() => run(true)}
            disabled={busy !== null || isWaiting}
            className="btn-outline disabled:opacity-50"
            title={isWaiting ? "Waiting for SAM.gov entity registration" : undefined}
          >
            {busy === "preview" ? "Previewing…" : "Preview"}
          </button>
          <button
            onClick={() => run(false)}
            disabled={busy !== null || isWaiting}
            className="btn-solid disabled:opacity-50"
            title={isWaiting ? "Waiting for SAM.gov entity registration" : undefined}
          >
            {busy === "sync" ? "Syncing…" : "Sync"}
          </button>
        </div>
      </div>

      {isWaiting && (
        <div className="mt-6 border border-border bg-muted/30 p-5 text-sm">
          <p className="font-medium">Phase 5B on hold: WAITING FOR SAM REGISTRATION</p>
          <p className="mt-2 text-muted-foreground">
            The SAM.gov entity registration has been submitted and is pending approval. The current basic API key
            allows only ~10 requests per day — not enough to hydrate the 193 open candidate descriptions. Preview and
            Sync are disabled so the basic allowance is not consumed. All 373 retrieved notices, classification results,
            signals, entities, contacts, and audit history are preserved. When registration activates the higher daily
            allowance (~1,000 requests), Phase 5B will resume: hydrate descriptions, re-score, and decide whether SAM.gov
            warrants recurring monitoring.
          </p>
        </div>
      )}


      {source && (
        <div className="mt-8 border border-border p-5 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-medium">{source.name}</p>
            <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              {source.status} · last run {source.last_run_at ? new Date(source.last_run_at).toLocaleString() : "never"}
            </span>
          </div>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            <div><dt className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Agency</dt><dd>{source.agency}</dd></div>
            <div><dt className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Dataset</dt><dd>{source.dataset}</dd></div>
            <div className="sm:col-span-2"><dt className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Endpoint</dt><dd className="break-all">{source.endpoint}</dd></div>
            <div><dt className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Update frequency</dt><dd>{source.update_frequency}</dd></div>
            <div><dt className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Historical depth</dt><dd>{source.historical_depth}</dd></div>
            <div className="sm:col-span-2"><dt className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Access limits</dt><dd>{source.access_limits}</dd></div>
            <div className="sm:col-span-2"><dt className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Terms / access notes</dt><dd>{source.notes}</dd></div>
          </dl>
        </div>
      )}

      <div className="mt-8 grid gap-3 sm:grid-cols-4">
        <Stat label="High relevance" value={counts.high} />
        <Stat label="Medium" value={counts.medium} />
        <Stat label="Low (research)" value={counts.low} />
        <Stat label="Irrelevant (tuning)" value={counts.irrelevant} />
      </div>

      {summary && (
        <div className="mt-8 border border-border p-5">
          <p className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Last run report</p>
          <pre className="mt-3 max-h-80 overflow-auto text-xs leading-relaxed">{JSON.stringify(summary, null, 2)}</pre>
        </div>
      )}

      <div className="mt-10 flex flex-wrap items-center gap-2">
        {RELEVANCES.map((r) => (
          <button
            key={r}
            onClick={() => setRelevance(r)}
            className={`border px-3 py-1.5 mono text-[10px] uppercase tracking-[0.12em] ${
              relevance === r ? "border-foreground" : "border-border text-muted-foreground hover:border-foreground"
            }`}
          >
            {r}
          </button>
        ))}
        <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
          {visible.length} retained notices
        </span>
      </div>

      <div className="mt-3 border-t border-border">
        {visible.map((c) => (
          <div key={c.notice_id} className="border-b border-border py-4 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <p className="max-w-3xl">{c.title ?? c.notice_id}</p>
              <span className={`mono text-[10px] uppercase tracking-[0.12em] ${c.relevance === "HIGH" ? "text-accent" : "text-muted-foreground"}`}>
                {c.relevance}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {[c.notice_type, c.agency, c.state, c.delivery_type, (c.service_match ?? []).join(" / ")].filter(Boolean).join(" · ")}
            </p>
            <p className="mt-1 mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              {c.posted_date ? `posted ${c.posted_date}` : "posted unknown"}
              {c.response_deadline ? ` · due ${new Date(c.response_deadline).toLocaleDateString()}` : " · no deadline published"}
              {c.expired ? " · expired" : ""}
              {c.set_aside ? ` · set-aside: ${c.set_aside} · eligibility review` : ""}
              {c.contact_available ? " · buyer published" : " · no buyer published"}
              {c.became_opportunity ? " · in review queue" : ""}
            </p>
            {c.reasons?.length ? <p className="mt-1 text-xs text-muted-foreground">{c.reasons.join(" ")}</p> : null}
            {c.source_url && (
              <a href={c.source_url} target="_blank" rel="noreferrer" className="mt-1 inline-block mono text-[10px] uppercase tracking-[0.12em] underline">
                Source notice
              </a>
            )}
          </div>
        ))}
        {visible.length === 0 && (
          <p className="py-8 text-sm text-muted-foreground">
            No retained federal notices yet. Run a preview to measure the market, then sync to retain evidence.
          </p>
        )}
      </div>

      {runs.length > 0 && (
        <div className="mt-10">
          <p className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Run history</p>
          <div className="mt-3 border-t border-border">
            {runs.map((r) => (
              <div key={r.id} className="grid grid-cols-2 gap-2 border-b border-border py-3 text-xs sm:grid-cols-7">
                <span>{new Date(r.started_at).toLocaleString()}</span>
                <span>{r.window_days}d window</span>
                <span>{r.records_examined} examined</span>
                <span>{r.high} high / {r.medium} medium</span>
                <span>{r.low} low / {r.not_relevant} irrelevant</span>
                <span>{r.created} created / {r.enriched} updated</span>
                <span className={r.error ? "text-accent" : "text-muted-foreground"}>{r.error ? "error" : "ok"}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {preview && preview.length > 0 && (
        <p className="mt-8 text-sm text-muted-foreground">
          Preview classified {preview.length} notices without writing anything.{" "}
          <Link to="/admin/opportunities" className="underline">Opportunities queue</Link>
        </p>
      )}
    </AdminShell>
  );
};

export default FederalProcurement;
