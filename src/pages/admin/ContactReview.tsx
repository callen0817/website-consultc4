import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AdminShell from "./AdminShell";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const STATES = ["ALL", "PUBLIC_VERIFIED", "INFERRED_VERIFIED", "VERIFIED", "PUBLIC_UNVERIFIED", "CATCH_ALL_OR_RISKY", "CANDIDATE_ONLY", "NO_CONTACT_FOUND"];
const ACTIONS = [
  ["APPROVED", "Approve contact"], ["REJECTED", "Reject"], ["WRONG_PERSON", "Wrong person"],
  ["WRONG_COMPANY", "Wrong company"], ["COMPANY_CONTACT", "Keep as company contact"], ["RESEARCH_LATER", "Research later"],
] as const;

const Row = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <div className="grid grid-cols-3 gap-2 text-xs"><span className="mono uppercase tracking-[0.1em] text-muted-foreground">{k}</span><span className="col-span-2 break-words">{v ?? "—"}</span></div>
);

const QUEUE_LABELS: [string, string][] = [
  ["APPROVED", "Contact approved"], ["AWAITING_REVIEW", "Found · awaiting review"], ["QUEUED", "Research queued"],
  ["NO_CONTACT_FOUND", "No contact found"], ["REVIEWED", "Reviewed, not approved"], ["NO_PARTICIPANT", "No participant available"],
  ["WAITING_CREDITS", "Waiting for free credits"],
];

const BD_LOCAL = /^(newbusiness|new-business|businessdevelopment|business-development|projects?|sales|estimating|precon|preconstruction|bd|proposals?)$/i;

/** Human-facing contact type, ordered by how much scrutiny each needs. */
function contactType(c: any): { key: string; label: string } {
  const local = (c.email ?? "").split("@")[0] ?? "";
  if (c.email_kind === "PERSON_FINDER" && c.result_state === "INFERRED_VERIFIED") return { key: "HUNTER_VERIFIED", label: "Hunter verified" };
  if (c.result_state === "VERIFIED" || c.result_state === "PUBLIC_VERIFIED") return { key: "PUBLISHED_NAMED", label: "Published named person" };
  if (c.email_kind === "GENERAL" && BD_LOCAL.test(local)) return { key: "BD_INBOX", label: "New-business / projects inbox" };
  if (c.email_kind === "GENERAL") return { key: "GENERAL_INBOX", label: "General company inbox" };
  if (c.email && (c.email_kind === "PERSON" || c.person_name)) return { key: "PUBLISHED_NAMED", label: "Published named person" };
  if (c.result_state === "INFERRED_VERIFIED") return { key: "INFERRED_VERIFIED", label: "Inferred + verified" };
  if (c.result_state === "PUBLIC_UNVERIFIED") return { key: "PUBLISHED_UNVERIFIED", label: "Published, unverified" };
  if (!c.email) return { key: "NO_EMAIL", label: "No email — phone/form only" };
  return { key: c.result_state, label: c.result_state.replace(/_/g, " ") };
}

const ContactReview = () => {
  const [rows, setRows] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<any>(null);
  const [state, setState] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [pendingOnly, setPendingOnly] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [history, setHistory] = useState<Record<string, any>>({});
  const [queue, setQueue] = useState<{ counts: Record<string, number>; attempted: number; ops: any } | null>(null);

  const loadQueue = async () => {
    const counts: Record<string, number> = {};
    await Promise.all(QUEUE_LABELS.map(async ([s]) => {
      const { count } = await supabase.from("contact_queue").select("opportunity_id", { count: "exact", head: true }).eq("state", s);
      counts[s] = count ?? 0;
    }));
    const { count: attempted } = await supabase.from("contact_queue").select("opportunity_id", { count: "exact", head: true }).gt("attempts", 0);
    const { count: rts } = await supabase.from("opportunities").select("id", { count: "exact", head: true }).eq("outreach_status", "READY_TO_SEND").eq("is_demo", false);
    counts.READY_TO_SEND = rts ?? 0;
    const { data: ops } = await supabase.from("contact_pilot_runs").select("usage").eq("label", "OPERATIONAL_QUEUE").maybeSingle();
    setQueue({ counts, attempted: attempted ?? 0, ops: ops?.usage ?? null });
  };

  const load = async () => {
    let q = supabase.from("contact_candidates").select("*, opportunities(id,title,company,city,source_market,outreach_status,outreach_sent_at,email,contact_approved_at)").order("result_state").limit(200);
    if (state !== "ALL") q = q.eq("result_state", state);
    if (pendingOnly) q = q.eq("review_status", "PENDING");
    const { data, error } = await q;
    if (error) toast.error(error.message);
    setRows(data ?? []);
    loadQueue();
    const { data: run } = await supabase.from("contact_pilot_runs").select("metrics").eq("label", "PHASE1_PILOT").maybeSingle();
    setMetrics(run?.metrics ?? null);
    // Overcontact context per company
    const h: Record<string, any> = {};
    for (const c of data ?? []) {
      if (!c.company_id || h[c.company_id]) continue;
      const { data: others } = await supabase.from("contact_candidates").select("opportunity_id, opportunities(outreach_status,outreach_sent_at)").eq("company_id", c.company_id);
      h[c.company_id] = { opps: others?.length ?? 0, sent: (others ?? []).filter((o: any) => o.opportunities?.outreach_sent_at).length, ready: (others ?? []).filter((o: any) => o.opportunities?.outreach_status === "READY_TO_SEND").length };
    }
    setHistory(h);
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [state, pendingOnly]);

  const act = async (c: any, status: string) => {
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("contact_candidates").update({ review_status: status, reviewed_at: new Date().toISOString(), reviewed_by: u.user?.id }).eq("id", c.id);
    if (error) return toast.error(error.message);
    // Approval only associates the contact. It never sends.
    if (status === "APPROVED" && c.email && ["VERIFIED", "PUBLIC_VERIFIED", "INFERRED_VERIFIED", "PUBLIC_UNVERIFIED"].includes(c.result_state)) {
      const { error: e2 } = await supabase.from("opportunities").update({
        email: c.email, contact_name: c.email_kind === "GENERAL" ? null : c.person_name, contact_title: c.email_kind === "GENERAL" ? "Company contact" : c.person_title, contact_source: c.source_url,
        contact_confidence: c.result_state, contact_approved_at: new Date().toISOString(), contact_candidate_id: c.id,
      }).eq("id", c.opportunity_id);
      if (e2) return toast.error(e2.message);
      toast.success(`${c.email_kind === "GENERAL" ? "Company mailbox" : "Contact"} approved and attached. Nothing was sent.`);
    } else toast.success(status === "APPROVED" ? "Approved as intelligence only — this contact cannot unlock email sending." : "Saved");
    load();
  };

  const batchAct = async (status: string) => {
    let targets = rows.filter((c) => selected.has(c.id));
    if (!targets.length) return;
    if (status === "APPROVED") {
      // Batch approval is email-only: phone/form-only candidates are never batch-approved.
      const attachable = targets.filter((c) => c.email && ["VERIFIED", "PUBLIC_VERIFIED", "INFERRED_VERIFIED", "PUBLIC_UNVERIFIED"].includes(c.result_state));
      const held = targets.length - attachable.length;
      if (!attachable.length) return toast.error("None of the selected contacts has a sendable email. Nothing was approved.");
      if (held) toast.message(`${held} selected contact(s) without a sendable email were left unapproved.`);
      targets = attachable;
    }
    const { data: u } = await supabase.auth.getUser();
    const now = new Date().toISOString();
    let attached = 0;
    for (const c of targets) {
      const { error } = await supabase.from("contact_candidates").update({ review_status: status, reviewed_at: now, reviewed_by: u.user?.id }).eq("id", c.id);
      if (error) { toast.error(error.message); continue; }
      // Approval only associates the contact. It never sends.
      if (status === "APPROVED" && c.email && ["VERIFIED", "PUBLIC_VERIFIED", "INFERRED_VERIFIED", "PUBLIC_UNVERIFIED"].includes(c.result_state)) {
        const { error: e2 } = await supabase.from("opportunities").update({
          email: c.email, contact_name: c.email_kind === "GENERAL" ? null : c.person_name, contact_title: c.email_kind === "GENERAL" ? "Company contact" : c.person_title, contact_source: c.source_url,
          contact_confidence: c.result_state, contact_approved_at: now, contact_candidate_id: c.id,
        }).eq("id", c.opportunity_id);
        if (e2) { toast.error(e2.message); continue; }
        attached++;
      }
    }
    toast.success(`${targets.length} contact(s) ${status === "APPROVED" ? `approved, ${attached} attached to their opportunity` : "updated"}. Nothing was sent.`);
    setSelected(new Set());
    load();
  };

  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const send = async (c: any) => {
    const { data, error } = await supabase.functions.invoke("send-outreach", { body: { ids: [c.opportunity_id] } });
    if (error) return toast.error(error.message);
    toast.message(`Sent ${data.sent}, skipped ${data.skipped}${data.results?.[0]?.reason ? ` — ${data.results[0].reason}` : ""}`);
    load();
  };

  const pct = (x?: number) => (x == null ? "—" : `${Math.round(x * 100)}%`);

  const typed = rows.map((c) => ({ ...c, _type: contactType(c) }));
  const typeCounts = typed.reduce<Record<string, number>>((m, c) => { m[c._type.key] = (m[c._type.key] ?? 0) + 1; return m; }, {});
  const visible = typeFilter === "ALL" ? typed : typed.filter((c) => c._type.key === typeFilter);
  const allVisibleSelected = visible.length > 0 && visible.every((c) => selected.has(c.id));

  return (
    <AdminShell>
      <h1 className="font-display text-4xl">Contact review</h1>
      <p className="mt-2 text-sm text-muted-foreground">Free-only maximum coverage queue. Approving a contact never sends an email.</p>

      {queue && (
        <div className="mt-6 border border-border p-4">
          <p className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Daily contact research · free credits only · never sends</p>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[["Ready to send", queue.counts.READY_TO_SEND], ...QUEUE_LABELS.map(([s, l]) => [l, queue.counts[s] ?? 0]), ["Research attempted", queue.attempted]].map(([k, v]) => (
              <div key={k as string}><p className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{k}</p><p className="font-display text-2xl">{v}</p></div>
            ))}
          </div>
          {queue.ops?.providers && (
            <p className="mt-3 text-xs text-muted-foreground">
              Hunter: {queue.ops.providers.hunter.find_remaining} free credits left{queue.ops.providers.hunter.paused ? " (paused)" : ""}
              {queue.ops.providers.hunter.reset_date ? ` · resets ${queue.ops.providers.hunter.reset_date}` : ""} · ZeroBounce: {queue.ops.providers.zerobounce.remaining} free credits left
              {queue.ops.providers.zerobounce.paused ? " (paused)" : ""} · last run {queue.ops.last_run_at?.slice(0, 16).replace("T", " ")} UTC · paid spend $0
            </p>
          )}
        </div>
      )}
      {metrics && <p className="mt-2 text-xs text-muted-foreground">Pilot (50 records): {pct(metrics.VERIFIED_EMAIL_YIELD)} verified email yield, {pct(metrics.CONTACTABLE_YIELD)} contactable.</p>}

      <label className="mt-6 flex flex-wrap items-center gap-2">
        <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Result</span>
        <select value={state} onChange={(e) => setState(e.target.value)} className="border border-border bg-background px-2 py-1.5 text-xs">
          {STATES.map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}
        </select>
        <span className="ml-3 flex items-center gap-1 text-xs"><input type="checkbox" checked={pendingOnly} onChange={(e) => setPendingOnly(e.target.checked)} className="accent-foreground" /> Awaiting review only</span>
        <span className="text-xs text-muted-foreground">{visible.length} shown</span>
      </label>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Contact type</span>
        {["ALL", ...Object.keys(typeCounts)].map((k) => (
          <button key={k} onClick={() => setTypeFilter(k)} className={typeFilter === k ? "btn-solid" : "btn-outline"}>
            {k === "ALL" ? `All (${typed.length})` : `${typed.find((c) => c._type.key === k)?._type.label ?? k} (${typeCounts[k]})`}
          </button>
        ))}
      </div>

      {selected.size > 0 && (
        <div className="sticky top-2 z-10 mt-3 flex flex-wrap items-center gap-2 border border-border bg-background p-3">
          <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{selected.size} selected</span>
          <button onClick={() => batchAct("APPROVED")} className="btn-solid">Approve selected</button>
          <button onClick={() => batchAct("REJECTED")} className="btn-outline">Reject selected</button>
          <button onClick={() => batchAct("RESEARCH_LATER")} className="btn-outline">Research later</button>
          <button onClick={() => setSelected(new Set())} className="btn-outline">Clear</button>
        </div>
      )}
      <label className="mt-3 flex items-center gap-2 text-xs">
        <input type="checkbox" checked={allVisibleSelected} onChange={() => setSelected(allVisibleSelected ? new Set() : new Set(visible.map((c) => c.id)))} className="accent-foreground" /> Select all shown
      </label>

      <div className="mt-4 space-y-4">
        {visible.map((c) => {
          const o = c.opportunities; const h = history[c.company_id];
          const sendable = o?.outreach_status === "READY_TO_SEND" && !o?.outreach_sent_at && o?.contact_approved_at && o?.email;
          return (
            <div key={c.id} className="border border-border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={selected.has(c.id)} onChange={() => toggle(c.id)} className="accent-foreground" />
                  <Link to={`/admin/opportunities/${c.opportunity_id}`} className="underline text-sm">{o?.title ?? c.opportunity_id}</Link>
                </label>
                <span className="mono text-[10px] uppercase tracking-[0.12em] text-accent">{c._type.label} · {c.result_state.replace(/_/g, " ")} · {c.review_status}</span>
              </div>
              <div className="mt-3 grid gap-1 md:grid-cols-2 md:gap-x-8">
                <Row k="Market" v={o?.source_market} />
                <Row k="Company" v={c.company_name} />
                <Row k="Relationship" v={c.project_relationship} />
                <Row k="Target role" v={c.target_role} />
                <Row k="Person" v={c.person_name} />
                <Row k="Title" v={c.person_title} />
                <Row k="Email" v={c.email ? `${c.email}${c.email_kind === "GENERAL" ? " (general inbox)" : ""}` : null} />
                <Row k="Phone" v={c.phone} />
                <Row k="Contact form" v={c.contact_form_url && <a className="underline" href={c.contact_form_url} target="_blank" rel="noreferrer">{c.contact_form_url}</a>} />
                <Row k="Contactability" v={c.contactability?.join(", ").replace(/_/g, " ")} />
                <Row k="Why this person" v={c.why_this_person} />
                <Row k="Selection" v={c.selection_reason} />
                <Row k="Source" v={c.source} />
                <Row k="Source URL" v={c.source_url && <a className="underline" href={c.source_url} target="_blank" rel="noreferrer">{c.source_url}</a>} />
                <Row k="Observed" v={c.observed_at?.slice(0, 10)} />
                <Row k="Verification" v={c.verification_provider ? `${c.verification_provider}: ${c.verification_result} (${c.verification_at?.slice(0, 10)})` : "Not verified"} />
                <Row k="Company reuse" v={c.company_reused ? "Existing company intelligence reused" : "Researched fresh"} />
                 <Row k="Recipient reuse" v={c.email ? `${rows.filter((x) => x.email === c.email).length} visible approved opportunities propose this recipient` : "—"} />
                 <Row k="Overcontact" v={h ? `${h.opps} opportunities with this company · ${h.ready} ready to send · ${h.sent} already emailed` : "—"} />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {ACTIONS.map(([s, l]) => <button key={s} onClick={() => act(c, s)} className={s === "APPROVED" ? "btn-solid" : "btn-outline"}>{l}</button>)}
                {sendable && <button onClick={() => send(c)} className="btn-outline">Send approved email</button>}
              </div>
            </div>
          );
        })}
      </div>
    </AdminShell>
  );
};

export default ContactReview;
