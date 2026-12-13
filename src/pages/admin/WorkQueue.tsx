/**
 * Daily work queue (Phase 5G): what should C4 do next?
 * Counts, independent filters and sorts over stored deterministic state.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import AdminShell from "./AdminShell";
import { supabase } from "@/integrations/supabase/client";
import { money } from "@/lib/estimate";
import { detectOutdated, qualifyBatch, BATCH_LIMIT, type GenerationStats } from "@/lib/actionPackageStore";

type Row = Record<string, any>;

const Count = ({ label, value, hint }: { label: string; value: number; hint?: string }) => (
  <div className="border border-border p-4">
    <span className="mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{label}</span>
    <p className="font-display text-3xl">{value}</p>
    {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
  </div>
);

const SELECT = "id,title,company,city,state,source,source_market,priority,actionability,next_action,next_action_reason,action_timing,action_deadline,pricing_status,draft_status,funnel_stage,action_package_outdated,potential_value_low,potential_value_high,recommended_service,trigger_date,signal_count,email,phone,contact_name,is_demo";

const WorkQueue = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [stats, setStats] = useState<GenerationStats | null>(null);
  const [batchSize, setBatchSize] = useState(25);
  const [f, setF] = useState({
    actionability: "",
    nextAction: "",
    timing: "",
    pricing: "",
    draft: "",
    market: "",
    service: "",
    priority: "",
    funnel: "",
    contactable: "",
  });
  const [sort, setSort] = useState("priority");

  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<Record<string, any>>({});
  const [drain, setDrain] = useState<string | null>(null);
  const PAGE = 50;
  const fKey = JSON.stringify([f, sort]);
  useEffect(() => setPage(0), [fKey]);

  const loadCounts = useCallback(async () => {
    const { data } = await supabase.rpc("work_queue_counts");
    if (data) setCounts(data as Record<string, any>);
  }, []);

  /** Filtering, sorting, counting and paging all run in the database. */
  const load = useCallback(async () => {
    setLoading(true);
    let q = supabase.from("opportunities").select(SELECT, { count: "exact" }).eq("is_demo", false);
    if (f.actionability === "UNQUALIFIED") q = q.is("actionability", null);
    else if (f.actionability) q = q.eq("actionability", f.actionability);
    if (f.nextAction) q = q.eq("next_action", f.nextAction);
    if (f.timing) q = q.eq("action_timing", f.timing);
    if (f.pricing) q = q.eq("pricing_status", f.pricing);
    if (f.draft === "NONE") q = q.is("draft_status", null);
    else if (f.draft) q = q.eq("draft_status", f.draft);
    if (f.market) q = q.eq("source_market", f.market);
    if (f.service) q = q.eq("recommended_service", f.service);
    if (f.priority) q = q.eq("priority", f.priority);
    if (f.funnel) q = q.eq("funnel_stage", f.funnel);
    if (f.contactable === "YES") q = q.or("email.not.is.null,phone.not.is.null");
    if (f.contactable === "NO") q = q.is("email", null).is("phone", null);
    const order: Record<string, [string, boolean]> = {
      priority: ["priority_score", false], deadline: ["action_deadline", true], freshness: ["trigger_date", false],
      value: ["potential_value_high", false], evidence: ["signal_count", false],
    };
    const [col, asc] = order[sort] ?? order.priority;
    const { data, count } = await q
      .order(col, { ascending: asc, nullsFirst: false })
      .order("id")
      .range(page * PAGE, page * PAGE + PAGE - 1);
    setRows((data as Row[]) ?? []);
    setTotal(count ?? 0);
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fKey, page]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    loadCounts();
  }, [loadCounts]);

  /**
   * Durable queue drain. The daily run flags every new/changed record
   * (qualification_pending) with no row ceiling. Here the queue is drained in
   * bounded batches, highest priority and newest first, until empty; each batch
   * clears only its own flags, so a retry never duplicates work and nothing is
   * skipped. Rejected (NOT_INTERESTED) records are never touched.
   */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let done = 0;
      for (let round = 0; round < 40 && !cancelled; round++) {
        const { data } = await supabase
          .from("opportunities")
          .select("id")
          .eq("qualification_pending", true)
          .eq("is_demo", false)
          .neq("outreach_status", "NOT_INTERESTED")
          .order("priority_score", { ascending: false, nullsFirst: false })
          .order("created_at", { ascending: false })
          .limit(BATCH_LIMIT);
        const ids = (data ?? []).map((r: Row) => r.id as string);
        if (ids.length === 0) break;
        try {
          const result = await qualifyBatch({ ids, generateDrafts: true, limit: BATCH_LIMIT });
          await supabase.from("opportunities").update({ qualification_pending: false }).in("id", ids);
          done += ids.length;
          if (!cancelled) {
            setStats(result);
            setDrain(`${done} queued records qualified…`);
          }
        } catch (err) {
          if (!cancelled) toast.error(err instanceof Error ? err.message : "Automatic qualification failed");
          break;
        }
      }
      if (cancelled) return;
      setDrain(null);
      if (done) {
        toast.success(`${done} new or changed opportunities qualified automatically`);
        load();
        loadCounts();
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const c = (k: string) => Number(counts[k] ?? 0);
  const markets: string[] = counts.markets ?? [];
  const services: string[] = counts.services ?? [];
  const visible = rows;

  const runBatch = async (onlyUnqualified: boolean) => {
    setBusy(true);
    try {
      const s = await qualifyBatch({ limit: batchSize, onlyUnqualified, generateDrafts: true });
      setStats(s);
      toast.success(`${s.examined} examined · ${s.actionable} actionable · ${s.draftsGenerated} drafts · 0 AI requests`);
      await load();
      await loadCounts();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const runStale = async () => {
    setBusy(true);
    try {
      const r = await detectOutdated(200);
      toast.success(`${r.checked} packages checked · ${r.outdated} marked outdated`);
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const Select = ({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: string[] }) => (
    <label className="text-[11px] text-muted-foreground">
      <span className="mono uppercase tracking-[0.12em]">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 block border border-border bg-background px-2 py-1 text-xs">
        <option value="">All</option>
        {options.map((o) => (
          <option key={o} value={o}>{o.replace(/_/g, " ")}</option>
        ))}
      </select>
    </label>
  );

  return (
    <AdminShell>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="font-display text-4xl">Work queue</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Deterministic qualification, internal pricing and zero-cost drafts. No AI request is made at any point.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-[11px] text-muted-foreground">
            <span className="mono uppercase tracking-[0.12em]">Batch size (max {BATCH_LIMIT})</span>
            <input
              value={batchSize}
              onChange={(e) => setBatchSize(Math.min(Math.max(Number(e.target.value) || 1, 1), BATCH_LIMIT))}
              className="mt-1 block w-24 border border-border bg-background px-2 py-1 text-xs"
            />
          </label>
          <button disabled={busy} onClick={() => runBatch(true)} className="btn-solid">Qualify next batch</button>
          <button disabled={busy} onClick={() => runBatch(false)} className="btn-outline">Re-qualify recent</button>
          <button disabled={busy} onClick={runStale} className="btn-outline">Check for new evidence</button>
        </div>
      </div>

      {stats && (
        <div className="mt-6 border border-border p-4 text-xs text-muted-foreground">
          <p className="mono uppercase tracking-[0.12em] text-foreground">Last batch</p>
          <p className="mt-2">
            {stats.examined} examined · {stats.actionable} actionable · {stats.needsReview} needs review · {stats.notActionable} not actionable ·
            {" "}{stats.priceReady} price ready · {stats.needsInformation} needs information · {stats.manualReview} manual review ·
            {" "}{stats.withContact} with contact · {stats.withoutContact} without contact · {stats.draftsGenerated} drafts generated ·
            {" "}{stats.aiRequests} AI requests · ${stats.aiCostUsd.toFixed(2)} AI cost
          </p>
          {stats.errors.length > 0 && <p className="mt-2 text-accent">{stats.errors.length} errors: {stats.errors[0]}</p>}
        </div>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Count label="High priority actionable" value={c("highPriority")} />
        <Count label="Actionable" value={c("actionable")} />
        <Count label="Deadlines this week" value={c("deadlinesThisWeek")} />
        <Count label="Drafts to review" value={c("draftsToReview")} />
        <Count label="Ready to send" value={c("readyToSend")} hint="Approved with email" />
        <Count label="Needs contact" value={c("needsContact")} />
        <Count label="Needs pricing information" value={c("needsPricingInfo")} />
        <Count label="Replies to handle" value={c("replies")} />
        <Count label="Needs review" value={c("needsReview")} />
        <Count label="Not actionable" value={c("notActionable")} />
        <Count label="Not yet qualified" value={c("unqualified")} hint="Run a bounded batch" />
        <Count label="New evidence — review" value={c("outdated")} />
      </div>

      <div className="mt-10 flex flex-wrap gap-4">
        <Select label="Actionability" value={f.actionability} onChange={(v) => setF({ ...f, actionability: v })} options={["ACTIONABLE", "NEEDS_REVIEW", "NOT_ACTIONABLE", "UNQUALIFIED"]} />
        <Select label="Next action" value={f.nextAction} onChange={(v) => setF({ ...f, nextAction: v })} options={["REVIEW_NOW", "EMAIL", "CALL", "PRICE", "FIND_CONTACT", "WAIT", "WATCH", "NO_ACTION"]} />
        <Select label="Deadline" value={f.timing} onChange={(v) => setF({ ...f, timing: v })} options={["OVERDUE", "TODAY", "NEXT_3_DAYS", "NEXT_7_DAYS", "NEXT_30_DAYS", "NO_KNOWN_DEADLINE"]} />
        <Select label="Pricing" value={f.pricing} onChange={(v) => setF({ ...f, pricing: v })} options={["PRICE_READY", "NEEDS_INFORMATION", "MANUAL_REVIEW"]} />
        <Select label="Draft" value={f.draft} onChange={(v) => setF({ ...f, draft: v })} options={["DRAFT_READY", "C4_REVIEW", "APPROVED", "READY_TO_SEND", "NONE"]} />
        <Select label="Market" value={f.market} onChange={(v) => setF({ ...f, market: v })} options={markets} />
        <Select label="Service" value={f.service} onChange={(v) => setF({ ...f, service: v })} options={services} />
        <Select label="Priority" value={f.priority} onChange={(v) => setF({ ...f, priority: v })} options={["HIGH", "MEDIUM", "LOW"]} />
        <Select label="Funnel" value={f.funnel} onChange={(v) => setF({ ...f, funnel: v })} options={["DISCOVERED", "CONTACTED", "REPLIED", "CALL", "PROPOSAL", "WON", "LOST"]} />
        <Select label="Contactable" value={f.contactable} onChange={(v) => setF({ ...f, contactable: v })} options={["YES", "NO"]} />
        <Select label="Sort by" value={sort} onChange={setSort} options={["priority", "deadline", "freshness", "value", "evidence"]} />
      </div>

      <p className="mt-6 text-xs text-muted-foreground">
        {loading ? "Loading…" : `${total.toLocaleString()} matching of ${c("total").toLocaleString()} live opportunities · showing ${total ? page * PAGE + 1 : 0}–${page * PAGE + rows.length}`}
        {drain && <span className="ml-3 text-accent">{drain}</span>}
        {c("pending") > 0 && !drain && <span className="ml-3">{c("pending")} queued for qualification</span>}
        <button disabled={page === 0} onClick={() => setPage(page - 1)} className="ml-4 underline disabled:opacity-40">Prev</button>
        <button disabled={(page + 1) * PAGE >= total} onClick={() => setPage(page + 1)} className="ml-3 underline disabled:opacity-40">Next</button>
      </p>

      <div className="mt-4 overflow-x-auto border-t border-border">
        <table className="w-full text-sm">
          <thead>
            <tr className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              <th className="py-3 text-left">Opportunity</th>
              <th className="text-left">Market</th>
              <th className="text-left">Priority</th>
              <th className="text-left">Actionability</th>
              <th className="text-left">Next action</th>
              <th className="text-left">Deadline</th>
              <th className="text-left">Pricing</th>
              <th className="text-left">Draft</th>
              <th className="text-right">Potential</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr key={r.id} className="border-b border-border/60">
                <td className="py-3">
                  <Link to={`/admin/opportunities/${r.id}`} className="underline">{r.company || r.title}</Link>
                  <span className="block text-[11px] text-muted-foreground">{[r.city, r.state].filter(Boolean).join(", ")}</span>
                  {r.action_package_outdated && <span className="mono text-[10px] uppercase tracking-[0.12em] text-accent">New evidence</span>}
                </td>
                <td className="text-[11px] text-muted-foreground">{r.source_market ?? r.source}</td>
                <td className="text-[11px]">{r.priority}</td>
                <td className="text-[11px]">{(r.actionability ?? "—").replace(/_/g, " ")}</td>
                <td className="text-[11px]">{(r.next_action ?? "—").replace(/_/g, " ")}</td>
                <td className="text-[11px] text-muted-foreground">{r.action_deadline ?? (r.action_timing ?? "—").replace(/_/g, " ")}</td>
                <td className="text-[11px]">{(r.pricing_status ?? "—").replace(/_/g, " ")}</td>
                <td className="text-[11px]">{(r.draft_status ?? "—").replace(/_/g, " ")}</td>
                <td className="text-right text-[11px]">{r.potential_value_high ? money(Number(r.potential_value_high)) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
};

export default WorkQueue;
