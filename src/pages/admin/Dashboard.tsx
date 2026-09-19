import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AdminShell from "./AdminShell";
import { supabase } from "@/integrations/supabase/client";
import { money } from "@/lib/estimate";

interface Lead {
  id: string;
  reference: string;
  status: string;
  client_name: string | null;
  city: string | null;
  estimate_low: number | null;
  estimate_high: number | null;
  lead_source: string | null;
  call_status: string | null;
  created_at: string;
}

const Metric = ({ label, value }: { label: string; value: string | number }) => (
  <div className="border-t border-border pt-5">
    <p className="font-display text-3xl">{value}</p>
    <p className="label mt-2 normal-case tracking-[0.06em]">{label}</p>
  </div>
);

const Dashboard = () => {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [counts, setCounts] = useState({ issues: 0, opportunities: 0, active: 0, contractValue: 0 });

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("leads")
        .select("id,reference,status,client_name,city,estimate_low,estimate_high,lead_source,call_status,created_at")
        .order("created_at", { ascending: false })
        .limit(200);
      setLeads(data ?? []);

      const [issues, opps, projects] = await Promise.all([
        supabase.from("issues").select("id", { count: "exact", head: true }).eq("status", "OPEN"),
        supabase.from("opportunities").select("id", { count: "exact", head: true }),
        supabase.from("projects").select("contract_value").eq("status", "ACTIVE"),
      ]);
      setCounts({
        issues: issues.count ?? 0,
        opportunities: opps.count ?? 0,
        active: projects.data?.length ?? 0,
        contractValue: (projects.data ?? []).reduce((s, p) => s + Number(p.contract_value ?? 0), 0),
      });
    })();
  }, []);

  const by = (s: string) => leads.filter((l) => l.status === s).length;
  const pipeline = leads
    .filter((l) => !["WON", "LOST", "COMPLETE"].includes(l.status))
    .reduce((s, l) => s + (Number(l.estimate_low ?? 0) + Number(l.estimate_high ?? 0)) / 2, 0);

  const sources = Object.entries(
    leads.reduce<Record<string, number>>((acc, l) => {
      const k = l.lead_source ?? "unknown";
      acc[k] = (acc[k] ?? 0) + 1;
      return acc;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);

  return (
    <AdminShell>
      <h1 className="font-display text-4xl">Overview</h1>

      <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="New leads" value={by("NEW")} />
        <Metric label="Qualified leads" value={by("QUALIFIED")} />
        <Metric label="Quotes awaiting review" value={by("QUOTE_REVIEW")} />
        <Metric label="Calls required" value={by("CALL_REQUIRED")} />
        <Metric label="Active projects" value={counts.active} />
        <Metric label="Issues requiring attention" value={counts.issues} />
        <Metric label="Opportunities" value={counts.opportunities} />
        <Metric label="Estimated pipeline value" value={money(pipeline)} />
        <Metric label="Active contract value" value={money(counts.contractValue)} />
      </div>

      <div className="mt-16 grid gap-12 lg:grid-cols-3">
        <section className="lg:col-span-2">
          <h2 className="label">Latest leads</h2>
          <div className="mt-5 border-t border-border">
            {leads.slice(0, 8).map((l) => (
              <Link key={l.id} to={`/admin/leads/${l.id}`} className="grid grid-cols-12 gap-3 border-b border-border py-4 text-sm hover:bg-muted/60">
                <span className="col-span-4 sm:col-span-3 mono text-[11px] tracking-[0.12em] text-accent">{l.reference}</span>
                <span className="col-span-5 sm:col-span-4">{l.client_name ?? "—"}</span>
                <span className="hidden sm:col-span-2 sm:block text-muted-foreground">{l.city ?? "—"}</span>
                <span className="col-span-3 text-right sm:text-left text-muted-foreground">{l.status}</span>
              </Link>
            ))}
            {leads.length === 0 && <p className="py-6 text-sm text-muted-foreground">No leads yet.</p>}
          </div>
        </section>

        <section>
          <h2 className="label">Lead source</h2>
          <div className="mt-5 border-t border-border">
            {sources.map(([k, v]) => (
              <div key={k} className="flex justify-between border-b border-border py-3 text-sm">
                <span>{k}</span>
                <span className="text-muted-foreground">{v}</span>
              </div>
            ))}
            {sources.length === 0 && <p className="py-6 text-sm text-muted-foreground">No data yet.</p>}
          </div>
        </section>
      </div>
    </AdminShell>
  );
};

export default Dashboard;
