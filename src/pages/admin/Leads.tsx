import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AdminShell from "./AdminShell";
import { supabase } from "@/integrations/supabase/client";
import { money } from "@/lib/estimate";
import { toast } from "@/hooks/use-toast";

/** Lead tabs. New leads (e.g. auto-created when outreach is emailed) appear only under All. */
export const PIPELINE = ["NO_RESPONSE", "IN_CONVERSATION", "PROPOSAL_SENT", "WON", "LOST", "ACTIVE", "COMPLETE"] as const;

interface Row {
  id: string;
  reference: string;
  status: string;
  client_name: string | null;
  company_name: string | null;
  email: string | null;
  phone: string | null;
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
        .select("id,reference,status,client_name,company_name,email,phone,address,city,state,project_type,estimate_low,estimate_high,location_review_required,priority,campaign_slug,created_at")
        .order("created_at", { ascending: false });
      if (statuses) q = q.in("status", statuses);
      q = q.neq("status", "ARCHIVED");
      const { data } = await q;
      setRows(data ?? []);
    })();
  }, [statuses]);

  const visible = filter === "ALL" ? rows : rows.filter((r) => r.status === filter);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const allSel = visible.length > 0 && visible.every((r) => sel.has(r.id));

  const batch = async (status: string) => {
    const ids = [...sel];
    if (!ids.length || !status) return;
    setBusy(true);
    const { error } = await supabase.from("leads").update({ status }).in("id", ids);
    setBusy(false);
    if (error) return toast({ title: "Update failed", description: error.message, variant: "destructive" });
    setRows((rs) => rs.map((r) => (sel.has(r.id) ? { ...r, status } : r)));
    setSel(new Set());
    toast({ title: `${ids.length} lead${ids.length > 1 ? "s" : ""} moved to ${status.replace(/_/g, " ")}` });
  };

  return (
    <AdminShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-4xl">{title}</h1>
        {!statuses && (
          <div className="flex flex-wrap gap-2">
            {["ALL", ...PIPELINE].map((s) => (
              <button
                key={s}
                onClick={() => { setFilter(s); setSel(new Set()); }}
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

      {title==="Active" && <p className="mt-3 text-sm text-muted-foreground">Open a won or active project to assign a scan technician or BIM consultant under Project team.</p>}
      <div className="sticky top-0 z-10 mt-8 flex flex-wrap items-center gap-3 border-y border-border bg-background py-3 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={allSel} onChange={() => setSel(allSel ? new Set() : new Set(visible.map((r) => r.id)))} />
          Select all ({visible.length})
        </label>
        <span className="text-muted-foreground">{sel.size} selected</span>
        <select
          disabled={!sel.size || busy}
          value=""
          onChange={(e) => batch(e.target.value)}
          className="border border-border bg-background px-3 py-1.5 mono text-[10px] uppercase tracking-[0.12em] disabled:opacity-50"
        >
          <option value="">Change status to…</option>
          {PIPELINE.map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}
        </select>
      </div>

      <div className="border-border">
        {visible.map((r) => (
          <div key={r.id} className="flex items-start gap-3 border-b border-border hover:bg-muted/60">
          <input type="checkbox" className="mt-6" checked={sel.has(r.id)} onChange={() => toggle(r.id)} aria-label={`Select ${r.reference}`} />
          <Link to={`/admin/leads/${r.id}`} className="grid flex-1 grid-cols-12 gap-3 py-5 text-sm">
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
              {!r.email && !r.phone && <span className="block mono text-[10px] uppercase tracking-[0.1em] text-accent">No contact info</span>}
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
          </div>
        ))}
        {visible.length === 0 && <p className="py-8 text-sm text-muted-foreground">Nothing here yet.</p>}
      </div>
    </AdminShell>
  );
};

const Leads = () => <LeadTable title="Leads" />;
export default Leads;
