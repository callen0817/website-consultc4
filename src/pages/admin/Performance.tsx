/**
 * Source performance reporting (Phase 5G). Reporting only — no predictive scoring.
 */
import { useEffect, useMemo, useState } from "react";
import AdminShell from "./AdminShell";
import { supabase } from "@/integrations/supabase/client";
import { money } from "@/lib/estimate";

type Row = Record<string, any>;

interface Bucket {
  key: string;
  opportunities: number;
  actionable: number;
  contacted: number;
  replied: number;
  proposals: number;
  won: number;
  lost: number;
  revenue: number;
}

const empty = (key: string): Bucket => ({ key, opportunities: 0, actionable: 0, contacted: 0, replied: 0, proposals: 0, won: 0, lost: 0, revenue: 0 });

const rate = (n: number, d: number) => (d === 0 ? "—" : `${Math.round((n / d) * 100)}%`);

const Table = ({ title, buckets }: { title: string; buckets: Bucket[] }) => (
  <section className="mt-12">
    <h2 className="mono text-[11px] uppercase tracking-[0.18em] text-accent">{title}</h2>
    <div className="mt-4 overflow-x-auto border-t border-border">
      <table className="w-full text-sm">
        <thead>
          <tr className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
            <th className="py-3 text-left">{title}</th>
            <th className="text-right">Opps</th>
            <th className="text-right">Actionable</th>
            <th className="text-right">Actionable rate</th>
            <th className="text-right">Contacted</th>
            <th className="text-right">Replied</th>
            <th className="text-right">Reply rate</th>
            <th className="text-right">Proposals</th>
            <th className="text-right">Won</th>
            <th className="text-right">Lost</th>
            <th className="text-right">Win rate</th>
            <th className="text-right">Revenue</th>
          </tr>
        </thead>
        <tbody>
          {buckets.map((b) => (
            <tr key={b.key} className="border-b border-border/60">
              <td className="py-3">{b.key}</td>
              <td className="text-right">{b.opportunities}</td>
              <td className="text-right">{b.actionable}</td>
              <td className="text-right">{rate(b.actionable, b.opportunities)}</td>
              <td className="text-right">{b.contacted}</td>
              <td className="text-right">{b.replied}</td>
              <td className="text-right">{rate(b.replied, b.contacted)}</td>
              <td className="text-right">{b.proposals}</td>
              <td className="text-right">{b.won}</td>
              <td className="text-right">{b.lost}</td>
              <td className="text-right">{rate(b.won, b.won + b.lost)}</td>
              <td className="text-right">{b.revenue ? money(b.revenue) : "—"}</td>
            </tr>
          ))}
          {buckets.length === 0 && (
            <tr>
              <td className="py-6 text-sm text-muted-foreground" colSpan={12}>No records yet.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  </section>
);

const Performance = () => {
  const [agg, setAgg] = useState<Row[]>([]);
  const [outcomes, setOutcomes] = useState<Row[]>([]);
  const [includeTest, setIncludeTest] = useState(false);

  // Buckets are aggregated in the database over every opportunity.
  useEffect(() => {
    (async () => {
      const { data } = await supabase.rpc("performance_report", { _include_test: includeTest });
      setAgg((data as Row[]) ?? []);
      const { data: oc } = await supabase.from("opportunity_outcomes").select("stage,lost_reason,is_test").in("stage", ["LOST"]).range(0, 999);
      const { count: testCount } = await supabase.from("opportunity_outcomes").select("id", { count: "exact", head: true }).eq("is_test", true);
      setOutcomes([...((oc as Row[]) ?? []), { __testCount: testCount ?? 0 }]);
    })();
  }, [includeTest]);

  const report = useMemo(() => {
    const build = (dim: string): Bucket[] =>
      agg.filter((r) => r.dimension === dim).map((r) => ({
        ...empty(r.bucket),
        opportunities: Number(r.opportunities), actionable: Number(r.actionable), contacted: Number(r.contacted),
        replied: Number(r.replied), proposals: Number(r.proposals), won: Number(r.won), lost: Number(r.lost), revenue: Number(r.revenue ?? 0),
      }));
    const lostReasons = new Map<string, number>();
    for (const o of outcomes) {
      if (o.__testCount !== undefined) continue;
      if (!includeTest && o.is_test) continue;
      lostReasons.set(o.lost_reason ?? "OTHER", (lostReasons.get(o.lost_reason ?? "OTHER") ?? 0) + 1);
    }
    return {
      bySource: build("source"),
      byMarket: build("market"),
      byService: build("service"),
      byEvidence: build("evidence"),
      lostReasons: [...lostReasons.entries()].sort((a, b) => b[1] - a[1]),
      testOutcomes: Number(outcomes.find((o) => o.__testCount !== undefined)?.__testCount ?? 0),
    };
  }, [agg, outcomes, includeTest]);

  return (
    <AdminShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl">Source performance</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Which sources, markets and services actually produce C4 work. Reporting only — no predictive scoring.
          </p>
        </div>
        <label className="text-xs text-muted-foreground">
          <input type="checkbox" checked={includeTest} onChange={(e) => setIncludeTest(e.target.checked)} className="mr-2" />
          Include test outcomes ({report.testOutcomes})
        </label>
      </div>

      <Table title="Source" buckets={report.bySource} />
      <Table title="Market" buckets={report.byMarket} />
      <Table title="Service" buckets={report.byService} />
      <Table title="Evidence type" buckets={report.byEvidence} />

      <section className="mt-12">
        <h2 className="mono text-[11px] uppercase tracking-[0.18em] text-accent">Loss reasons</h2>
        <ul className="mt-4 space-y-1 border-t border-border pt-4 text-sm">
          {report.lostReasons.map(([reason, n]) => (
            <li key={reason} className="flex justify-between border-b border-border/60 py-2">
              <span>{reason.replace(/_/g, " ")}</span>
              <span>{n}</span>
            </li>
          ))}
          {report.lostReasons.length === 0 && <li className="py-2 text-muted-foreground">No losses recorded yet.</li>}
        </ul>
      </section>
    </AdminShell>
  );
};

export default Performance;
