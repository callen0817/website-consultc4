import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AdminShell from "./AdminShell";
import { supabase } from "@/integrations/supabase/client";
import { money } from "@/lib/estimate";
import { canReview, reviewLabel, REVIEW_FILTERS, REVIEWABLE, UNREVIEWED } from "@/lib/opportunityReview";
import { NOT_ENOUGH_INFORMATION } from "@/lib/opportunity";
import { processNewSignals } from "@/lib/opportunityStore";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export interface OpportunityRow {
  id: string;
  kind: string;
  title: string;
  company: string | null;
  organization_type: string | null;
  city: string | null;
  state: string | null;
  trigger: string | null;
  trigger_date: string | null;
  recommended_service: string | null;
  recommended_services: string[] | null;
  potential_value_low: number | null;
  potential_value_high: number | null;
  contact_name: string | null;
  contact_title: string | null;
  source: string | null;
  priority: string | null;
  priority_score: number | null;
  outreach_status: string;
  outreach_sent_at: string | null;
  archived_at: string | null;
  promoted_lead_id: string | null;
  permit_category: string | null;
  detected_project_type: string | null;
  coverage_status: string | null;
  coverage_market: string | null;
  campaign_slug: string | null;
  existing_client: boolean;
  is_demo: boolean;
  signal_count: number;
  created_at: string;
  notice_type: string | null;
  relevance: string | null;
  response_deadline: string | null;
  set_aside: string | null;
  service_delivery_type: string | null;
  email: string | null;
}

export const SELECT_COLUMNS =
  "id,kind,title,company,organization_type,city,state,trigger,trigger_date,recommended_service,recommended_services,potential_value_low,potential_value_high,contact_name,contact_title,source,priority,priority_score,outreach_status,outreach_sent_at,archived_at,promoted_lead_id,permit_category,detected_project_type,coverage_status,coverage_market,campaign_slug,existing_client,is_demo,signal_count,created_at,notice_type,relevance,response_deadline,set_aside,service_delivery_type,email";

/** Deadline buckets for procurement notices — mirrors the server-side rule. */
export const deadlineBucket = (deadline: string | null) => {
  if (!deadline) return "UNKNOWN";
  const days = Math.ceil((new Date(deadline).getTime() - Date.now()) / 86_400_000);
  if (Number.isNaN(days)) return "UNKNOWN";
  if (days < 0) return "EXPIRED";
  if (days <= 3) return "URGENT";
  if (days <= 7) return "SOON";
  return "ACTIVE";
};

const ageDays = (iso: string) => Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 86_400_000));

const Chip = ({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) => (
  <button
    aria-pressed={active}
    onClick={onClick}
    className={`border px-3 py-1.5 mono text-[10px] uppercase tracking-[0.12em] ${
      active ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground hover:border-foreground"
    }`}
  >
    {children}
  </button>
);

export const PriorityBadge = ({ priority }: { priority: string | null }) => (
  <span
    className={`mono text-[10px] uppercase tracking-[0.12em] ${
      priority === "HIGH" ? "text-accent" : priority === "MEDIUM" ? "text-foreground" : "text-muted-foreground"
    }`}
  >
    {priority ?? "—"}
  </span>
);

const PAGE_SIZE = 50;

/** Quote a value for a PostgREST or() filter so commas/parens can't break it. */
const pgq = (v: string) => `"${v.replace(/["\\]/g, "")}"`;

const Opportunities = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const category = searchParams.get("category") ?? "all";
  const [rows, setRows] = useState<OpportunityRow[]>([]);
  const [total, setTotal] = useState(0);
  const [allTotal, setAllTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const status = REVIEW_FILTERS.find(([value]) => value === searchParams.get("review"))?.[0] ?? "ALL";
  const setStatus = (value: string) => setSearchParams((params) => {
    const next = new URLSearchParams(params);
    if (value === "ALL") next.delete("review"); else next.set("review", value);
    return next;
  });
  const [projectType, setProjectType] = useState("ALL");
  const [market, setMarket] = useState("ALL");
  const [service, setService] = useState("ALL");
  const request = useRef(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [approvePlan, setApprovePlan] = useState<{ approvable: string[]; rejected: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [options, setOptions] = useState({ projectTypes: [] as string[], markets: [] as string[], services: [] as string[] });

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    supabase.rpc("opportunity_filter_options").then(({ data }) => {
      if (data) setOptions({ projectTypes: [], markets: [], services: [], ...(data as object) });
    });
    supabase.from("opportunities").select("id", { count: "exact", head: true }).then(({ count }) => setAllTotal(count ?? 0));
  }, []);

  const filterKey = JSON.stringify([category, debouncedQ, status, projectType, market, service]);
  useEffect(() => { setPage(0); }, [filterKey]);
  useEffect(() => { setSelected(new Set()); setApprovePlan(null); }, [filterKey, page]);

  /** All filtering, counting and paging happen in the database — never limited to loaded rows. */
  const load = useCallback(async () => {
    const current = ++request.current;
    setLoading(true);
    let query = supabase.from("opportunities").select(SELECT_COLUMNS, { count: "exact" });
    if (category === "permits") query = query.not("permit_type", "is", null);
    if (category === "federal") query = query.not("notice_id", "is", null);
    if (category === "recovery") {
      const propertyIds = new Set<string>();
      for (let offset = 0; ; offset += 500) {
        const { data: evidence, error } = await supabase.from("compound_evidence")
          .select("id,property_id").not("event_id", "is", null).not("property_id", "is", null)
          .order("id").range(offset, offset + 499);
        if (request.current !== current) return;
        if (error) { toast.error(error.message); setRows([]); setTotal(0); setLoading(false); return; }
        for (const item of evidence ?? []) if (item.property_id) propertyIds.add(item.property_id);
        if (!evidence || evidence.length < 500) break;
      }
      if (!propertyIds.size) { setRows([]); setTotal(0); setLoading(false); return; }
      query = query.in("intel_property_id", [...propertyIds]);
    }
    if (status === "NOT_RESEARCHED") query = query.in("outreach_status", UNREVIEWED);
    else if (status !== "ALL") query = query.eq("outreach_status", status);
    if (status !== "ALL") query = query.is("archived_at", null).is("outreach_sent_at", null).is("promoted_lead_id", null).eq("is_demo", false);
    if (projectType !== "ALL") query = query.or(`permit_category.eq.${pgq(projectType)},and(permit_category.is.null,detected_project_type.eq.${pgq(projectType)})`);
    if (market !== "ALL") query = query.or(`coverage_market.eq.${pgq(market)},and(coverage_market.is.null,city.eq.${pgq(market)})`);
    if (service !== "ALL") query = query.contains("recommended_services", [service]);
    if (debouncedQ) {
      const term = pgq(`%${debouncedQ}%`);
      query = query.or(["title", "company", "city", "trigger", "contact_name", "email", "source"].map((c) => `${c}.ilike.${term}`).join(","));
    }
    const { data, count, error } = await query
      .order("priority_score", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .order("id")
      .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
    if (request.current !== current) return;
    if (error) toast.error(error.message);
    if (page > 0 && count != null && count <= page * PAGE_SIZE) setPage(Math.max(0, Math.ceil(count / PAGE_SIZE) - 1));
    setRows((data as unknown as OpportunityRow[]) ?? []);
    setTotal(count ?? 0);
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey, page]);

  useEffect(() => {
    load();
  }, [load]);

  const visible = rows;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const from = total ? page * PAGE_SIZE + 1 : 0;
  const to = Math.min(total, page * PAGE_SIZE + rows.length);

  const selectable = visible.filter(canReview);
  const allVisibleSelected = selectable.length > 0 && selectable.every((r) => selected.has(r.id));

  const toggle = (id: string) => {
    setApprovePlan(null);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  /** Batch approval preview: previously rejected records are held back by default. */

  const planApprove = async () => {
    const ids = [...selected];
    if (!ids.length) return;
    setBusy(true);
    const rejected: string[] = [];
    for (let i = 0; i < ids.length; i += 200) {
      const { data, error } = await supabase
        .from("opportunities")
        .select("id")
        .in("id", ids.slice(i, i + 200))
        .eq("outreach_status", "NOT_INTERESTED");
      if (error) { setBusy(false); return toast.error(error.message); }
      rejected.push(...(data ?? []).map((r) => r.id as string));
    }
    setBusy(false);
    const rej = new Set(rejected);
    const approvable = ids.filter((id) => !rej.has(id));
    if (!rejected.length) return runBatch("approve", approvable);
    setApprovePlan({ approvable, rejected });
  };

  /** Batch actions over the selected rows — deterministic, never sends anything. */
  const runBatch = async (
    action: "approve" | "reject" | "clear",
    idsOverride?: string[],
    reason?: string,
  ) => {
    const ids = idsOverride ?? [...selected];
    if (!ids.length) { setApprovePlan(null); return toast("Nothing to change"); }
    setBusy(true);
    try {
      const next = action === "approve" ? "APPROVED" : action === "reject" ? "NOT_INTERESTED" : "NOT_RESEARCHED";
      const decision = action === "clear" ? "Cleared decision" : reviewLabel(next);
      let update = supabase.from("opportunities").update({
        outreach_status: next,
        outreach_approved_at: action === "approve" ? new Date().toISOString() : null,
        status_change_source: "BATCH_ACTION",
        status_change_reason: reason ?? decision,
        status_change_batch_id: crypto.randomUUID(),
        last_activity_at: new Date().toISOString(),
      }).in("id", ids).in("outreach_status", REVIEWABLE).is("outreach_sent_at", null)
        .is("promoted_lead_id", null).is("archived_at", null).eq("is_demo", false);
      if (action === "approve" && !reason) update = update.neq("outreach_status", "NOT_INTERESTED");
      const { data, error } = await update.select("outreach_status");
      if (error) throw error;
      const ready = data.filter((r) => r.outreach_status === "READY_TO_SEND").length;
      toast.success(`${data.length} updated · ${decision}${ready ? " · " + ready + " ready to send" : ""}`);
      setSelected(new Set());
      setApprovePlan(null);
      await load();
    } catch (e: any) {
      toast.error(e?.message ?? "Batch action failed");
    } finally {
      setBusy(false);
    }
  };

  const approveWithOverride = async () => {
    if (!approvePlan) return;
    const n = approvePlan.rejected.length;
    if (!window.confirm(`Change ${n} previously rejected opportunit${n === 1 ? "y" : "ies"} from Not approved to Approved?`)) return;
    await runBatch("approve", [...approvePlan.approvable, ...approvePlan.rejected], "Batch approve — intentional rejection override");
  };

  return (
    <AdminShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl">Opportunities</h1>
          <p className="mt-2 text-sm text-muted-foreground">Approved projects move to Ready to Send when a business email is available.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const { processed } = await processNewSignals();
                toast.success(processed ? `${processed} new signal(s) researched` : "No unprocessed signals");
                if (processed) await load();
              } catch (error) {
                toast.error(error instanceof Error ? error.message : "Could not process signals");
              } finally { setBusy(false); }
            }}
            className="btn-outline"
          >
            Process new signals
          </button>
          <Link to="/admin/opportunities/import" className="btn-outline">Import CSV</Link>
          <Link to="/admin/outreach" className="btn-solid">Outreach queue</Link>
        </div>
      </div>

      <div className="mt-8 space-y-3">
        <div role="group" aria-label="Review status" className="flex flex-wrap gap-2">
          {REVIEW_FILTERS.map(([value, label]) => (
            <Chip key={value} active={status === value} onClick={() => setStatus(value)}>{label}</Chip>
          ))}
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)}
          placeholder="Search company, property, scope, contact or email…" aria-label="Search opportunities"
          className="w-full border border-border bg-background px-4 py-3 text-sm outline-none focus:border-foreground" />
        <details className="border-y border-border py-3" open={category !== "all" || projectType !== "ALL" || market !== "ALL" || service !== "ALL"}>
          <summary className="cursor-pointer text-sm">Project filters{[category !== "all" && category, projectType !== "ALL" && projectType, market !== "ALL" && market, service !== "ALL" && service].filter(Boolean).map((v) => " · " + v)}</summary>
          <div role="group" aria-label="Opportunity categories" className="my-3 flex flex-wrap gap-2">
            {[{ value: "all", label: "All sources" }, { value: "permits", label: "Permits" }, { value: "federal", label: "Federal" }, { value: "recovery", label: "Recovery-linked" }].map((item) => (
              <Button key={item.value} variant="outline" size="sm" aria-pressed={category === item.value}
                className={`rounded-none ${category === item.value ? "border-foreground text-foreground" : "text-muted-foreground"}`}
                onClick={() => { setSelected(new Set()); setApprovePlan(null); setPage(0); setSearchParams((params) => { const next = new URLSearchParams(params); item.value === "all" ? next.delete("category") : next.set("category", item.value); return next; }); }}>
                {item.label}
              </Button>
            ))}
            {category === "recovery" && <Link to="/admin/entities?type=event" className="self-center text-sm underline">Recovery events</Link>}
          </div>
          <div className="flex flex-wrap gap-3">
            {[
              { label: "Project type", value: projectType, set: setProjectType, list: options.projectTypes },
              { label: "Market", value: market, set: setMarket, list: options.markets },
              { label: "Service", value: service, set: setService, list: options.services },
            ].map((f) => (
              <label key={f.label} className="flex items-center gap-2">
                <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{f.label}</span>
                <select
                  value={f.value}
                  onChange={(e) => f.set(e.target.value)}
                  className="max-w-[55vw] border border-border bg-background px-2 py-1.5 text-xs"
                >
                  <option value="ALL">All</option>
                  {f.list.map((v) => (
                    <option key={v} value={v}>{v.replace(/[-_]/g, " ")}</option>
                  ))}
                </select>
              </label>
            ))}
            <button className="text-xs underline" onClick={() => {
              setProjectType("ALL"); setMarket("ALL"); setService("ALL");
              setSearchParams((params) => { const next = new URLSearchParams(params); next.delete("category"); return next; });
            }}>Clear project filters</button>
          </div>
        </details>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
          {total.toLocaleString()} matching · {allTotal.toLocaleString()} total · showing {from}–{to}
        </p>
        <div className="flex items-center gap-3">
          <button disabled={loading || page === 0} onClick={() => setPage(page - 1)} className="mono text-[10px] uppercase tracking-[0.12em] underline disabled:opacity-40">Prev</button>
          <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Page {page + 1} / {pages}</span>
          <button disabled={loading || page + 1 >= pages} onClick={() => setPage(page + 1)} className="mono text-[10px] uppercase tracking-[0.12em] underline disabled:opacity-40">Next</button>
          <button disabled={loading || busy || !selectable.length}
            onClick={() => { setApprovePlan(null); setSelected(allVisibleSelected ? new Set() : new Set(selectable.map((r) => r.id))); }}
            className="mono text-[10px] uppercase tracking-[0.12em] underline"
          >
            {allVisibleSelected ? "Clear selection" : `Select page (${selectable.length})`}
          </button>
        </div>
      </div>

      {selected.size > 0 && (
        <div
          role="toolbar"
          aria-label="Batch actions"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-foreground bg-background/95 backdrop-blur"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-3 sm:gap-3">
            <span className="mono text-[10px] uppercase tracking-[0.12em]">{selected.size} selected</span>
            <span className="text-xs text-muted-foreground">Staff approval allows scheduled outreach after contact and draft checks.</span>
            <button disabled={busy} onClick={planApprove} className="btn-solid">Approve</button>
            <button disabled={busy} onClick={() => runBatch("reject")} className="btn-outline">Not approved</button>
            <button disabled={busy} onClick={() => runBatch("clear")} className="btn-outline">Clear decision</button>
            <button onClick={() => { setSelected(new Set()); setApprovePlan(null); }} className="mono text-[10px] uppercase tracking-[0.12em] underline">
              Clear
            </button>
          </div>
          {approvePlan && (
            <div role="alertdialog" aria-label="Approval summary" className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 border-t border-border px-4 py-3 text-sm sm:gap-3">
              <span>
                {approvePlan.approvable.length} opportunit{approvePlan.approvable.length === 1 ? "y" : "ies"} will be approved.{" "}
                {approvePlan.rejected.length} previously rejected will remain Not approved.
              </span>
              <button disabled={busy} onClick={() => runBatch("approve", approvePlan.approvable)} className="btn-solid">
                Approve {approvePlan.approvable.length}
              </button>
              <button disabled={busy} onClick={approveWithOverride} className="btn-outline">
                Include {approvePlan.rejected.length} previously rejected
              </button>
              <button onClick={() => setApprovePlan(null)} className="mono text-[10px] uppercase tracking-[0.12em] underline">
                Cancel
              </button>
            </div>
          )}
        </div>
      )}

      <div className={`mt-3 border-t border-border ${selected.size > 0 ? (approvePlan ? "pb-72 sm:pb-40" : "pb-52 sm:pb-24") : ""}`}>
        {visible.map((r) => (
          <div
            key={r.id}
            className={`flex items-start gap-3 border-b border-border py-5 text-sm ${selected.has(r.id) ? "bg-muted/60" : "hover:bg-muted/40"}`}
          >
            <input
              type="checkbox"
              aria-label={`Select ${r.company ?? r.title}`}
              disabled={!canReview(r) || busy || loading}
              checked={selected.has(r.id)}
              onChange={() => toggle(r.id)}
              className="mt-1 h-4 w-4 shrink-0 accent-foreground"
            />
            <Link to={`/admin/opportunities/${r.id}`} state={{ backTo: searchParams.toString() }} className="grid flex-1 grid-cols-12 gap-3">
            <span className="col-span-3 sm:col-span-1"><PriorityBadge priority={r.priority} /></span>
            <span className="col-span-9 sm:col-span-3">
              {r.company ?? r.title}
              <span className="block text-xs text-muted-foreground">{r.title}</span>
              <span className="mt-1 flex flex-wrap gap-2">
                {(r.permit_category || r.detected_project_type) && <span className="text-xs text-muted-foreground">{(r.permit_category || r.detected_project_type)?.replace(/[-_]/g, " ")}</span>}
                {r.kind === "ACCOUNT" && (
                  <span className="mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">Account</span>
                )}
                {r.existing_client && (
                  <span className="mono text-[9px] uppercase tracking-[0.12em] text-accent">Existing client</span>
                )}
                {r.is_demo && (
                  <span className="mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">Demo</span>
                )}
                {r.signal_count > 1 && (
                  <span className="mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
                    {r.signal_count} signals
                  </span>
                )}
              </span>
            </span>
            <span className="col-span-6 sm:col-span-2 text-muted-foreground">{r.trigger ?? "—"}</span>
            <span className="col-span-6 sm:col-span-1 text-muted-foreground">
              {r.city ?? "—"}
              {r.coverage_status === "REVIEW_REQUIRED" && (
                <span className="block mono text-[9px] uppercase tracking-[0.1em] text-accent">Coverage review</span>
              )}
            </span>
            <span className="col-span-6 sm:col-span-2 text-muted-foreground">{r.recommended_service ?? "—"}</span>
            <span className="col-span-6 sm:col-span-1">
              {r.potential_value_low != null ? (
                `${money(r.potential_value_low)}–${money(r.potential_value_high)}`
              ) : (
                <span className="mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
                  {NOT_ENOUGH_INFORMATION}
                </span>
              )}
            </span>
            <span className="col-span-6 sm:col-span-1 text-muted-foreground">
              {r.contact_name || (r.email ? "Company contact" : "—")}
              {r.contact_title && <span className="block text-[11px]">{r.contact_title}</span>}
            </span>
            <span className="col-span-6 sm:col-span-1 mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
              {reviewLabel(r.outreach_status)}
              <span className="block">{ageDays(r.created_at)}d</span>
            </span>
            </Link>
          </div>
        ))}
        {!loading && visible.length === 0 && (
          <p className="py-8 text-sm text-muted-foreground">
            No opportunities match these filters. Import a CSV to test the engine.
          </p>
        )}
      </div>
    </AdminShell>
  );
};

export default Opportunities;
