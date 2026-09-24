import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AdminShell from "./AdminShell";
import { supabase } from "@/integrations/supabase/client";
import { money } from "@/lib/estimate";
import { OUTREACH_STATUSES } from "@/config/opportunityRules";
import { NOT_ENOUGH_INFORMATION } from "@/lib/opportunity";
import { processNewSignals } from "@/lib/opportunityStore";
import { sendApprovedOutreach } from "@/lib/sendOutreach";
import { toast } from "sonner";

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
  "id,kind,title,company,organization_type,city,state,trigger,trigger_date,recommended_service,recommended_services,potential_value_low,potential_value_high,contact_name,contact_title,source,priority,priority_score,outreach_status,coverage_status,coverage_market,campaign_slug,existing_client,is_demo,signal_count,created_at,notice_type,relevance,response_deadline,set_aside,service_delivery_type,email";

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
    onClick={onClick}
    className={`border px-3 py-1.5 mono text-[10px] uppercase tracking-[0.12em] ${
      active ? "border-foreground" : "border-border text-muted-foreground hover:border-foreground"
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

const Opportunities = () => {
  const [rows, setRows] = useState<OpportunityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [priority, setPriority] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [kind, setKind] = useState("ALL");
  const [source, setSource] = useState("ALL");
  const [market, setMarket] = useState("ALL");
  const [service, setService] = useState("ALL");
  const [days, setDays] = useState("ALL");
  const [onlyExisting, setOnlyExisting] = useState(false);
  const [noticeType, setNoticeType] = useState("ALL");
  const [relevance, setRelevance] = useState("ALL");
  const [deadline, setDeadline] = useState("ALL");
  const [delivery, setDelivery] = useState("ALL");
  const [setAside, setSetAside] = useState("ALL");
  const [onlyContact, setOnlyContact] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);


  const load = useCallback(async () => {
    const { data } = await supabase
      .from("opportunities")
      .select(SELECT_COLUMNS)
      .order("priority_score", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });
    setRows((data as OpportunityRow[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const options = useMemo(() => {
    const uniq = (list: (string | null)[]) => [...new Set(list.filter(Boolean) as string[])].sort();
    return {
      sources: uniq(rows.map((r) => r.source)),
      markets: uniq(rows.map((r) => r.coverage_market ?? r.city)),
      services: uniq(rows.flatMap((r) => r.recommended_services ?? [])),
      noticeTypes: uniq(rows.map((r) => r.notice_type)),
      setAsides: uniq(rows.map((r) => r.set_aside)),
    };
  }, [rows]);

  const visible = rows.filter((r) => {
    if (noticeType !== "ALL" && r.notice_type !== noticeType) return false;
    if (relevance !== "ALL" && r.relevance !== relevance) return false;
    if (deadline !== "ALL" && deadlineBucket(r.response_deadline) !== deadline) return false;
    if (delivery !== "ALL" && r.service_delivery_type !== delivery) return false;
    if (setAside !== "ALL" && r.set_aside !== setAside) return false;
    if (onlyContact && !r.email && !r.contact_name) return false;
    if (priority !== "ALL" && r.priority !== priority) return false;
    if (status !== "ALL" && r.outreach_status !== status) return false;
    if (kind !== "ALL" && r.kind !== kind) return false;
    if (source !== "ALL" && r.source !== source) return false;
    if (market !== "ALL" && (r.coverage_market ?? r.city) !== market) return false;
    if (service !== "ALL" && !(r.recommended_services ?? []).includes(service)) return false;
    if (onlyExisting && !r.existing_client) return false;
    if (days !== "ALL" && ageDays(r.created_at) > Number(days)) return false;
    if (q.trim()) {
      const hay = `${r.title} ${r.company} ${r.city} ${r.trigger} ${r.contact_name} ${r.source}`.toLowerCase();
      if (!hay.includes(q.trim().toLowerCase())) return false;
    }
    return true;
  });

  const allVisibleSelected = visible.length > 0 && visible.every((r) => selected.has(r.id));

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  /** Batch actions over the selected rows — deterministic, never sends anything. */
  const runBatch = async (action: "reclassify" | "approve" | "reject" | "sent") => {
    const ids = [...selected];
    if (!ids.length) return;
    setBusy(true);
    try {
      if (action === "reclassify") {
        const { processed } = await processNewSignals(ids);
        toast.success(`${processed} opportunit${processed === 1 ? "y" : "ies"} reclassified`);
      } else {
        const fields =
          action === "approve"
            ? { outreach_status: "READY_TO_SEND", outreach_approved_at: new Date().toISOString() }
            : action === "sent"
              ? { outreach_status: "SENT" }
              : { outreach_status: "NOT_INTERESTED" };
        const { error } = await supabase
          .from("opportunities")
          .update({ ...fields, last_activity_at: new Date().toISOString() })
          .in("id", ids);
        if (error) throw error;
        if (action === "approve") await sendApprovedOutreach(ids);
        else toast.success(`${ids.length} updated — ${action === "sent" ? "marked sent" : "marked not interested"}`);
      }
      setSelected(new Set());
      await load();
    } catch (e: any) {
      toast.error(e?.message ?? "Batch action failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl">Opportunities</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            C4-identified potential projects and accounts. Nothing is sent automatically.
          </p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={async () => {
              const { processed } = await processNewSignals();
              toast.success(processed ? `${processed} new signal(s) researched` : "No unprocessed signals");
              if (processed) window.location.reload();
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
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search company, property, trigger, contact…"
          aria-label="Search opportunities"
          className="w-full border border-border bg-background px-4 py-3 text-sm outline-none focus:border-foreground"
        />
        <div className="flex flex-wrap gap-2">
          {["ALL", "HIGH", "MEDIUM", "LOW"].map((p) => (
            <Chip key={p} active={priority === p} onClick={() => setPriority(p)}>{p}</Chip>
          ))}
          <span className="w-2" />
          {["ALL", "PROJECT", "ACCOUNT"].map((k) => (
            <Chip key={k} active={kind === k} onClick={() => setKind(k)}>{k}</Chip>
          ))}
          <span className="w-2" />
          {["ALL", "7", "30", "90"].map((d) => (
            <Chip key={d} active={days === d} onClick={() => setDays(d)}>{d === "ALL" ? "ALL DATES" : `${d}D`}</Chip>
          ))}
          <Chip active={onlyExisting} onClick={() => setOnlyExisting(!onlyExisting)}>Existing client</Chip>
          <Chip active={onlyContact} onClick={() => setOnlyContact(!onlyContact)}>Contact available</Chip>
        </div>
        <div className="flex flex-wrap gap-3">
          {[
            { label: "Status", value: status, set: setStatus, list: OUTREACH_STATUSES as readonly string[] },
            { label: "Source", value: source, set: setSource, list: options.sources },
            { label: "Market", value: market, set: setMarket, list: options.markets },
            { label: "Service", value: service, set: setService, list: options.services },
            { label: "Notice type", value: noticeType, set: setNoticeType, list: options.noticeTypes },
            { label: "Relevance", value: relevance, set: setRelevance, list: ["HIGH", "MEDIUM", "LOW"] },
            { label: "Deadline", value: deadline, set: setDeadline, list: ["URGENT", "SOON", "ACTIVE", "EXPIRED", "UNKNOWN"] },
            { label: "Delivery", value: delivery, set: setDelivery, list: ["REMOTE_PRODUCTION", "PHYSICAL_CAPTURE", "HYBRID"] },
            { label: "Set-aside", value: setAside, set: setSetAside, list: options.setAsides },
          ].map((f) => (
            <label key={f.label} className="flex items-center gap-2">
              <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{f.label}</span>
              <select
                value={f.value}
                onChange={(e) => f.set(e.target.value)}
                className="border border-border bg-background px-2 py-1.5 text-xs"
              >
                <option value="ALL">All</option>
                {f.list.map((v) => (
                  <option key={v} value={v}>{v.replace(/_/g, " ")}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
          {visible.length} of {rows.length} opportunities
        </p>
        <button
          onClick={() => setSelected(allVisibleSelected ? new Set() : new Set(visible.map((r) => r.id)))}
          className="mono text-[10px] uppercase tracking-[0.12em] underline"
        >
          {allVisibleSelected ? "Clear selection" : `Select all ${visible.length}`}
        </button>
      </div>

      {selected.size > 0 && (
        <div className="sticky top-14 z-30 mt-3 flex flex-wrap items-center gap-3 border border-foreground bg-background p-3 lg:top-[68px]">
          <span className="mono text-[10px] uppercase tracking-[0.12em]">{selected.size} selected</span>
          <button disabled={busy} onClick={() => runBatch("reclassify")} className="btn-outline">Reclassify</button>
          <button disabled={busy} onClick={() => runBatch("approve")} className="btn-solid">Approve drafts</button>
          <button disabled={busy} onClick={() => runBatch("sent")} className="btn-outline">Mark sent</button>
          <button disabled={busy} onClick={() => runBatch("reject")} className="btn-outline">Not interested</button>
          <button onClick={() => setSelected(new Set())} className="mono text-[10px] uppercase tracking-[0.12em] underline">
            Clear
          </button>
        </div>
      )}

      <div className="mt-3 border-t border-border">
        {visible.map((r) => (
          <div
            key={r.id}
            className={`flex items-start gap-3 border-b border-border py-5 text-sm ${selected.has(r.id) ? "bg-muted/60" : "hover:bg-muted/40"}`}
          >
            <input
              type="checkbox"
              aria-label={`Select ${r.company ?? r.title}`}
              checked={selected.has(r.id)}
              onChange={() => toggle(r.id)}
              className="mt-1 h-4 w-4 shrink-0 accent-foreground"
            />
            <Link to={`/admin/opportunities/${r.id}`} className="grid flex-1 grid-cols-12 gap-3">
            <span className="col-span-3 sm:col-span-1"><PriorityBadge priority={r.priority} /></span>
            <span className="col-span-9 sm:col-span-3">
              {r.company ?? r.title}
              <span className="block text-xs text-muted-foreground">{r.title}</span>
              <span className="mt-1 flex flex-wrap gap-2">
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
              {r.contact_name ?? "—"}
              {r.contact_title && <span className="block text-[11px]">{r.contact_title}</span>}
            </span>
            <span className="col-span-6 sm:col-span-1 mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
              {r.outreach_status.replace(/_/g, " ")}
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
