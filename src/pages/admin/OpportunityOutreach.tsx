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
  contact_approved_at: string | null;
  outreach_approved_at: string | null;
  outreach_send_error: string | null;
  outreach_subject: string | null;
  outreach_body: string | null;
  outreach_landing_page: string | null;
  outreach_url: string | null;
  existing_client: boolean;
  is_demo: boolean;
  promoted_lead_id: string | null;
}

const canSend = (r: Row) => Boolean(r.contact_approved_at && r.email && r.outreach_subject?.trim() && r.outreach_body?.trim());

// The scheduler skips every non-null error. Show the last hold without exposing
// raw provider responses or implying that today's draft is still empty.
function holdReason(error: string) {
  switch (error) {
    case "Recipient opted out":
    case "Auto-send skipped: recipient opted out or previously contacted":
      return "This address is excluded from future outreach.";
    case "Auto-send skipped: recipient already emailed by C4 outreach":
      return "C4 already emailed this recipient.";
    case "Auto-send skipped: recipient already included in this send":
      return "Another project used this recipient in the same batch.";
    case "Auto-send skipped: empty draft":
      return "The subject or message was empty at the last attempt. Review the current draft.";
    default:
      return "A previous delivery attempt failed or was skipped. Review the contact and draft.";
  }
}

const OpportunityOutreach = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [versionBusy, setVersionBusy] = useState(false);
  const navigate = useNavigate();
  const PAGE = 50;

  /** Server-side paging, search and count — never capped at a fetch limit. Opportunities with a contact come first. */
  const load = async () => {
    let query = supabase
      .from("opportunities")
      .select("id,company,title,contact_name,contact_title,email,priority,outreach_status,contact_approved_at,outreach_approved_at,outreach_send_error,outreach_subject,outreach_body,outreach_landing_page,outreach_url,existing_client,is_demo,promoted_lead_id", { count: "exact" })
      .eq("outreach_status", "READY_TO_SEND").eq("is_demo", false).is("archived_at", null)
      .is("outreach_sent_at", null).is("promoted_lead_id", null).not("email", "is", null);
    const term = q.trim().replace(/[",()]/g, "");
    if (term) query = query.or(["company", "title", "outreach_subject", "address", "email", "contact_name"].map((c) => `${c}.ilike."%${term}%"`).join(","));
    const { data, count, error } = await query
      .order("email", { ascending: false, nullsFirst: false })
      .order("contact_name", { ascending: false, nullsFirst: false })
      .order("priority_score", { ascending: false, nullsFirst: false })
      .order("id")
      .range(page * PAGE, page * PAGE + PAGE - 1);
    if (error) toast.error(error.message);
    if (page && count != null && count <= page * PAGE) setPage(Math.max(0, Math.ceil(count / PAGE) - 1));
    const list = (data as Row[]) ?? [];
    setRows(list);
    setTotal(count ?? 0);
  };

  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [page, q]);
  useEffect(() => { setPage(0); }, [q]);
  useEffect(() => { setSelected(new Set()); }, [page, q]);

  const send = async (targets: Row[]) => {
    if (!targets.length || targets.some((r) => !canSend(r))) {
      return toast.error("Confirm each email and complete each draft first.");
    }
    if (!window.confirm(`Send outreach now for ${targets.length} selected project(s)?`)) return;
    setBusy(true);
    try {
      await sendApprovedOutreach(targets.map((r) => r.id));
      setSelected(new Set());
      await load();
    } finally { setBusy(false); }
  };

  const patch = async (id: string, fields: Record<string, unknown>, message: string) => {
    const { error } = await supabase
      .from("opportunities")
      .update({ ...fields, ...("outreach_status" in fields ? { status_change_source: "SINGLE_ACTION", status_change_reason: message } : {}), last_activity_at: new Date().toISOString() })
      .eq("id", id).eq("outreach_status", "READY_TO_SEND").is("outreach_sent_at", null);
    if (error) return toast.error(error.message);
    toast.success(message);
    load();
  };

  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.id));

  const generateV3 = async () => {
    setVersionBusy(true);
    let made = 0;
    let remaining = 1;
    while (remaining > 0) {
      const { data, error } = await supabase.functions.invoke("outreach-v3-rollout", { body: { mode: "generate", limit: 150 } });
      if (error) { setVersionBusy(false); return toast.error(error.message); }
      made += Number(data.generated ?? 0);
      remaining = Number(data.remaining ?? 0);
      if (!data.generated || data.errors?.length) break;
    }
    setVersionBusy(false);
    toast.success(`Generated ${made} optional sales drafts. Existing approved drafts unchanged.`);
    load();
  };

  /** Batch review over the selected drafts. Nothing is ever sent automatically. */
  const batch = async (fields: Record<string, unknown>, message: string) => {
    const ids = [...selected];
    if (!ids.length) return;
    setBusy(true);
    const { error } = await supabase
      .from("opportunities")
      .update({ ...fields, ...("outreach_status" in fields ? { status_change_source: "BATCH_ACTION", status_change_reason: message, status_change_batch_id: crypto.randomUUID() } : {}), last_activity_at: new Date().toISOString() })
      .in("id", ids).eq("outreach_status", "READY_TO_SEND").is("outreach_sent_at", null);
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
            Ready to Send · Scheduled delivery requires staff approval and a confirmed contact.
          </p>
        </div>
        <span className="flex flex-wrap gap-2">
          <button disabled={versionBusy} onClick={generateV3} className="btn-outline">Generate missing drafts</button>
          <Link to="/admin/opportunities?review=APPROVED" className="btn-outline">Needs contact</Link>
          <Link to="/admin/opportunities" className="btn-outline">All opportunities</Link>
        </span>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search company, address, subject…" aria-label="Search outreach" className="w-full border border-border bg-background px-4 py-2 text-sm sm:w-80" />
        <p className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
          {total.toLocaleString()} projects · showing {total ? page * PAGE + 1 : 0}–{page * PAGE + rows.length}
        </p>
        <span className="flex gap-3">
          <button disabled={page === 0} onClick={() => setPage(page - 1)} className="mono text-[10px] uppercase tracking-[0.12em] underline disabled:opacity-40">Prev</button>
          <button disabled={(page + 1) * PAGE >= total} onClick={() => setPage(page + 1)} className="mono text-[10px] uppercase tracking-[0.12em] underline disabled:opacity-40">Next</button>
        </span>
        <button
          onClick={() => setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.id)))}
          className="mono text-[10px] uppercase tracking-[0.12em] underline"
        >
          {allSelected ? "Clear selection" : `Select page (${rows.length})`}
        </button>
      </div>

      {selected.size > 0 && (
        <div className="sticky top-14 z-30 mt-3 flex flex-wrap items-center gap-3 border border-foreground bg-background p-3 lg:top-[68px]">
          <span className="mono text-[10px] uppercase tracking-[0.12em]">{selected.size} selected</span>
          <button disabled={busy} onClick={() => send(rows.filter((r) => selected.has(r.id)))} className="btn-solid">
            Send selected now
          </button>
          <button disabled={busy} onClick={() => batch({ outreach_status: "NOT_INTERESTED" }, "Not approved")} className="btn-outline">
            Not approved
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
                {r.outreach_send_error !== null ? "Auto-send on hold" :
                  !r.contact_approved_at ? "Confirm email in Edit" : !canSend(r) ? "Needs draft" :
                  r.outreach_approved_at ? "Auto-send eligible" : "Manual send"}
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
                {r.outreach_send_error !== null && (
                  <p className="mb-4 text-sm"><strong>Auto-send on hold.</strong> {holdReason(r.outreach_send_error)}</p>
                )}
                <p className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Subject</p>
                <p className="mt-1 text-sm">{r.outreach_subject ?? "—"}</p>
                <p className="mt-4 mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Message</p>
                <pre className="mt-1 whitespace-pre-wrap text-sm">{r.outreach_body ?? "—"}</pre>
                <p className="mt-4 mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Landing page and attribution</p>
                <p className="mt-1 break-all text-xs text-muted-foreground">{r.outreach_url ?? r.outreach_landing_page ?? "—"}</p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <button disabled={busy || !canSend(r)} onClick={() => send([r])} className="btn-solid">
                    Send now
                  </button>
                  <button onClick={() => patch(r.id, { outreach_status: "NOT_INTERESTED" }, "Not approved")} className="btn-outline">
                    Not approved
                  </button>
                  <button onClick={() => {
                    if (window.confirm("Record an email already sent outside C4? This creates a lead and tracks replies."))
                      patch(r.id, { outreach_status: "SENT", outreach_sent_at: new Date().toISOString() }, "Marked as sent by C4");
                  }} className="btn-outline">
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
        {rows.length === 0 && <p className="py-8 text-sm text-muted-foreground">No projects ready to send.</p>}
      </div>
    </AdminShell>
  );
};

export default OpportunityOutreach;
