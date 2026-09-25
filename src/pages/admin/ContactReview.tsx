import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AdminShell from "./AdminShell";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const STATES = ["ALL", "VERIFIED", "PUBLIC_UNVERIFIED", "CATCH_ALL_OR_RISKY", "CANDIDATE_ONLY", "NO_CONTACT_FOUND"];
const ACTIONS = [
  ["APPROVED", "Approve contact"], ["REJECTED", "Reject"], ["WRONG_PERSON", "Wrong person"],
  ["WRONG_COMPANY", "Wrong company"], ["COMPANY_CONTACT", "Keep as company contact"], ["RESEARCH_LATER", "Research later"],
] as const;

const Row = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <div className="grid grid-cols-3 gap-2 text-xs"><span className="mono uppercase tracking-[0.1em] text-muted-foreground">{k}</span><span className="col-span-2 break-words">{v ?? "—"}</span></div>
);

const ContactReview = () => {
  const [rows, setRows] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<any>(null);
  const [state, setState] = useState("ALL");
  const [history, setHistory] = useState<Record<string, any>>({});

  const load = async () => {
    let q = supabase.from("contact_candidates").select("*, opportunities(id,title,company,city,source_market,outreach_status,outreach_sent_at,email,contact_approved_at)").order("result_state").limit(200);
    if (state !== "ALL") q = q.eq("result_state", state);
    const { data, error } = await q;
    if (error) toast.error(error.message);
    setRows(data ?? []);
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
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [state]);

  const act = async (c: any, status: string) => {
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("contact_candidates").update({ review_status: status, reviewed_at: new Date().toISOString(), reviewed_by: u.user?.id }).eq("id", c.id);
    if (error) return toast.error(error.message);
    // Approval only associates the contact. It never sends.
    if (status === "APPROVED" && c.email && ["VERIFIED", "PUBLIC_UNVERIFIED"].includes(c.result_state) && c.email_kind !== "GENERAL") {
      const { error: e2 } = await supabase.from("opportunities").update({
        email: c.email, contact_name: c.person_name, contact_title: c.person_title, contact_source: c.source_url,
        contact_confidence: c.result_state, contact_approved_at: new Date().toISOString(), contact_candidate_id: c.id,
      }).eq("id", c.opportunity_id);
      if (e2) return toast.error(e2.message);
      toast.success("Contact approved and attached. Nothing was sent.");
    } else toast.success(status === "APPROVED" ? "Approved as intelligence only — this contact cannot unlock email sending." : "Saved");
    load();
  };

  const send = async (c: any) => {
    const { data, error } = await supabase.functions.invoke("send-outreach", { body: { ids: [c.opportunity_id] } });
    if (error) return toast.error(error.message);
    toast.message(`Sent ${data.sent}, skipped ${data.skipped}${data.results?.[0]?.reason ? ` — ${data.results[0].reason}` : ""}`);
    load();
  };

  const pct = (x?: number) => (x == null ? "—" : `${Math.round(x * 100)}%`);

  return (
    <AdminShell>
      <h1 className="font-display text-4xl">Contact review</h1>
      <p className="mt-2 text-sm text-muted-foreground">Phase 1 free-only pilot. Approving a contact never sends an email.</p>

      {metrics && (
        <div className="mt-6 grid grid-cols-2 gap-3 border border-border p-4 sm:grid-cols-4">
          {[["Verified email yield", pct(metrics.VERIFIED_EMAIL_YIELD)], ["Public email yield", pct(metrics.PUBLIC_EMAIL_YIELD)], ["Contactable yield", pct(metrics.CONTACTABLE_YIELD)], ["Company reuse", pct(metrics.COMPANY_REUSE_RATE)],
            ["Unique companies", metrics.unique_companies], ["Domains confirmed", metrics.official_domains_confirmed], ["Named people", metrics.relevant_named_people], ["Paid spend", "$0"]].map(([k, v]) => (
            <div key={k as string}><p className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{k}</p><p className="font-display text-2xl">{v}</p></div>
          ))}
        </div>
      )}

      <label className="mt-6 flex items-center gap-2">
        <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Result</span>
        <select value={state} onChange={(e) => setState(e.target.value)} className="border border-border bg-background px-2 py-1.5 text-xs">
          {STATES.map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}
        </select>
        <span className="text-xs text-muted-foreground">{rows.length} shown</span>
      </label>

      <div className="mt-4 space-y-4">
        {rows.map((c) => {
          const o = c.opportunities; const h = history[c.company_id];
          const sendable = o?.outreach_status === "READY_TO_SEND" && !o?.outreach_sent_at && o?.contact_approved_at && o?.email;
          return (
            <div key={c.id} className="border border-border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link to={`/admin/opportunities/${c.opportunity_id}`} className="underline text-sm">{o?.title ?? c.opportunity_id}</Link>
                <span className="mono text-[10px] uppercase tracking-[0.12em] text-accent">{c.result_state.replace(/_/g, " ")} · {c.review_status}</span>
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
                <Row k="Overcontact" v={h ? `${h.opps} pilot opportunities with this company · ${h.ready} ready to send · ${h.sent} already emailed` : "—"} />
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
