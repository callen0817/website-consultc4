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

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("opportunities")
      .select(SELECT)
      .eq("is_demo", false)
      .order("last_activity_at", { ascending: false })
      .limit(2000);
    setRows((data as Row[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /**
   * Records touched by the scheduled acquisition run are flagged pending. They
   * qualify themselves here — bounded, deterministic, zero AI cost — so new
   * actionable work appears without anyone pressing a button. Approved drafts
   * are never overwritten; the store's versioning rules still apply.
   */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("opportunities")
        .select("id")
        .eq("qualification_pending", true)
        .eq("is_demo", false)
        .limit(BATCH_LIMIT);
      const ids = (data ?? []).map((r: Row) => r.id as string);
      if (cancelled || ids.length === 0) return;
      try {
        const result = await qualifyBatch({ ids, generateDrafts: true, limit: BATCH_LIMIT });
        await supabase.from("opportunities").update({ qualification_pending: false }).in("id", ids);
        if (cancelled) return;
        setStats(result);
        toast.success(`${result.examined} new or changed opportunities qualified automatically`);
        load();
      } catch (err) {
        if (!cancelled) toast.error(err instanceof Error ? err.message : "Automatic qualification failed");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [load]);

  const counts = useMemo(() => {
    const c = {
      highPriority: 0,
      actionable: 0,
      needsReview: 0,
      notActionable: 0,
      unqualified: 0,
      deadlinesThisWeek: 0,
      draftsToReview: 0,
      readyToSend: 0,
      needsContact: 0,
      needsPricingInfo: 0,
      replies: 0,
      outdated: 0,
    };
    for (const r of rows) {
      if (!r.actionability) c.unqualified++;
      if (r.actionability === "ACTIONABLE") c.actionable++;
      if (r.actionability === "NEEDS_REVIEW") c.needsReview++;
      if (r.actionability === "NOT_ACTIONABLE") c.notActionable++;
      if (r.priority === "HIGH" && r.actionability === "ACTIONABLE") c.highPriority++;
      if (["OVERDUE", "TODAY", "NEXT_3_DAYS", "NEXT_7_DAYS"].includes(r.action_timing ?? "")) c.deadlinesThisWeek++;
      if (["DRAFT_READY", "C4_REVIEW"].includes(r.draft_status ?? "")) c.draftsToReview++;
      if (["APPROVED", "READY_TO_SEND"].includes(r.draft_status ?? "")) c.readyToSend++;
      if (r.next_action === "FIND_CONTACT") c.needsContact++;
      if (r.pricing_status === "NEEDS_INFORMATION") c.needsPricingInfo++;
      if (r.funnel_stage === "REPLIED") c.replies++;
      if (r.action_package_outdated) c.outdated++;
    }
    return c;
  }, [rows]);

  const markets = useMemo(() => [...new Set(rows.map((r) => r.source_market).filter(Boolean))].sort(), [rows]);
  const services = useMemo(() => [...new Set(rows.map((r) => r.recommended_service).filter(Boolean))].sort(), [rows]);

  const visible = useMemo(() => {
    const out = rows.filter((r) => {
      if (f.actionability && (r.actionability ?? "UNQUALIFIED") !== f.actionability) return false;
      if (f.nextAction && r.next_action !== f.nextAction) return false;
      if (f.timing && r.action_timing !== f.timing) return false;
      if (f.pricing && r.pricing_status !== f.pricing) return false;
      if (f.draft && (r.draft_status ?? "NONE") !== f.draft) return false;
      if (f.market && r.source_market !== f.market) return false;
      if (f.service && r.recommended_service !== f.service) return false;
      if (f.priority && r.priority !== f.priority) return false;
      if (f.funnel && r.funnel_stage !== f.funnel) return false;
      if (f.contactable === "YES" && !(r.email || r.phone)) return false;
      if (f.contactable === "NO" && (r.email || r.phone)) return false;
      return true;
    });
    const timingRank: Record<string, number> = { OVERDUE: 0, TODAY: 1, NEXT_3_DAYS: 2, NEXT_7_DAYS: 3, NEXT_30_DAYS: 4, NO_KNOWN_DEADLINE: 5 };
    const priorityRank: Record<string, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };
    const sorted = [...out];
    if (sort === "priority") sorted.sort((a, b) => (priorityRank[a.priority ?? "LOW"] ?? 3) - (priorityRank[b.priority ?? "LOW"] ?? 3));
    else if (sort === "deadline") sorted.sort((a, b) => (timingRank[a.action_timing ?? "NO_KNOWN_DEADLINE"] ?? 9) - (timingRank[b.action_timing ?? "NO_KNOWN_DEADLINE"] ?? 9));
    else if (sort === "freshness") sorted.sort((a, b) => String(b.trigger_date ?? "").localeCompare(String(a.trigger_date ?? "")));
    else if (sort === "value") sorted.sort((a, b) => Number(b.potential_value_high ?? 0) - Number(a.potential_value_high ?? 0));
    else if (sort === "evidence") sorted.sort((a, b) => Number(b.signal_count ?? 0) - Number(a.signal_count ?? 0));
    return sorted.slice(0, 300);
  }, [rows, f, sort]);

  const runBatch = async (onlyUnqualified: boolean) => {
    setBusy(true);
    try {
      const s = await qualifyBatch({ limit: batchSize, onlyUnqualified, generateDrafts: true });
      setStats(s);
      toast.success(`${s.examined} examined · ${s.actionable} actionable · ${s.draftsGenerated} drafts · 0 AI requests`);
      await load();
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
        <Count label="High priority actionable" value={counts.highPriority} />
        <Count label="Actionable" value={counts.actionable} />
        <Count label="Deadlines this week" value={counts.deadlinesThisWeek} />
        <Count label="Drafts to review" value={counts.draftsToReview} />
        <Count label="Ready to send" value={counts.readyToSend} hint="C4 sends manually" />
        <Count label="Needs contact" value={counts.needsContact} />
        <Count label="Needs pricing information" value={counts.needsPricingInfo} />
        <Count label="Replies to handle" value={counts.replies} />
        <Count label="Needs review" value={counts.needsReview} />
        <Count label="Not actionable" value={counts.notActionable} />
        <Count label="Not yet qualified" value={counts.unqualified} hint="Run a bounded batch" />
        <Count label="New evidence — review" value={counts.outdated} />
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
        {loading ? "Loading…" : `${visible.length} shown of ${rows.length} live opportunities`}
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
