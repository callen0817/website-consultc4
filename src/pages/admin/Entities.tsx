/**
 * Entity exploration for the acquisition intelligence layer.
 * Properties, projects, companies and events with their supporting signals and
 * the provenance of every derived relationship.
 */
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import AdminShell from "./AdminShell";
import { supabase } from "@/integrations/supabase/client";
import { money } from "@/lib/estimate";
import { freshnessBucket, signalAgeDays } from "@/lib/intelFreshness";

const Row = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="grid grid-cols-3 gap-4 border-b border-border py-3 text-sm">
    <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{label}</span>
    <span className="col-span-2 break-words">{value ?? "—"}</span>
  </div>
);

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="mt-12">
    <h2 className="mono text-[11px] uppercase tracking-[0.18em] text-accent">{title}</h2>
    <div className="mt-4 border-t border-border">{children}</div>
  </section>
);

const Empty = ({ text }: { text: string }) => <p className="py-6 text-sm text-muted-foreground">{text}</p>;

const TABS = [
  { key: "property", label: "Properties", table: "intel_properties" as const },
  { key: "project", label: "Projects", table: "intel_projects" as const },
  { key: "company", label: "Companies", table: "intel_companies" as const },
  { key: "event", label: "Events", table: "intel_events" as const },
];

export const EntityBrowser = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("type");
  const tab = TABS.some((t) => t.key === requestedTab) ? requestedTab : "property";
  const [rows, setRows] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [reviews, setReviews] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      const next: Record<string, number> = {};
      for (const t of TABS) {
        const { count } = await supabase.from(t.table).select("id", { count: "exact", head: true });
        next[t.key] = count ?? 0;
      }
      setCounts(next);
      const { data } = await supabase
        .from("intel_identity_reviews")
        .select("id,entity_type,reason,detail,status")
        .eq("status", "OPEN")
        .limit(50);
      setReviews(data ?? []);
    })();
  }, []);

  useEffect(() => {
    const t = TABS.find((x) => x.key === tab);
    if (!t) return;
    supabase
      .from(t.table)
      .select("*")
      .order("created_at", { ascending: false })
      .limit(300)
      .then(({ data }) => setRows(data ?? []));
  }, [tab]);

  const label = (r: any) =>
    r.source_address ?? r.name ?? r.canonical_name ?? r.official_name ?? r.event_type ?? r.id;
  const meta = (r: any) =>
    [r.city, r.state, r.project_type, r.company_type, r.status, r.severity].filter(Boolean).join(" · ");

  const filtered = rows.filter((r) =>
    q ? `${label(r)} ${meta(r)}`.toLowerCase().includes(q.toLowerCase()) : true,
  );

  return (
    <AdminShell>
      <h1 className="font-display text-4xl">Entities</h1>
      <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
        Real-world subjects behind the signals. Properties are durable assets; projects are bodies of work
        occurring at them; companies participate in projects; events affect areas.
      </p>

      <div className="mt-8 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setSearchParams({ type: t.key })}
            className={`mono border px-4 py-2 text-[11px] uppercase tracking-[0.14em] ${
              tab === t.key ? "border-foreground bg-foreground text-background" : "border-border"
            }`}
          >
            {t.label} {counts[t.key] ?? 0}
          </button>
        ))}
      </div>

      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Filter"
        className="mt-6 w-full max-w-sm border border-border bg-background px-3 py-2 text-sm"
      />

      {reviews.length > 0 && (
        <Section title={`Identity matches awaiting review (${reviews.length})`}>
          {reviews.map((r) => (
            <Row key={r.id} label={r.entity_type} value={`${r.reason} — ${r.detail ?? ""}`} />
          ))}
        </Section>
      )}

      <div className="mt-10 border-t border-border">
        {filtered.map((r) => (
          <Link
            key={r.id}
            to={`/admin/entities/${tab}/${r.id}`}
            className="grid grid-cols-12 gap-3 border-b border-border py-5 text-sm hover:bg-secondary/40"
          >
            <span className="col-span-7">{label(r)}</span>
            <span className="col-span-5 text-muted-foreground">{meta(r) || "—"}</span>
          </Link>
        ))}
        {filtered.length === 0 && <Empty text="Nothing here yet." />}
      </div>
    </AdminShell>
  );
};

const useSignals = (entityType: string, entityId?: string) => {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    if (!entityId) return;
    (async () => {
      const { data: links } = await supabase
        .from("intel_signal_links")
        .select("signal_id,relationship,match_basis,confidence,link_method,source,source_record")
        .eq("entity_type", entityType)
        .eq("entity_id", entityId)
        .limit(500);
      const ids = (links ?? []).map((l) => l.signal_id);
      if (ids.length === 0) return setRows([]);
      const { data: signals } = await supabase
        .from("opportunity_signals")
        .select("id,source,source_url,source_record_id,signal_type,intent_strength,signal_date,trigger,summary,permit_status,relevance,opportunity_id,detected_at")
        .in("id", ids);
      const byId = new Map((signals ?? []).map((s) => [s.id, s]));
      setRows(
        (links ?? [])
          .map((l) => ({ ...l, signal: byId.get(l.signal_id) }))
          .filter((r) => r.signal)
          .sort((a, b) =>
            String(b.signal.signal_date ?? b.signal.detected_at).localeCompare(
              String(a.signal.signal_date ?? a.signal.detected_at),
            ),
          ),
      );
    })();
  }, [entityType, entityId]);
  return rows;
};

const SignalTimeline = ({ entityType, entityId }: { entityType: string; entityId?: string }) => {
  const rows = useSignals(entityType, entityId);
  if (rows.length === 0) return <Empty text="No signals linked yet." />;
  return (
    <>
      {rows.map((r) => {
        const s = r.signal;
        const date = s.signal_date ?? String(s.detected_at).slice(0, 10);
        return (
          <div key={r.signal_id} className="border-b border-border py-5 text-sm">
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="mono text-[11px] tracking-[0.12em]">{date}</span>
              <span className="mono text-[10px] uppercase tracking-[0.14em] text-accent">
                {s.signal_type ?? "SIGNAL"} · {s.intent_strength ?? "UNCLASSIFIED"}
              </span>
              <span className="mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                {freshnessBucket(date)} days · age {signalAgeDays(date) ?? "?"}
              </span>
            </div>
            <p className="mt-2">{s.trigger ?? s.summary ?? "Source record retained."}</p>
            <p className="mono mt-2 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              Linked as {r.relationship} — {r.match_basis ?? "no basis recorded"} · {r.confidence} ·{" "}
              {r.link_method === "AUTOMATIC" ? "automatic" : "manually confirmed"} · {r.source ?? "source unknown"}
              {r.source_record ? ` · ${r.source_record}` : ""}
            </p>
            {s.source_url && (
              <a href={s.source_url} target="_blank" rel="noreferrer" className="mono text-[10px] underline">
                Open source record
              </a>
            )}
            {s.opportunity_id && (
              <Link to={`/admin/opportunities/${s.opportunity_id}`} className="mono ml-4 text-[10px] underline">
                Opportunity
              </Link>
            )}
          </div>
        );
      })}
    </>
  );
};

export const PropertyDetail = () => {
  const { id } = useParams();
  const [p, setP] = useState<any>(null);
  const [projects, setProjects] = useState<any[]>([]);
  const [opps, setOpps] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      const [{ data: prop }, { data: proj }, { data: o }, { data: ev }] = await Promise.all([
        supabase.from("intel_properties").select("*").eq("id", id).maybeSingle(),
        supabase.from("intel_projects").select("*").eq("property_id", id),
        supabase.from("opportunities").select("id,title,priority,recommended_service,service_delivery_type").eq("intel_property_id", id),
        supabase.from("intel_event_properties").select("id,exposure_basis,evidence,confidence,event_id,intel_events(event_type,official_name)").eq("property_id", id),
      ]);
      setP(prop);
      setProjects(proj ?? []);
      setOpps(o ?? []);
      setEvents(ev ?? []);
    })();
  }, [id]);

  if (!p) return <AdminShell><p className="text-sm text-muted-foreground">Loading…</p></AdminShell>;

  return (
    <AdminShell>
      <Link to="/admin/entities" className="mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">← Entities</Link>
      <h1 className="mt-4 font-display text-3xl">{p.source_address ?? p.normalized_address}</h1>

      <Section title="Property">
        <Row label="Normalized" value={p.normalized_address} />
        <Row label="City / state" value={[p.city, p.state].filter(Boolean).join(", ") || "—"} />
        <Row label="Postal / country" value={[p.postal_code, p.country].filter(Boolean).join(", ") || "—"} />
        <Row label="Parcel / APN" value={p.parcel_apn ?? "Unknown"} />
        <Row label="Property type" value={p.property_type ?? "Unknown"} />
        <Row label="Building SF" value={p.building_sf ? Number(p.building_sf).toLocaleString() : "Unknown"} />
        <Row label="Lot acres" value={p.lot_acres ?? "Unknown"} />
        <Row label="Year built" value={p.year_built ?? "Unknown"} />
        <Row label="Coordinates" value={p.latitude && p.longitude ? `${p.latitude}, ${p.longitude}` : "Unknown"} />
        <Row label="Source confidence" value={p.source_confidence} />
      </Section>

      <Section title={`Projects at this property (${projects.length})`}>
        {projects.map((pr) => (
          <Link key={pr.id} to={`/admin/entities/project/${pr.id}`} className="grid grid-cols-12 gap-3 border-b border-border py-4 text-sm hover:bg-secondary/40">
            <span className="col-span-6">{pr.name}</span>
            <span className="col-span-3 text-muted-foreground">{pr.project_type ?? "Unclassified"}</span>
            <span className="col-span-3 text-muted-foreground">{pr.external_ref ?? ""}</span>
          </Link>
        ))}
        {projects.length === 0 && <Empty text="No projects recorded." />}
      </Section>

      <Section title="Signal timeline">
        <SignalTimeline entityType="PROPERTY" entityId={id} />
      </Section>

      <Section title={`Event exposure (${events.length})`}>
        {events.map((e) => (
          <Row key={e.id} label={e.intel_events?.event_type ?? "EVENT"} value={`${e.intel_events?.official_name ?? ""} — ${e.exposure_basis ?? ""} (${e.confidence})`} />
        ))}
        {events.length === 0 && <Empty text="No event exposure recorded." />}
      </Section>

      <Section title={`C4 opportunities (${opps.length})`}>
        {opps.map((o) => (
          <Link key={o.id} to={`/admin/opportunities/${o.id}`} className="grid grid-cols-12 gap-3 border-b border-border py-4 text-sm hover:bg-secondary/40">
            <span className="col-span-6">{o.title}</span>
            <span className="col-span-3 text-muted-foreground">{o.recommended_service ?? "—"}</span>
            <span className="col-span-3 text-muted-foreground">{o.service_delivery_type ?? "—"}</span>
          </Link>
        ))}
        {opps.length === 0 && <Empty text="None." />}
      </Section>
    </AdminShell>
  );
};

export const ProjectEntityDetail = () => {
  const { id } = useParams();
  const [p, setP] = useState<any>(null);
  const [companies, setCompanies] = useState<any[]>([]);
  const [opps, setOpps] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      const [{ data: proj }, { data: pc }, { data: o }] = await Promise.all([
        supabase.from("intel_projects").select("*, intel_properties(id,source_address,city,state)").eq("id", id).maybeSingle(),
        supabase.from("intel_project_companies").select("*, intel_companies(id,canonical_name,company_type)").eq("project_id", id),
        supabase.from("opportunities").select("id,title,priority,recommended_service,recommended_equipment,service_delivery_type,potential_value_basis").eq("intel_project_id", id),
      ]);
      setP(proj);
      setCompanies(pc ?? []);
      setOpps(o ?? []);
    })();
  }, [id]);

  if (!p) return <AdminShell><p className="text-sm text-muted-foreground">Loading…</p></AdminShell>;

  return (
    <AdminShell>
      <Link to="/admin/entities" className="mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">← Entities</Link>
      <h1 className="mt-4 font-display text-3xl">{p.name}</h1>

      <Section title="Project">
        <Row
          label="Property"
          value={
            p.intel_properties ? (
              <Link to={`/admin/entities/property/${p.intel_properties.id}`} className="underline">
                {p.intel_properties.source_address}
              </Link>
            ) : "Unknown"
          }
        />
        <Row label="Description" value={p.description ?? "—"} />
        <Row label="Project type" value={p.project_type ?? "Unclassified"} />
        <Row label="Status" value={p.status ?? "Not published"} />
        <Row label="Known SF" value={p.known_sf ? Number(p.known_sf).toLocaleString() : "Unknown"} />
        <Row label="Known acres" value={p.known_acres ?? "Unknown"} />
        <Row
          label="Public construction value"
          value={p.known_construction_value ? `${money(Number(p.known_construction_value))} (not C4 revenue)` : "Unknown"}
        />
        <Row label="Filed" value={p.filing_date ?? "—"} />
        <Row label="Applied" value={p.permit_applied_date ?? "—"} />
        <Row label="Issued" value={p.permit_issued_date ?? "—"} />
        <Row label="Source record" value={p.external_ref ?? "—"} />
        <Row label="Service delivery" value={p.service_delivery_type} />
        <Row label="Source confidence" value={p.source_confidence} />
      </Section>

      <Section title={`Participants (${companies.length})`}>
        {companies.map((c) => (
          <div key={c.id} className="border-b border-border py-4 text-sm">
            <Link to={`/admin/entities/company/${c.intel_companies?.id}`} className="underline">
              {c.intel_companies?.canonical_name}
            </Link>
            <p className="mono mt-1 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              {c.role} · {c.confidence} · {c.link_method === "AUTOMATIC" ? "automatic" : "manually confirmed"} ·{" "}
              {c.source ?? "source unknown"}
              {c.source_field ? ` · field ${c.source_field}` : ""}
              {c.source_record ? ` · record ${c.source_record}` : ""}
              {c.review_required ? " · REVIEW REQUIRED" : ""}
            </p>
          </div>
        ))}
        {companies.length === 0 && <Empty text="No organisation named in the retained evidence." />}
      </Section>

      <Section title="Supporting signals">
        <SignalTimeline entityType="PROJECT" entityId={id} />
      </Section>

      <Section title={`C4 opportunities (${opps.length})`}>
        {opps.map((o) => (
          <Link key={o.id} to={`/admin/opportunities/${o.id}`} className="grid grid-cols-12 gap-3 border-b border-border py-4 text-sm hover:bg-secondary/40">
            <span className="col-span-5">{o.recommended_service ?? "—"}</span>
            <span className="col-span-4 text-muted-foreground">{o.recommended_equipment ?? "—"}</span>
            <span className="col-span-3 text-muted-foreground">{o.priority}</span>
          </Link>
        ))}
        {opps.length === 0 && <Empty text="None." />}
      </Section>
    </AdminShell>
  );
};

export const CompanyEntityDetail = () => {
  const { id } = useParams();
  const [c, setC] = useState<any>(null);
  const [metrics, setMetrics] = useState<any>(null);
  const [aliases, setAliases] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  const [opps, setOpps] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      const [{ data: comp }, { data: m }, { data: al }, { data: pc }, { data: ct }, { data: o }] = await Promise.all([
        supabase.from("intel_companies").select("*").eq("id", id).maybeSingle(),
        supabase.from("intel_company_metrics").select("*").eq("company_id", id).maybeSingle(),
        supabase.from("intel_company_aliases").select("*").eq("company_id", id),
        supabase.from("intel_project_companies").select("role,confidence,intel_projects(id,name,project_type,permit_issued_date,known_construction_value)").eq("company_id", id),
        supabase.from("intel_contacts").select("*").eq("company_id", id),
        supabase.from("opportunities").select("id,title,kind,priority,recommended_service").eq("intel_company_id", id),
      ]);
      setC(comp);
      setMetrics(m);
      setAliases(al ?? []);
      setProjects(pc ?? []);
      setContacts(ct ?? []);
      setOpps(o ?? []);
    })();
  }, [id]);

  if (!c) return <AdminShell><p className="text-sm text-muted-foreground">Loading…</p></AdminShell>;

  return (
    <AdminShell>
      <Link to="/admin/entities" className="mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">← Entities</Link>
      <h1 className="mt-4 font-display text-3xl">{c.canonical_name}</h1>

      <Section title="Company">
        <Row label="Normalized" value={c.normalized_name} />
        <Row label="Type" value={c.company_type ?? "Unknown"} />
        <Row label="Website" value={c.website ?? "Unknown"} />
        <Row label="Address" value={[c.business_address, c.city, c.state, c.country].filter(Boolean).join(", ") || "Unknown"} />
        <Row label="Phone" value={c.phone ?? "Not published"} />
        <Row label="Email" value={c.email ?? "Not published"} />
        <Row label="Source confidence" value={c.source_confidence} />
        <Row label="Identity review" value={c.review_required ? "REVIEW REQUIRED" : "Settled"} />
      </Section>

      <Section title="Account metrics (from retained evidence)">
        <Row label="Projects lifetime" value={metrics?.projects_lifetime ?? 0} />
        <Row label="Projects last 30 days" value={metrics?.projects_last_30 ?? 0} />
        <Row label="Projects last 90 days" value={metrics?.projects_last_90 ?? 0} />
        <Row label="Markets" value={(metrics?.states ?? []).join(", ") || "—"} />
        <Row label="Project types" value={(metrics?.project_types ?? []).join(", ") || "—"} />
        <Row label="Likely C4 services" value={(metrics?.likely_services ?? []).join(", ") || "—"} />
        <Row label="Most recent signal" value={metrics?.most_recent_signal_date ?? "—"} />
        <Row label="DIRECT signals" value={metrics?.direct_signals ?? 0} />
        <Row label="STRONG signals" value={metrics?.strong_signals ?? 0} />
        <Row
          label="Public construction value"
          value={
            metrics?.known_construction_value_total
              ? `${money(Number(metrics.known_construction_value_total))} (public construction activity, not C4 revenue)`
              : "Unknown"
          }
        />
      </Section>

      <Section title={`Source names / aliases (${aliases.length})`}>
        {aliases.map((a) => (
          <Row key={a.id} label={a.confidence} value={`${a.alias} — ${a.source ?? "source unknown"}`} />
        ))}
        {aliases.length === 0 && <Empty text="No aliases recorded." />}
      </Section>

      <Section title={`Projects (${projects.length})`}>
        {projects.map((p, i) => (
          <Link key={i} to={`/admin/entities/project/${p.intel_projects?.id}`} className="grid grid-cols-12 gap-3 border-b border-border py-4 text-sm hover:bg-secondary/40">
            <span className="col-span-6">{p.intel_projects?.name}</span>
            <span className="col-span-3 text-muted-foreground">{p.role}</span>
            <span className="col-span-3 text-muted-foreground">{p.intel_projects?.permit_issued_date ?? "—"}</span>
          </Link>
        ))}
        {projects.length === 0 && <Empty text="No linked projects." />}
      </Section>

      <Section title={`Contacts (${contacts.length})`}>
        {contacts.map((ct) => (
          <Row key={ct.id} label={ct.title ?? "Contact"} value={`${ct.full_name ?? "—"} · ${ct.email ?? "no email"} · ${ct.source ?? ""}`} />
        ))}
        {contacts.length === 0 && <Empty text="No contact published by any retained source." />}
      </Section>

      <Section title="Signals naming this company">
        <SignalTimeline entityType="COMPANY" entityId={id} />
      </Section>

      <Section title={`Opportunities (${opps.length})`}>
        {opps.map((o) => (
          <Link key={o.id} to={`/admin/opportunities/${o.id}`} className="grid grid-cols-12 gap-3 border-b border-border py-4 text-sm hover:bg-secondary/40">
            <span className="col-span-6">{o.title}</span>
            <span className="col-span-3 text-muted-foreground">{o.kind}</span>
            <span className="col-span-3 text-muted-foreground">{o.priority}</span>
          </Link>
        ))}
        {opps.length === 0 && <Empty text="None." />}
      </Section>
    </AdminShell>
  );
};

export const EventEntityDetail = () => {
  const { id } = useParams();
  const [e, setE] = useState<any>(null);
  const [props, setProps] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      const [{ data: ev }, { data: ep }] = await Promise.all([
        supabase.from("intel_events").select("*").eq("id", id).maybeSingle(),
        supabase.from("intel_event_properties").select("*, intel_properties(id,source_address,city,state)").eq("event_id", id),
      ]);
      setE(ev);
      setProps(ep ?? []);
    })();
  }, [id]);

  if (!e) return <AdminShell><p className="text-sm text-muted-foreground">Loading…</p></AdminShell>;

  return (
    <AdminShell>
      <Link to="/admin/entities" className="mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">← Entities</Link>
      <h1 className="mt-4 font-display text-3xl">{e.official_name ?? e.event_type}</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        An event affects areas. It never creates opportunities by itself.
      </p>

      <Section title="Event">
        <Row label="Type" value={e.event_type} />
        <Row label="Source" value={[e.source, e.source_event_id].filter(Boolean).join(" · ") || "—"} />
        <Row label="Window" value={[e.starts_at, e.ends_at].filter(Boolean).join(" → ") || "—"} />
        <Row label="Severity / magnitude" value={[e.severity, e.magnitude].filter(Boolean).join(" · ") || "Unknown"} />
        <Row label="Declaration" value={e.declaration_status ?? "—"} />
        <Row label="Affected jurisdictions" value={JSON.stringify(e.affected_jurisdictions ?? [])} />
        <Row label="Geometry" value={e.geometry_note ?? "Not stored"} />
      </Section>

      <Section title={`Affected properties (${props.length})`}>
        {props.map((p) => (
          <Link key={p.id} to={`/admin/entities/property/${p.intel_properties?.id}`} className="grid grid-cols-12 gap-3 border-b border-border py-4 text-sm hover:bg-secondary/40">
            <span className="col-span-7">{p.intel_properties?.source_address}</span>
            <span className="col-span-5 text-muted-foreground">{p.exposure_basis ?? "—"} · {p.confidence}</span>
          </Link>
        ))}
        {props.length === 0 && <Empty text="No property exposure recorded yet." />}
      </Section>

      <Section title="Signals">
        <SignalTimeline entityType="EVENT" entityId={id} />
      </Section>
    </AdminShell>
  );
};

export default EntityBrowser;
