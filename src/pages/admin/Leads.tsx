import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AdminShell from "./AdminShell";
import { supabase } from "@/integrations/supabase/client";
import { money } from "@/lib/estimate";

/** Lead tabs. New leads (e.g. auto-created when outreach is emailed) appear only under All. */
export const PIPELINE = ["IN_CONVERSATION", "PROPOSAL_SENT", "WON", "LOST", "ACTIVE", "COMPLETE"] as const;

interface Row {
  id: string;
  reference: string;
  status: string;
  client_name: string | null;
  company_name: string | null
  address: string | null;
  city: string | null;
  state: string | null;
  project_type: string | null;
  estimate_low: number | null;
  estimate_high: number | null;
  location_review_required: boolean;
  priority: string | null;
  campaign_slug: string | null;
  created_at: string;
}

/** Permit-sourced addresses carry doubled spaces ("36 WEST   66 STREET"); collapse them for display. */
const norm = (s: string | null) => (s ?? "").replace(/\s+/g, " ").trim();
const streetLine = (r: Row) => norm(r.address) || "—";
const cityLine = (r: Row) => [norm(r.city), norm(r.state)].filter(Boolean).join(", ");

export const LeadTable = ({ statuses, title }: { statuses?: string[]; title: string }) => {
  const [rows, setRows] = useState<Row[]>([]);
  const [filter, setFilter] = useState<string>("ALL");

  useEffect(() => {
    (async () => {
      let q = supabase
        .from("leads")
        .select("id,reference,status,client_name,company_name,address,city,state,project_type,estimate_low,estimate_high,location_review_required,priority,campaign_slug,created_at")
        .order("created_at", { ascending: false });
      if (statuses) q = q.in("status", statuses);
      q = q.neq("status", "ARCHIVED");
      const { data } = await q;
      setRows(data ?? []);
    })();
  }, [statuses]);

  const visible = filter === "ALL" ? rows : rows.filter((r) => r.status === filter);

  return (
    <AdminShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-4xl">{title}</h1>
        {!statuses && (
          <div className="flex flex-wrap gap-2">
            {["ALL", ...PIPELINE].map((s) => (
              <button
                key={s}
                onClick={() => setFilter(s)}
                className={`border px-3 py-1.5 mono text-[10px] uppercase tracking-[0.12em] ${
                  filter === s ? "border-foreground" : "border-border text-muted-foreground hover:border-foreground"
                }`}
              >
                {s.replace(/_/g, " ")}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-10 border-t border-border">
        {visible.map((r) => (
          <Link key={r.id} to={`/admin/leads/${r.id}`} className="grid grid-cols-12 gap-3 border-b border-border py-5 text-sm hover:bg-muted/60">
            <span className="col-span-6 sm:col-span-2 mono text-[11px] tracking-[0.12em] text-accent">
              {r.reference}
              <span className="block mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
                {r.status.replace(/_/g, " ")}
                {r.priority && <span className="block text-foreground">{r.priority}</span>}
              </span>
            </span>
            <span className="col-span-6 sm:col-span-3">
              {r.client_name ?? "—"}
              {r.company_name && <span className="block text-xs text-muted-foreground">{r.company_name}</span>}
            </span>
            <span className="col-span-12 sm:col-span-3">
              {streetLine(r)}
              <span className="block text-xs text-muted-foreground">
                {cityLine(r) || "—"}
                {r.location_review_required && <span className="block mono text-[10px] uppercase tracking-[0.1em] text-accent">Location review</span>}
              </span>
            </span>
            <span className="col-span-6 sm:col-span-2 text-muted-foreground">
              {(r.project_type ?? "—").replace(/_/g, " ")}
              {r.campaign_slug && <span className="block mono text-[10px] uppercase tracking-[0.1em]">{r.campaign_slug}</span>}
            </span>
            <span className="col-span-6 sm:col-span-2 text-right sm:text-left">
              {r.estimate_low != null ? `${money(r.estimate_low)}–${money(r.estimate_high)}` : "—"}
            </span>
          </Link>
        ))}
        {visible.length === 0 && <p className="py-8 text-sm text-muted-foreground">Nothing here yet.</p>}
      </div>
    </AdminShell>
  );
};

const Leads = () => <LeadTable title="Leads" />;
export default Leads;
