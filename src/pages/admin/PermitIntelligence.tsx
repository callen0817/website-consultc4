import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AdminShell from "./AdminShell";
import { supabase } from "@/integrations/supabase/client";
import { money } from "@/lib/estimate";
import { toast } from "sonner";

/**
 * Permit intelligence — a lightweight read of what public permit data is producing.
 * Deliberately not a separate analytics app: counts, markets, project types, service
 * fit, construction value represented, and organizations seen repeatedly.
 */

interface PermitRow {
  id: string;
  company: string | null;
  title: string;
  city: string | null;
  source_market: string | null;
  source_agency: string | null;
  permit_number: string | null;
  permit_status: string | null;
  permit_category: string | null;
  permit_relevance: string | null;
  permit_valuation: number | null;
  permit_issued_date: string | null;
  square_feet: number | null;
  recommended_service: string | null;
  priority: string | null;
  outreach_status: string;
  created_at: string;
}

interface SourceRow {
  slug: string;
  name: string;
  market: string | null;
  agency: string | null;
  dataset: string | null;
  adapter: string | null;
  status: string;
  last_run_at: string | null;
  last_cursor: string | null;
  data_quality: Record<string, number> | null;
  update_frequency: string | null;
  access_limits: string | null;
  notes: string | null;
}

interface RunRow {
  id: string;
  source_slug: string;
  market: string | null;
  window_days: number | null;
  finished_at: string | null;
  records_examined: number | null;
  relevant: number | null;
  high: number | null;
  medium: number | null;
  low: number | null;
  not_relevant: number | null;
  created: number | null;
  enriched: number | null;
  error: string | null;
  dry_run: boolean;
}

const QUALITY_FIELDS = [
  ["address", "Address"],
  ["description", "Description"],
  ["square_feet", "Sq ft"],
  ["valuation", "Valuation"],
  ["owner", "Owner"],
  ["architect", "Architect"],
  ["contractor", "Contractor"],
  ["status", "Status"],
] as const;

const Tile = ({ label, value, hint }: { label: string; value: string; hint?: string }) => (
  <div className="border border-border p-5">
    <span className="mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{label}</span>
    <p className="mt-2 font-display text-3xl">{value}</p>
    {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
  </div>
);

const Bars = ({ title, rows }: { title: string; rows: [string, number][] }) => {
  const max = Math.max(1, ...rows.map(([, n]) => n));
  return (
    <div>
      <h3 className="mono text-[11px] uppercase tracking-[0.16em] text-accent">{title}</h3>
      <div className="mt-3 space-y-2">
        {rows.length === 0 && <p className="text-xs text-muted-foreground">No records yet.</p>}
        {rows.map(([label, n]) => (
          <div key={label} className="text-sm">
            <div className="flex justify-between gap-4">
              <span className="truncate">{label}</span>
              <span className="mono text-[11px] text-muted-foreground">{n}</span>
            </div>
            <div className="mt-1 h-px bg-border">
              <div className="h-px bg-foreground" style={{ width: `${(n / max) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const PermitIntelligence = () => {
  const [rows, setRows] = useState<PermitRow[]>([]);
  const [sources, setSources] = useState<SourceRow[]>([]);
  const [runs, setRuns] = useState<RunRow[]>([]);
  const [windowDays, setWindowDays] = useState("30");
  const [custom, setCustom] = useState("");
  const [syncing, setSyncing] = useState<string | null>(null);

  const load = async () => {
    const [{ data: opp }, { data: src }, { data: run }] = await Promise.all([
      supabase
        .from("opportunities")
        .select(
          "id,company,title,city,source_market,source_agency,permit_number,permit_status,permit_category,permit_relevance,permit_valuation,permit_issued_date,square_feet,recommended_service,priority,outreach_status,created_at",
        )
        .not("permit_relevance", "is", null)
        .order("created_at", { ascending: false })
        .limit(1000),
      supabase
        .from("opportunity_sources")
        .select("slug,name,market,agency,dataset,adapter,status,last_run_at,last_cursor,data_quality,update_frequency,access_limits,notes")
        .eq("category", "permits")
        .order("market"),
      supabase
        .from("permit_sync_runs")
        .select("id,source_slug,market,window_days,finished_at,records_examined,relevant,high,medium,low,not_relevant,created,enriched,error,dry_run")
        .order("started_at", { ascending: false })
        .limit(12),
    ]);
    setRows((opp as PermitRow[]) ?? []);
    setSources((src as SourceRow[]) ?? []);
    setRuns((run as RunRow[]) ?? []);
  };

  useEffect(() => {
    load();
  }, []);

  const stats = useMemo(() => {
    const tally = (pick: (r: PermitRow) => string | null) => {
      const m = new Map<string, number>();
      for (const r of rows) {
        const k = pick(r);
        if (!k) continue;
        m.set(k, (m.get(k) ?? 0) + 1);
      }
      return [...m.entries()].sort((a, b) => b[1] - a[1]);
    };
    const fresh = rows.filter((r) => Date.now() - new Date(r.created_at).getTime() < 7 * 86_400_000);
    return {
      total: rows.length,
      high: rows.filter((r) => r.permit_relevance === "HIGH").length,
      fresh: fresh.length,
      value: rows.reduce((sum, r) => sum + (r.permit_valuation ?? 0), 0),
      withSf: rows.filter((r) => r.square_feet != null).length,
      markets: tally((r) => r.source_market),
      categories: tally((r) => r.permit_category?.replace(/-/g, " ") ?? null),
      services: tally((r) => r.recommended_service),
      statuses: tally((r) => r.permit_status),
    };
  }, [rows]);

  const repeatOrgs = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rows) {
      if (!r.company) continue;
      m.set(r.company, (m.get(r.company) ?? 0) + 1);
    }
    return [...m.entries()].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 12);
  }, [rows]);

  const top = useMemo(
    () =>
      [...rows]
        .sort((a, b) => {
          const rank: Record<string, number> = { HIGH: 3, MEDIUM: 2, LOW: 1 };
          return (
            (rank[b.permit_relevance ?? ""] ?? 0) - (rank[a.permit_relevance ?? ""] ?? 0) ||
            (b.square_feet ?? 0) - (a.square_feet ?? 0) ||
            (b.permit_valuation ?? 0) - (a.permit_valuation ?? 0)
          );
        })
        .slice(0, 10),
    [rows],
  );

  const runSync = async (slug: string, dryRun: boolean) => {
    const days = windowDays === "CUSTOM" ? Number(custom) : Number(windowDays);
    if (!days || days < 1 || days > 365) return toast.error("Enter a window between 1 and 365 days");
    setSyncing(slug);
    const { data, error } = await supabase.functions.invoke("permit-sync", {
      body: { sources: [slug], windowDays: days, limit: 50, dryRun },
    });
    setSyncing(null);
    if (error) return toast.error("Sync failed — see the run log below");
    const r = (data as any)?.sources?.[0];
    if (r?.status === "error") toast.error(`${slug}: source unavailable`);
    else
      toast.success(
        `${r?.examined ?? 0} examined · ${r?.relevant ?? 0} relevant · ${r?.created ?? 0} new${dryRun ? " (preview only)" : ""}`,
      );
    load();
  };

  return (
    <AdminShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl">Permit intelligence</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Public building-permit records, classified for likely C4 relevance. Permit construction value
            is the public record's figure — it is never treated as C4 revenue. Nothing is sent to anyone.
          </p>
        </div>
        <div className="flex items-end gap-3">
          <label className="flex items-center gap-2">
            <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Window</span>
            <select
              value={windowDays}
              onChange={(e) => setWindowDays(e.target.value)}
              className="border border-border bg-background px-2 py-1.5 text-xs"
            >
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
              <option value="CUSTOM">Custom</option>
            </select>
          </label>
          {windowDays === "CUSTOM" && (
            <input
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              placeholder="Days"
              aria-label="Custom window in days"
              className="w-20 border border-border bg-background px-2 py-1.5 text-xs"
            />
          )}
          <Link to="/admin/opportunities" className="btn-outline">All opportunities</Link>
        </div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Tile label="Permit opportunities" value={String(stats.total)} hint={`${stats.withSf} with published sq ft`} />
        <Tile label="High relevance" value={String(stats.high)} />
        <Tile label="New this week" value={String(stats.fresh)} />
        <Tile
          label="Construction value represented"
          value={stats.value ? money(stats.value) : "—"}
          hint="Public permit valuation, not C4 revenue"
        />
      </div>

      <div className="mt-12 grid gap-10 lg:grid-cols-2">
        <Bars title="By market" rows={stats.markets} />
        <Bars title="By project type" rows={stats.categories.slice(0, 10)} />
        <Bars title="By likely C4 service" rows={stats.services.slice(0, 10)} />
        <Bars title="By permit status" rows={stats.statuses.slice(0, 10)} />
      </div>

      <section className="mt-14">
        <h2 className="mono text-[11px] uppercase tracking-[0.18em] text-accent">Organizations appearing repeatedly</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Named on more than one relevant permit — candidates for an account opportunity. Contact details are
          never invented; only what the public record published.
        </p>
        <div className="mt-4 grid gap-x-8 gap-y-2 sm:grid-cols-2">
          {repeatOrgs.length === 0 && <p className="text-xs text-muted-foreground">No repeats yet in this data.</p>}
          {repeatOrgs.map(([name, n]) => (
            <div key={name} className="flex justify-between gap-4 border-b border-border py-2 text-sm">
              <span className="truncate">{name}</span>
              <span className="mono text-[11px] text-muted-foreground">{n} permits</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-14">
        <h2 className="mono text-[11px] uppercase tracking-[0.18em] text-accent">Strongest detected permits</h2>
        <div className="mt-4 border-t border-border">
          {top.map((r) => (
            <Link
              key={r.id}
              to={`/admin/opportunities/${r.id}`}
              className="grid grid-cols-12 gap-3 border-b border-border py-4 text-sm hover:bg-muted/60"
            >
              <span className="col-span-3 sm:col-span-1 mono text-[10px] uppercase tracking-[0.12em]">
                {r.permit_relevance}
              </span>
              <span className="col-span-9 sm:col-span-4">
                {r.title}
                <span className="block text-xs text-muted-foreground">
                  {r.permit_category?.replace(/-/g, " ") ?? "unclassified"} · {r.source_market}
                </span>
              </span>
              <span className="col-span-6 sm:col-span-2 text-muted-foreground">{r.recommended_service ?? "—"}</span>
              <span className="col-span-6 sm:col-span-2 text-muted-foreground">
                {r.square_feet ? `${Number(r.square_feet).toLocaleString()} sq ft` : "sq ft not published"}
              </span>
              <span className="col-span-6 sm:col-span-2 text-muted-foreground">
                {r.permit_valuation != null ? money(r.permit_valuation) : "value not published"}
              </span>
              <span className="col-span-6 sm:col-span-1 mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                {r.permit_status ?? "—"}
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-14">
        <h2 className="mono text-[11px] uppercase tracking-[0.18em] text-accent">Sources</h2>
        <div className="mt-4 space-y-4">
          {sources.map((s) => (
            <div key={s.slug} className="border border-border p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-sm">
                    {s.market ?? "—"} · {s.agency ?? s.name}
                  </p>
                  <p className="text-xs text-muted-foreground">{s.dataset ?? s.name}</p>
                  <p className="mt-1 mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                    {s.status.replace(/_/g, " ")}
                    {s.adapter ? ` · ${s.adapter}` : ""}
                    {s.update_frequency ? ` · ${s.update_frequency}` : ""}
                    {s.last_run_at ? ` · last run ${new Date(s.last_run_at).toLocaleString()}` : " · never run"}
                  </p>
                </div>
                {s.adapter !== "csv" && s.status !== "NOT_CONNECTED" && (
                  <div className="flex gap-2">
                    <button disabled={syncing === s.slug} onClick={() => runSync(s.slug, true)} className="btn-outline">
                      {syncing === s.slug ? "Working…" : "Preview"}
                    </button>
                    <button disabled={syncing === s.slug} onClick={() => runSync(s.slug, false)} className="btn-solid">
                      Sync now
                    </button>
                  </div>
                )}
              </div>
              {s.data_quality && (
                <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1">
                  {QUALITY_FIELDS.map(([key, label]) => (
                    <span key={key} className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                      {label} {s.data_quality?.[key] ?? 0}%
                    </span>
                  ))}
                </div>
              )}
              {(s.notes || s.access_limits) && (
                <p className="mt-3 text-xs text-muted-foreground">{[s.notes, s.access_limits].filter(Boolean).join(" · ")}</p>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="mt-14">
        <h2 className="mono text-[11px] uppercase tracking-[0.18em] text-accent">Recent sync runs</h2>
        <div className="mt-4 border-t border-border">
          {runs.map((r) => (
            <div key={r.id} className="grid grid-cols-12 gap-3 border-b border-border py-3 text-sm">
              <span className="col-span-12 sm:col-span-3">
                {r.source_slug}
                <span className="block text-xs text-muted-foreground">
                  {r.finished_at ? new Date(r.finished_at).toLocaleString() : "—"} · {r.window_days}d
                  {r.dry_run ? " · preview" : ""}
                </span>
              </span>
              {r.error ? (
                <span className="col-span-12 sm:col-span-9 text-xs text-muted-foreground">
                  Source unavailable: {r.error.slice(0, 160)}
                </span>
              ) : (
                <span className="col-span-12 sm:col-span-9 mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  {r.records_examined} examined · {r.relevant} relevant · {r.high} high · {r.medium} medium · {r.low} low ·{" "}
                  {r.not_relevant} not relevant · {r.created} new · {r.enriched} enriched
                </span>
              )}
            </div>
          ))}
          {runs.length === 0 && <p className="py-6 text-sm text-muted-foreground">No sync has run yet.</p>}
        </div>
      </section>
    </AdminShell>
  );
};

export default PermitIntelligence;
