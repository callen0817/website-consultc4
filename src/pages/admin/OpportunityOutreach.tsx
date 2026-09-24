import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AdminShell from "./AdminShell";
import { supabase } from "@/integrations/supabase/client";
import { promoteToLead } from "@/lib/opportunityStore";
import { toast } from "sonner";
import { sendApprovedOutreach } from "@/lib/sendOutreach";
import { PriorityBadge } from "./Opportunities";

interface Row {
  id: string;
  company: string | null;
  title: string;
  contact_name: string | null;
  contact_title: string | null;
  email: string | null;
  priority: string | null;
  outreach_status: string;
  outreach_subject: string | null;
  outreach_body: string | null;
  outreach_landing_page: string | null;
  outreach_url: string | null;
  existing_client: boolean;
  is_demo: boolean;
  promoted_lead_id: string | null;
}

const QUEUE = ["CONTACT_FOUND", "DRAFT_READY", "APPROVED", "READY_TO_SEND"];

const OpportunityOutreach = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  const load = async () => {
    const { data } = await supabase
      .from("opportunities")
      .select("id,company,title,contact_name,contact_title,email,priority,outreach_status,outreach_subject,outreach_body,outreach_landing_page,outreach_url,existing_client,is_demo,promoted_lead_id")
      .in("outreach_status", QUEUE)
      .order("priority_score", { ascending: false, nullsFirst: false });
    setRows((data as Row[]) ?? []);
  };

  useEffect(() => { load(); }, []);

  const patch = async (id: string, fields: Record<string, unknown>, message: string) => {
    const { error } = await supabase
      .from("opportunities")
      .update({ ...fields, last_activity_at: new Date().toISOString() })
      .eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(message);
    load();
  };

  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.id));

  /** Batch review over the selected drafts. Nothing is ever sent automatically. */
  const batch = async (fields: Record<string, unknown>, message: string) => {
    const ids = [...selected];
    if (!ids.length) return;
    setBusy(true);
    const { error } = await supabase
      .from("opportunities")
      .update({ ...fields, last_activity_at: new Date().toISOString() })
      .in("id", ids);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(`${ids.length} · ${message}`);
    setSelected(new Set());
    load();
  };

  return (
    <AdminShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl">Outreach</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Drafts await individual C4 review. Nothing is sent automatically in this phase.
          </p>
        </div>
        <Link to="/admin/opportunities" className="btn-outline">All opportunities</Link>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <p className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{rows.length} drafts</p>
        <button
          onClick={() => setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.id)))}
          className="mono text-[10px] uppercase tracking-[0.12em] underline"
        >
          {allSelected ? "Clear selection" : `Select all ${rows.length}`}
        </button>
      </div>

      {selected.size > 0 && (
        <div className="sticky top-14 z-30 mt-3 flex flex-wrap items-center gap-3 border border-foreground bg-background p-3 lg:top-[68px]">
          <span className="mono text-[10px] uppercase tracking-[0.12em]">{selected.size} selected</span>
          <button disabled={busy} onClick={async () => { const ids = [...selected]; await batch({ outreach_status: "READY_TO_SEND", outreach_approved_at: new Date().toISOString() }, "Approved"); await sendApprovedOutreach(ids); load(); }} className="btn-solid">
            Approve
          </button>
          <button disabled={busy} onClick={() => batch({ outreach_status: "SENT" }, "Marked sent")} className="btn-outline">
            Mark sent
          </button>
          <button disabled={busy} onClick={() => batch({ outreach_status: "NOT_INTERESTED" }, "Rejected")} className="btn-outline">
            Reject
          </button>
          <button onClick={() => setSelected(new Set())} className="mono text-[10px] uppercase tracking-[0.12em] underline">Clear</button>
        </div>
      )}

      <div className="mt-6 border-t border-border">
        {rows.map((r) => (
          <div key={r.id} className="border-b border-border py-5">
            <div className="grid grid-cols-12 items-start gap-3 text-sm">
              <span className="col-span-3 sm:col-span-1 flex items-center gap-2">
                <input
                  type="checkbox"
                  aria-label={`Select ${r.company ?? r.title}`}
                  checked={selected.has(r.id)}
                  onChange={() =>
                    setSelected((prev) => {
                      const next = new Set(prev);
                      next.has(r.id) ? next.delete(r.id) : next.add(r.id);
                      return next;
                    })
                  }
                  className="h-4 w-4 shrink-0 accent-foreground"
                />
                <PriorityBadge priority={r.priority} />
              </span>
              <span className="col-span-9 sm:col-span-3">
                {r.company ?? r.title}
                <span className="block text-xs text-muted-foreground">{r.title}</span>
                {r.existing_client && (
                  <span className="mono text-[9px] uppercase tracking-[0.12em] text-accent">Existing client — relationship outreach</span>
                )}
                {r.is_demo && <span className="ml-2 mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">Demo</span>}
              </span>
              <span className="col-span-6 sm:col-span-2 text-muted-foreground">
                {r.contact_name ?? "No contact"}
                {r.contact_title && <span className="block text-[11px]">{r.contact_title}</span>}
                {r.email && <span className="block text-[11px]">{r.email}</span>}
              </span>
              <span className="col-span-6 sm:col-span-3 text-muted-foreground">{r.outreach_subject ?? "—"}</span>
              <span className="col-span-6 sm:col-span-1 mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
                {r.outreach_status.replace(/_/g, " ")}
              </span>
              <span className="col-span-6 sm:col-span-2 flex flex-wrap gap-2">
                <button onClick={() => setOpen(open === r.id ? null : r.id)} className="mono text-[10px] uppercase tracking-[0.12em] underline">
                  {open === r.id ? "Hide" : "Review"}
                </button>
                <Link to={`/admin/opportunities/${r.id}`} className="mono text-[10px] uppercase tracking-[0.12em] underline">Edit</Link>
              </span>
            </div>

            {open === r.id && (
              <div className="mt-4 border border-border p-5">
                <p className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Subject</p>
                <p className="mt-1 text-sm">{r.outreach_subject ?? "—"}</p>
                <p className="mt-4 mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Message</p>
                <pre className="mt-1 whitespace-pre-wrap text-sm">{r.outreach_body ?? "—"}</pre>
                <p className="mt-4 mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Landing page and attribution</p>
                <p className="mt-1 break-all text-xs text-muted-foreground">{r.outreach_url ?? r.outreach_landing_page ?? "—"}</p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <button
                    onClick={async () => { await patch(r.id, { outreach_status: "READY_TO_SEND", outreach_approved_at: new Date().toISOString() }, "Approved"); await sendApprovedOutreach([r.id]); load(); }}
                    className="btn-solid"
                  >
                    Approve
                  </button>
                  <button onClick={() => patch(r.id, { outreach_status: "NOT_INTERESTED" }, "Rejected")} className="btn-outline">
                    Reject
                  </button>
                  <button onClick={() => patch(r.id, { outreach_status: "SENT" }, "Marked as sent by C4")} className="btn-outline">
                    Mark sent manually
                  </button>
                  <button
                    disabled={Boolean(r.promoted_lead_id)}
                    onClick={async () => {
                      try {
                        const leadId = await promoteToLead(r.id);
                        toast.success("Promoted to lead");
                        navigate(`/admin/leads/${leadId}`);
                      } catch (e: any) {
                        toast.error(e.message ?? "Could not promote");
                      }
                    }}
                    className="btn-outline"
                  >
                    {r.promoted_lead_id ? "Already a lead" : "Promote to lead"}
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
        {rows.length === 0 && <p className="py-8 text-sm text-muted-foreground">No drafts awaiting review.</p>}
      </div>
    </AdminShell>
  );
};

export default OpportunityOutreach;
