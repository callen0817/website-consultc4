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
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [onlyV2, setOnlyV2] = useState(false);
  const [v2, setV2] = useState<Record<string, { id: string; subject: string; body: string; generator: string }>>({});
  const [versionBusy, setVersionBusy] = useState(false);
  const navigate = useNavigate();
  const PAGE = 50;
  const [withEmail, setWithEmail] = useState(0);

  /** Server-side paging, search and count — never capped at a fetch limit. */
  const load = async () => {
    let ids: string[] | null = null;
    if (onlyV2) {
       const { data } = await supabase.from("outreach_drafts").select("opportunity_id").in("status", ["OPTIONAL_V2", "OPTIONAL_V3"]).range(0, 1999);
      ids = (data ?? []).map((d) => d.opportunity_id as string);
    }
    let query = supabase
      .from("opportunities")
      .select("id,company,title,contact_name,contact_title,email,priority,outreach_status,outreach_subject,outreach_body,outreach_landing_page,outreach_url,existing_client,is_demo,promoted_lead_id", { count: "exact" })
      .in("outreach_status", QUEUE);
    if (ids) query = query.in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
    const term = q.trim().replace(/[",()]/g, "");
    if (term) query = query.or(["company", "title", "outreach_subject", "address"].map((c) => `${c}.ilike."%${term}%"`).join(","));
    const { data, count } = await query
      .order("priority_score", { ascending: false, nullsFirst: false })
      .order("id")
      .range(page * PAGE, page * PAGE + PAGE - 1);
    const list = (data as Row[]) ?? [];
    setRows(list);
    setTotal(count ?? 0);
    const { count: ec } = await supabase.from("opportunities").select("id", { count: "exact", head: true }).in("outreach_status", QUEUE).not("email", "is", null);
    setWithEmail(ec ?? 0);
    if (list.length) {
      const { data: opt } = await supabase
        .from("outreach_drafts")
         .select("id,opportunity_id,subject,body,generator")
         .in("status", ["OPTIONAL_V3", "OPTIONAL_V2"])
        .in("opportunity_id", list.map((r) => r.id))
        .order("version", { ascending: false });
       const m: Record<string, { id: string; subject: string; body: string; generator: string }> = {};
       for (const d of opt ?? []) if (!m[d.opportunity_id as string]) m[d.opportunity_id as string] = { id: d.id, subject: d.subject, body: d.body, generator: d.generator };
      setV2(m);
    }
  };

  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [page, q, onlyV2]);
  useEffect(() => { setPage(0); }, [q, onlyV2]);

   /** Swap in the selected optional version. The approval/status is left exactly as it is. */
  const useV2 = async (r: Row) => {
    const opt = v2[r.id];
    if (!opt) return;
    if (opt.generator.includes("V3")) {
      setVersionBusy(true);
      const { data, error } = await supabase.functions.invoke("outreach-v3-rollout", { body: { mode: "replace", ids: [r.id] } });
      setVersionBusy(false);
      if (error || data?.errors?.length) return toast.error(error?.message ?? data.errors[0]);
      toast.success("Sales version now in use — approval unchanged and nothing sent");
      load();
      return;
    }
    const { error } = await supabase.from("opportunities").update({ outreach_subject: opt.subject, outreach_body: opt.body }).eq("id", r.id);
    if (error) return toast.error(error.message);
     const { data: draft } = await supabase.from("outreach_drafts").select("generator").eq("id", opt.id).single();
     await supabase.from("outreach_drafts").update({ status: draft?.generator?.includes("V3") ? "ACTIVE_V3" : "ACTIVE_V2", is_current: true }).eq("id", opt.id);
     await supabase.from("outreach_drafts").update({ status: "SUPERSEDED", is_current: false }).eq("opportunity_id", r.id).in("status", ["APPROVED_PRESERVED", "ACTIVE_V2"]);
     toast.success("Selected version now in use — approval unchanged and nothing sent");
    load();
  };
  const keepV1 = async (r: Row) => {
    const opt = v2[r.id];
    if (!opt) return;
     await supabase.from("outreach_drafts").update({ status: "DECLINED" }).eq("id", opt.id);
    toast.success("Keeping the approved version");
    load();
  };

  const patch = async (id: string, fields: Record<string, unknown>, message: string) => {
    const { error } = await supabase
      .from("opportunities")
      .update({ ...fields, ...("outreach_status" in fields ? { status_change_source: "SINGLE_ACTION", status_change_reason: message } : {}), last_activity_at: new Date().toISOString() })
      .eq("id", id);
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

  /** Adopt the plain-language sales version for every eligible unsent draft in one action. */
  const replaceAllV3 = async () => {
    if (!window.confirm("Replace the current draft for every unsent Ready-to-Send opportunity with the sales version? Prior copy is preserved in history. Nothing will be sent and approvals stay unchanged.")) return;
    setVersionBusy(true);
    let done = 0;
    let remaining = 1;
    while (remaining > 0) {
      const { data, error } = await supabase.functions.invoke("outreach-v3-rollout", { body: { mode: "replace", limit: 100 } });
      if (error) { setVersionBusy(false); return toast.error(error.message); }
      done += Number(data.replaced ?? 0);
      remaining = Number(data.replaced ?? 0) > 0 ? 1 : 0;
      if (data.errors?.length) { setVersionBusy(false); toast.error(data.errors[0]); break; }
    }
    setVersionBusy(false);
    toast.success(`${done} drafts replaced with the sales version. Statuses and approvals unchanged; nothing sent.`);
    setSelected(new Set());
    load();
  };

  const replaceSelectedV3 = async () => {
    const ids = [...selected].filter((id) => v2[id]?.generator.includes("V3"));
    if (!ids.length) return toast("No selected opportunities have a V3 option");
    if (!window.confirm(`Replace the current unsent draft for ${ids.length} selected opportunities with V3? Prior copy will be preserved. Nothing will be sent.`)) return;
    setVersionBusy(true);
    const { data, error } = await supabase.functions.invoke("outreach-v3-rollout", { body: { mode: "replace", ids } });
    setVersionBusy(false);
    if (error || data?.errors?.length) return toast.error(error?.message ?? data.errors[0]);
    toast.success(`${data.replaced} drafts replaced with V3. Statuses and approvals unchanged.`);
    setSelected(new Set());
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
         <span className="flex flex-wrap gap-2">
            <button disabled={versionBusy} onClick={generateV3} className="btn-outline">Generate missing V3 options</button>
            <button disabled={versionBusy} onClick={replaceAllV3} className="btn-outline">Use sales version for all</button>
           <Link to="/admin/opportunities" className="btn-outline">All opportunities</Link>
         </span>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search company, address, subject…" aria-label="Search outreach" className="w-full border border-border bg-background px-4 py-2 text-sm sm:w-80" />
        <label className="mono flex items-center gap-2 text-[10px] uppercase tracking-[0.12em]">
          <input type="checkbox" checked={onlyV2} onChange={(e) => setOnlyV2(e.target.checked)} className="accent-foreground" />
           New optional version available
        </label>
        <p className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
          {total.toLocaleString()} drafts · showing {total ? page * PAGE + 1 : 0}–{page * PAGE + rows.length} · {withEmail.toLocaleString()} with an email address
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
          <button disabled={busy} onClick={async () => { const ids = [...selected]; await batch({ outreach_status: "READY_TO_SEND", outreach_approved_at: new Date().toISOString() }, "Approved"); await sendApprovedOutreach(ids); load(); }} className="btn-solid">
            Approve
          </button>
          <button disabled={busy} onClick={() => batch({ outreach_status: "SENT" }, "Marked sent")} className="btn-outline">
            Mark sent
          </button>
          <button disabled={busy} onClick={() => batch({ outreach_status: "NOT_INTERESTED" }, "Rejected")} className="btn-outline">
            Reject
          </button>
           <button disabled={busy || versionBusy} onClick={replaceSelectedV3} className="btn-outline">Replace selected with V3</button>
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
                 {v2[r.id] && <span className="block mono text-[9px] uppercase tracking-[0.12em] text-accent">New sales version available</span>}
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
                {v2[r.id] && (
                  <div className="mt-5 border border-accent p-4">
                     <p className="mono text-[10px] uppercase tracking-[0.12em] text-accent">New sales version available — your approved version above is unchanged</p>
                    <p className="mt-2 text-sm">{v2[r.id].subject}</p>
                    <pre className="mt-1 whitespace-pre-wrap text-sm">{v2[r.id].body}</pre>
                    <div className="mt-3 flex flex-wrap gap-3">
                       <button disabled={versionBusy} onClick={() => useV2(r)} className="btn-solid">Replace with sales version</button>
                      <button onClick={() => keepV1(r)} className="btn-outline">Keep approved version</button>
                    </div>
                  </div>
                )}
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
