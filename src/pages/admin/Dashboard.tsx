import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AdminShell from "./AdminShell";
import { supabase } from "@/integrations/supabase/client";
import { money } from "@/lib/estimate";
import { PIPELINE } from "./Leads";

interface Lead {
  id: string;
  reference: string;
  status: string;
  client_name: string | null;
  city: string | null;
  state: string | null;
  deliverables: string[];
  estimate_low: number | null;
  estimate_high: number | null;
  lead_source: string | null;
  campaign_slug: string | null;
  campaign: string | null;
  priority: string | null;
  call_status: string | null;
  location_review_required: boolean;
  created_at: string;
}

interface Event {
  event: string;
  campaign_slug: string | null;
  lead_reference: string | null;
  created_at: string;
}

/** Funnel order used for the drop-off view. */
const FUNNEL: { event: string; label: string }[] = [
  { event: "landing_viewed", label: "Landing viewed" },
  { event: "cta_clicked", label: "CTA clicked" },
  { event: "configurator_started", label: "Configurator started" },
  { event: "project_type_selected", label: "Project type" },
  { event: "service_selected", label: "Service selected" },
  { event: "size_entered", label: "Size entered" },
  { event: "location_entered", label: "Location entered" },
  { event: "timeline_entered", label: "Timeline entered" },
  { event: "contact_captured", label: "Contact captured" },
  { event: "estimate_generated", label: "Estimate generated" },
  { event: "call_clicked", label: "Call requested" },
  { event: "call_scheduled", label: "Call scheduled" },
];

const Metric = ({ label, value, note }: { label: string; value: string | number; note?: string }) => (
  <div className="border-t border-border pt-5">
    <p className="font-display text-3xl">{value}</p>
    <p className="label mt-2 normal-case tracking-[0.06em]">{label}</p>
    {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
  </div>
);

const Breakdown = ({ title, rows }: { title: string; rows: [string, number][] }) => (
  <section>
    <h2 className="label">{title}</h2>
    <div className="mt-5 border-t border-border">
      {rows.slice(0, 8).map(([k, v]) => (
        <div key={k} className="flex justify-between border-b border-border py-3 text-sm">
          <span className="truncate pr-4">{k}</span>
          <span className="text-muted-foreground">{v}</span>
        </div>
      ))}
      {rows.length === 0 && <p className="py-6 text-sm text-muted-foreground">No data yet.</p>}
    </div>
  </section>
);

const Select = ({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) => (
  <label className="flex flex-col gap-1">
    <span className="label normal-case tracking-[0.06em] text-muted-foreground">{label}</span>
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="border border-border bg-background px-3 py-2 mono text-[11px] uppercase tracking-[0.12em]"
    >
      {options.map((o) => <option key={o} value={o}>{o.replace(/_/g, " ")}</option>)}
    </select>
  </label>
);

const tally = (items: (string | null | undefined)[]) =>
  Object.entries(
    items.reduce<Record<string, number>>((acc, raw) => {
      const k = raw && raw.length ? raw : "unknown";
      acc[k] = (acc[k] ?? 0) + 1;
      return acc;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);

const Dashboard = () => {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [counts, setCounts] = useState({ issues: 0, opportunities: 0, active: 0, contractValue: 0 });

  const [days, setDays] = useState("90");
  const [campaign, setCampaign] = useState("ALL");
  const [source, setSource] = useState("ALL");
  const [service, setService] = useState("ALL");
  const [market, setMarket] = useState("ALL");
  const [status, setStatus] = useState("ALL");

  useEffect(() => {
    (async () => {
      const [l, e, issues, opps, projects] = await Promise.all([
        supabase
          .from("leads")
          .select("id,reference,status,client_name,city,state,deliverables,estimate_low,estimate_high,lead_source,campaign,campaign_slug,priority,call_status,location_review_required,created_at")
          .order("created_at", { ascending: false })
          .limit(1000),
        supabase.from("funnel_events").select("event,campaign_slug,lead_reference,created_at").order("created_at", { ascending: false }).limit(5000),
        supabase.from("issues").select("id", { count: "exact", head: true }).eq("status", "OPEN"),
        supabase.from("opportunities").select("id", { count: "exact", head: true }),
        supabase.from("projects").select("contract_value").eq("status", "ACTIVE"),
      ]);
      setLeads(l.data ?? []);
      setEvents(e.data ?? []);
      setCounts({
        issues: issues.count ?? 0,
        opportunities: opps.count ?? 0,
        active: projects.data?.length ?? 0,
        contractValue: (projects.data ?? []).reduce((s, p) => s + Number(p.contract_value ?? 0), 0),
      });
    })();
  }, []);

  const since = useMemo(() => (days === "ALL" ? null : Date.now() - Number(days) * 86400000), [days]);

  const filtered = useMemo(
    () =>
      leads.filter((l) => {
        if (since && new Date(l.created_at).getTime() < since) return false;
        if (campaign !== "ALL" && (l.campaign_slug ?? "direct") !== campaign) return false;
        if (source !== "ALL" && (l.lead_source ?? "unknown") !== source) return false;
        if (service !== "ALL" && !l.deliverables.includes(service)) return false;
        if (market !== "ALL" && (l.city ?? "unknown") !== market) return false;
        if (status !== "ALL" && l.status !== status) return false;
        return true;
      }),
    [leads, since, campaign, source, service, market, status],
  );

  const eventsInRange = useMemo(
    () => events.filter((e) => (!since || new Date(e.created_at).getTime() >= since) && (campaign === "ALL" || (e.campaign_slug ?? "direct") === campaign)),
    [events, since, campaign],
  );

  const callRefs = useMemo(
    () => new Set(eventsInRange.filter((e) => e.event === "call_clicked" && e.lead_reference).map((e) => e.lead_reference as string)),
    [eventsInRange],
  );

  const estimates = filtered.filter((l) => l.estimate_low != null);
  const callsRequested = filtered.filter((l) => callRefs.has(l.reference) || l.call_status === "SCHEDULED" || l.call_status === "COMPLETED");
  /** Contact captured, estimate shown, but the visitor never asked for a review call. */
  const abandonedAfterContact = filtered.filter(
    (l) =>
      !callRefs.has(l.reference) &&
      (l.call_status ?? "NOT_SCHEDULED") === "NOT_SCHEDULED" &&
      ["NEW", "QUALIFIED"].includes(l.status) &&
      Date.now() - new Date(l.created_at).getTime() > 3600000,
  );

  const pipeline = filtered
    .filter((l) => !["WON", "LOST", "COMPLETE"].includes(l.status))
    .reduce((s, l) => s + (Number(l.estimate_low ?? 0) + Number(l.estimate_high ?? 0)) / 2, 0);

  const sources = tally(filtered.map((l) => l.lead_source));
  const campaigns = tally(filtered.map((l) => l.campaign_slug ?? "direct"));
  const services = tally(filtered.flatMap((l) => l.deliverables));
  const markets = tally(filtered.map((l) => l.city));
  const conversion = filtered.length ? (callsRequested.length / filtered.length) * 100 : 0;

  const funnelCounts = FUNNEL.map((f) => ({
    ...f,
    count: eventsInRange.filter((e) => e.event === f.event).length,
  }));
  const started = funnelCounts.find((f) => f.event === "configurator_started")?.count ?? 0;

  const campaignPerformance = useMemo(() => {
    const keys = [...new Set(filtered.map((l) => l.campaign_slug ?? "direct"))];
    return keys
      .map((k) => {
        const rows = filtered.filter((l) => (l.campaign_slug ?? "direct") === k);
        return {
          k,
          leads: rows.length,
          estimates: rows.filter((l) => l.estimate_low != null).length,
          calls: rows.filter((l) => callRefs.has(l.reference)).length,
          value: rows.reduce((s, l) => s + (Number(l.estimate_low ?? 0) + Number(l.estimate_high ?? 0)) / 2, 0),
        };
      })
      .sort((a, b) => b.leads - a.leads);
  }, [filtered, callRefs]);

  const options = {
    campaign: ["ALL", ...new Set(leads.map((l) => l.campaign_slug ?? "direct"))],
    source: ["ALL", ...new Set(leads.map((l) => l.lead_source ?? "unknown"))],
    service: ["ALL", ...new Set(leads.flatMap((l) => l.deliverables))],
    market: ["ALL", ...new Set(leads.map((l) => l.city ?? "unknown"))],
    status: ["ALL", ...PIPELINE],
  };

  return (
    <AdminShell>
      <h1 className="font-display text-4xl">Acquisition</h1>

      <div className="mt-8 flex flex-wrap gap-4">
        <Select label="Date" value={days} options={["7", "30", "90", "365", "ALL"]} onChange={setDays} />
        <Select label="Campaign" value={campaign} options={options.campaign} onChange={setCampaign} />
        <Select label="Lead source" value={source} options={options.source} onChange={setSource} />
        <Select label="Service" value={service} options={options.service} onChange={setService} />
        <Select label="Market" value={market} options={options.market} onChange={setMarket} />
        <Select label="Status" value={status} options={options.status} onChange={setStatus} />
      </div>

      <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
        <Metric label="Leads" value={filtered.length} />
        <Metric label="Qualified leads" value={filtered.filter((l) => l.status === "QUALIFIED").length} />
        <Metric label="Calls requested" value={callsRequested.length} />
        <Metric label="Estimates generated" value={estimates.length} />
        <Metric label="Estimated pipeline value" value={money(pipeline)} />
        <Metric label="Conversion to call" value={`${conversion.toFixed(0)}%`} note="Leads that asked for a review" />
        <Metric label="Top service" value={services[0]?.[0] ?? "—"} note={services[0] ? `${services[0][1]} requests` : undefined} />
        <Metric label="Top campaign" value={campaigns[0]?.[0] ?? "—"} note={campaigns[0] ? `${campaigns[0][1]} leads` : undefined} />
        <Metric label="Top market" value={markets[0]?.[0] ?? "—"} note={markets[0] ? `${markets[0][1]} leads` : undefined} />
        <Metric label="Abandoned after contact" value={abandonedAfterContact.length} note="No review requested yet" />
      </div>

      <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="High priority (internal)" value={filtered.filter((l) => l.priority === "HIGH").length} />
        <Metric label="Location review required" value={filtered.filter((l) => l.location_review_required).length} />
        <Metric label="Active projects" value={counts.active} />
        <Metric label="Active contract value" value={money(counts.contractValue)} />
      </div>

      <div className="mt-16 grid gap-12 lg:grid-cols-2">
        <section>
          <h2 className="label">Campaign performance</h2>
          <div className="mt-5 border-t border-border">
            <div className="grid grid-cols-12 gap-2 border-b border-border py-2 mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              <span className="col-span-5">Campaign</span>
              <span className="col-span-2 text-right">Leads</span>
              <span className="col-span-2 text-right">Estimates</span>
              <span className="col-span-1 text-right">Calls</span>
              <span className="col-span-2 text-right">Value</span>
            </div>
            {campaignPerformance.map((c) => (
              <div key={c.k} className="grid grid-cols-12 gap-2 border-b border-border py-3 text-sm">
                <span className="col-span-5 truncate">{c.k}</span>
                <span className="col-span-2 text-right">{c.leads}</span>
                <span className="col-span-2 text-right">{c.estimates}</span>
                <span className="col-span-1 text-right">{c.calls}</span>
                <span className="col-span-2 text-right text-muted-foreground">{money(c.value)}</span>
              </div>
            ))}
            {campaignPerformance.length === 0 && <p className="py-6 text-sm text-muted-foreground">No data yet.</p>}
          </div>
        </section>

        <section>
          <h2 className="label">Where visitors drop off</h2>
          <div className="mt-5 border-t border-border">
            {funnelCounts.map((f) => (
              <div key={f.event} className="border-b border-border py-3">
                <div className="flex justify-between text-sm">
                  <span>{f.label}</span>
                  <span className="text-muted-foreground">
                    {f.count}
                    {started > 0 && f.event !== "landing_viewed" && f.event !== "cta_clicked" && (
                      <span className="ml-2 mono text-[10px]">{((f.count / started) * 100).toFixed(0)}%</span>
                    )}
                  </span>
                </div>
                <div className="mt-2 h-px w-full bg-border">
                  <div
                    className="h-px bg-accent"
                    style={{ width: `${started > 0 ? Math.min(100, (f.count / Math.max(started, 1)) * 100) : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="mt-16 grid gap-12 lg:grid-cols-3">
        <Breakdown title="Lead source" rows={sources} />
        <Breakdown title="Services requested" rows={services} />
        <Breakdown title="Markets" rows={markets} />
      </div>

      <div className="mt-16 grid gap-12 lg:grid-cols-3">
        <section className="lg:col-span-2">
          <h2 className="label">Latest leads</h2>
          <div className="mt-5 border-t border-border">
            {filtered.slice(0, 10).map((l) => (
              <Link key={l.id} to={`/admin/leads/${l.id}`} className="grid grid-cols-12 gap-3 border-b border-border py-4 text-sm hover:bg-muted/60">
                <span className="col-span-4 sm:col-span-3 mono text-[11px] tracking-[0.12em] text-accent">{l.reference}</span>
                <span className="col-span-5 sm:col-span-3">{l.client_name ?? "—"}</span>
                <span className="hidden sm:col-span-2 sm:block text-muted-foreground">{l.city ?? "—"}</span>
                <span className="hidden sm:col-span-2 sm:block mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">{l.priority ?? "—"}</span>
                <span className="col-span-3 sm:col-span-2 text-right sm:text-left text-muted-foreground">{l.status}</span>
              </Link>
            ))}
            {filtered.length === 0 && <p className="py-6 text-sm text-muted-foreground">No leads in this view.</p>}
          </div>
        </section>

        <section>
          <h2 className="label">Abandoned after contact</h2>
          <div className="mt-5 border-t border-border">
            {abandonedAfterContact.slice(0, 8).map((l) => (
              <Link key={l.id} to={`/admin/leads/${l.id}`} className="flex justify-between border-b border-border py-3 text-sm hover:bg-muted/60">
                <span>{l.client_name ?? l.reference}</span>
                <span className="mono text-[10px] uppercase tracking-[0.1em] text-accent">{l.priority ?? "—"}</span>
              </Link>
            ))}
            {abandonedAfterContact.length === 0 && <p className="py-6 text-sm text-muted-foreground">None.</p>}
          </div>
          <div className="mt-6 grid gap-6">
            <Metric label="Issues requiring attention" value={counts.issues} />
            <Metric label="Opportunities" value={counts.opportunities} />
          </div>
        </section>
      </div>
    </AdminShell>
  );
};

export default Dashboard;
