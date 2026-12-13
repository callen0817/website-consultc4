import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import StatusHistory from "@/components/admin/StatusHistory";
import AdminShell from "./AdminShell";
import { supabase } from "@/integrations/supabase/client";
import { money } from "@/lib/estimate";
import { canReview, reviewLabel } from "@/lib/opportunityReview";
import { NOT_ENOUGH_INFORMATION } from "@/lib/opportunity";
import { promoteToLead } from "@/lib/opportunityStore";
import ActionPackagePanel from "@/components/admin/ActionPackagePanel";
import { toast } from "sonner";

interface Participant {
  id: string;
  role: string;
  name: string;
  source_field: string | null;
  confidence: string | null;
}

interface Signal {
  id: string;
  source: string;
  source_url: string | null;
  source_record_id: string | null;
  trigger: string | null;
  trigger_date: string | null;
  detected_at: string;
  summary: string | null;
  is_demo: boolean;
}

const Row = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="grid grid-cols-3 gap-4 border-b border-border py-3 text-sm">
    <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{label}</span>
    <span className="col-span-2">{value ?? "—"}</span>
  </div>
);

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="mt-12">
    <h2 className="mono text-[11px] uppercase tracking-[0.18em] text-accent">{title}</h2>
    <div className="mt-4 border-t border-border">{children}</div>
  </section>
);

const OpportunityDetail = () => {
  const { id } = useParams();
  const backTo = useLocation().state?.backTo;
  const navigate = useNavigate();
  const [o, setO] = useState<any>(null);
  const [signals, setSignals] = useState<Signal[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("opportunities").select("*").eq("id", id).single();
      setO(data);
      setSubject(data?.outreach_subject ?? "");
      setBody(data?.outreach_body ?? "");
      const { data: sig } = await supabase
        .from("opportunity_signals")
        .select("id,source,source_url,source_record_id,trigger,trigger_date,detected_at,summary,is_demo")
        .eq("opportunity_id", id)
        .order("detected_at", { ascending: false });
      setSignals((sig as Signal[]) ?? []);
      const { data: parts } = await supabase
        .from("opportunity_participants")
        .select("id,role,name,source_field,confidence")
        .eq("opportunity_id", id)
        .order("role");
      setParticipants((parts as Participant[]) ?? []);
    })();
  }, [id]);

  const [histKey, setHistKey] = useState(0);
  const patch = async (fields: Record<string, unknown>, message: string) => {
    setSaving(true);
    const { data, error } = await supabase
      .from("opportunities")
      .update({
        ...fields,
        ...("outreach_status" in fields ? { status_change_source: "SINGLE_ACTION", status_change_reason: message } : {}),
        last_activity_at: new Date().toISOString(),
      })
      .eq("id", id).eq("outreach_status", o.outreach_status).eq("updated_at", o.updated_at)
      .select("*").maybeSingle();
    setSaving(false);
    setHistKey((k) => k + 1);
    if (error) return toast.error(error.message);
    if (!data) return toast.error("This opportunity changed. Refresh before editing.");
    setO(data);
    toast.success(data.outreach_status === o.outreach_status ? message : `${message} · ${reviewLabel(data.outreach_status)}`);
  };

  if (!o) {
    return (
      <AdminShell>
        <p className="text-sm text-muted-foreground">Loading opportunity…</p>
      </AdminShell>
    );
  }

  return (
    <AdminShell>
      <Link to={backTo ? `/admin/opportunities?${backTo}` : "/admin/opportunities"} className="mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground hover:text-foreground">
        ← Opportunities
      </Link>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl">{o.company ?? o.title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{o.title}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <span className={`mono text-[10px] uppercase tracking-[0.12em] ${o.priority === "HIGH" ? "text-accent" : "text-muted-foreground"}`}>
            {o.priority} priority · score {Math.round(o.priority_score ?? 0)}
          </span>
          <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{o.kind}</span>
          {o.existing_client && <span className="mono text-[10px] uppercase tracking-[0.12em] text-accent">Existing client</span>}
          {o.is_demo && <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Demo record</span>}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3 border-y border-border py-4">
        <span className="mr-auto text-sm">Decision · {reviewLabel(o.outreach_status)}</span>
        {canReview(o) && <>
          <button className="btn-solid" disabled={saving || Boolean(o.outreach_approved_at)}
            onClick={() => patch({ outreach_status: "APPROVED", outreach_approved_at: new Date().toISOString() }, "Approved by staff")}>
            {["APPROVED", "READY_TO_SEND"].includes(o.outreach_status) && !o.outreach_approved_at ? "Allow scheduled outreach" : "Approve"}
          </button>
          <button className="btn-outline" disabled={saving || o.outreach_status === "NOT_INTERESTED"}
            onClick={() => patch({ outreach_status: "NOT_INTERESTED", outreach_approved_at: null }, "Not approved")}>
            Not approved
          </button>
          <button className="text-xs underline" disabled={saving || o.outreach_status === "NOT_RESEARCHED"}
            onClick={() => patch({ outreach_status: "NOT_RESEARCHED", outreach_approved_at: null }, "Decision cleared")}>
            Clear decision
          </button>
        </>}
      </div>
      {canReview(o) && <p className="mt-2 text-sm text-muted-foreground">
        Staff approval allows scheduled outreach once an email is confirmed and the draft passes checks.
        Automatic project decisions alone never authorize delivery.
      </p>}

      <Section title="Status history">
        <StatusHistory id={id!} refreshKey={histKey} />
      </Section>

      <Section title="Why this exists">
        <Row label="Source" value={o.source} />
        <Row label="Trigger" value={o.trigger} />
        <Row label="Trigger date" value={o.trigger_date} />
        <Row
          label="Evidence"
          value={
            o.source_url ? (
              <a href={o.source_url} target="_blank" rel="noreferrer" className="text-accent underline">
                {o.source_url}
              </a>
            ) : (
              "No source link supplied"
            )
          }
        />
        <Row label="Signals" value={`${o.signal_count} recorded`} />
        <div className="py-3">
          {signals.map((s) => (
            <div key={s.id} className="border-b border-border/60 py-3 text-sm">
              <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                {new Date(s.detected_at).toLocaleDateString()} · {s.source}
                {s.source_record_id ? ` · ${s.source_record_id}` : ""}
                {s.is_demo ? " · DEMO" : ""}
              </span>
              <p className="mt-1">{s.trigger ?? s.summary ?? "—"}</p>
              {s.source_url && (
                <a href={s.source_url} target="_blank" rel="noreferrer" className="mono text-[10px] text-accent underline">
                  {s.source_url}
                </a>
              )}
            </div>
          ))}
        </div>
      </Section>

      <Section title="Linked entities">
        <Row
          label="Property"
          value={o.intel_property_id ? <Link to={`/admin/entities/property/${o.intel_property_id}`} className="underline">Open property</Link> : "Not linked"}
        />
        <Row
          label="Project"
          value={o.intel_project_id ? <Link to={`/admin/entities/project/${o.intel_project_id}`} className="underline">Open project</Link> : "Not linked"}
        />
        <Row
          label="Company"
          value={o.intel_company_id ? <Link to={`/admin/entities/company/${o.intel_company_id}`} className="underline">Open company</Link> : "No organisation named in evidence"}
        />
        <Row label="Service delivery" value={o.service_delivery_type ?? "Not classified"} />
      </Section>

      {o.permit_number && (
        <Section title="Source record (verifiable)">
          <Row label="Agency" value={o.source_agency} />
          <Row label="Dataset" value={o.source_dataset} />
          <Row label="Record" value={o.permit_number ?? o.source_record_id} />
          <Row label="Market" value={o.source_market} />
          <Row
            label="Retrieved"
            value={o.source_retrieved_at ? new Date(o.source_retrieved_at).toLocaleString() : "—"}
          />
          <Row
            label="Official source"
            value={
              o.source_url ? (
                <a href={o.source_url} target="_blank" rel="noreferrer" className="break-all text-accent underline">
                  {o.source_url}
                </a>
              ) : (
                "The agency publishes no per-record URL"
              )
            }
          />
        </Section>
      )}

      {o.permit_relevance && (
        <Section title="Permit facts">
          <Row label="Permit type" value={o.permit_type} />
          <Row label="Permit status" value={o.permit_status ?? "Not published"} />
          <Row label="Work category" value={o.permit_category?.replace(/-/g, " ") ?? "Unclassified"} />
          <Row label="Likely C4 relevance" value={o.permit_relevance} />
          <Row
            label="Permit construction value"
            value={
              o.permit_valuation != null ? (
                <>
                  {money(o.permit_valuation)}
                  <span className="block mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                    Public permit value — not C4 revenue
                  </span>
                </>
              ) : (
                "Not published"
              )
            }
          />
          <Row label="Applied" value={o.permit_applied_date ?? "—"} />
          <Row label="Filed" value={o.permit_filed_date ?? "—"} />
          <Row label="Issued" value={o.permit_issued_date ?? "—"} />
          <Row label="Last source update" value={o.permit_last_update ?? "—"} />
        </Section>
      )}

      {participants.length > 0 && (
        <Section title="Project participants named in the record">
          {participants.map((p) => (
            <Row
              key={p.id}
              label={p.role}
              value={
                <>
                  {p.name}
                  <span className="block mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                    field {p.source_field ?? "—"} · match confidence {p.confidence ?? "—"}
                  </span>
                </>
              }
            />
          ))}
        </Section>
      )}

      <Section title="Project / property">
        <Row label="Company" value={o.company} />
        <Row label="Organization" value={o.organization_type} />
        <Row label="Website" value={o.website} />
        <Row label="Property" value={o.property_name} />
        <Row label="Address" value={[o.address, o.city, o.state, o.country].filter(Boolean).join(", ") || "—"} />
        <Row label="Project type" value={o.detected_project_type} />
        <Row
          label="Known size"
          value={
            o.square_feet
              ? `${Number(o.square_feet).toLocaleString()} sq ft`
              : o.acres
                ? `${Number(o.acres).toLocaleString()} acres`
                : "Not supplied"
          }
        />
      </Section>

      <Section title="C4 fit">
        <Row label="Suggested service" value={(o.recommended_services ?? []).join(", ") || o.recommended_service} />
        <Row label="Suggested equipment" value={o.recommended_equipment ?? "Determined on review"} />
        <Row
          label="Potential value"
          value={
            o.potential_value_low != null ? (
              `${money(o.potential_value_low)} – ${money(o.potential_value_high)}`
            ) : (
              <span className="mono text-[11px] uppercase tracking-[0.12em]">{NOT_ENOUGH_INFORMATION}</span>
            )
          }
        />
        <Row label="Pricing basis" value={o.potential_value_basis} />
        <Row
          label="Coverage"
          value={o.coverage_status === "COVERED" ? `Established coverage — ${o.coverage_market}` : "Location review required"}
        />
        <Row label="Confidence" value={o.confidence} />
        <div className="py-4">
          <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Priority reasons</span>
          <ul className="mt-2 space-y-1 text-sm">
            {(o.priority_reasons ?? []).map((r: string) => (
              <li key={r} className="text-muted-foreground">{r}</li>
            ))}
          </ul>
        </div>
      </Section>

      <Section title="Contact">
        <form
          className="grid gap-3 border-t border-border py-4"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const v = (k: string) => String(f.get(k) ?? "").trim() || null;
            const email = v("email")?.toLowerCase() || null;
            const changed = email !== o.email;
            patch({
              contact_name: v("contact_name"), contact_title: v("contact_title"), company: v("company"),
              email, phone: v("phone"),
              contact_approved_at: email ? (changed ? null : o.contact_approved_at) ?? new Date().toISOString() : null,
              ...(changed ? { contact_source: "Staff research", contact_confidence: "MANUAL", contact_candidate_id: null } : {}),
            }, "Contact saved");
          }}
        >
          {([["contact_name", "Name", o.contact_name], ["contact_title", "Role / title", o.contact_title], ["company", "Company", o.company], ["email", "Email", o.email], ["phone", "Phone", o.phone]] as const).map(([k, l, val]) => (
            <label key={k} className="grid gap-1 text-sm sm:grid-cols-3 sm:items-center">
              <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{l}</span>
              <input name={k} type={k === "email" ? "email" : "text"} defaultValue={val ?? ""} className="sm:col-span-2 border border-border bg-background px-3 py-2" />
            </label>
          ))}
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={saving || !canReview(o)} className="justify-self-start border border-foreground px-4 py-2 mono text-[10px] uppercase tracking-[0.12em] hover:bg-foreground hover:text-background">Save contact</button>
            <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              Saving confirms this business email for outreach. Removing it returns an approved project to contact research.
            </span>
          </div>
        </form>
        <Row label="Source / confidence" value={[o.contact_source, o.contact_confidence].filter(Boolean).join(" · ") || "—"} />
      </Section>

      <Section title="Outreach">
        <Row label="Status" value={reviewLabel(o.outreach_status)} />
        <Row label="Landing page" value={o.outreach_landing_page} />
        <Row
          label="Attributed link"
          value={o.outreach_url ? <span className="break-all text-xs">{o.outreach_url}</span> : "—"}
        />
        <div className="space-y-3 py-4">
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            aria-label="Outreach subject"
            className="w-full border border-border bg-background px-4 py-3 text-sm outline-none focus:border-foreground"
          />
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={14}
            aria-label="Outreach message"
            className="w-full border border-border bg-background px-4 py-3 text-sm outline-none focus:border-foreground"
          />
          <div className="flex flex-wrap gap-3">
            <button
              disabled={saving || !canReview(o)}
              onClick={() => patch({ outreach_subject: subject, outreach_body: body }, "Draft saved")}
              className="btn-outline"
            >
              Save edit
            </button>
            {o.outreach_status === "READY_TO_SEND" && (
              <Link to="/admin/outreach" className="btn-outline">Review outreach</Link>
            )}
            <button
              disabled={saving || Boolean(o.promoted_lead_id)}
              onClick={async () => {
                try {
                  const leadId = await promoteToLead(o.id);
                  toast.success("Promoted to lead");
                  navigate(`/admin/leads/${leadId}`);
                } catch (e: any) {
                  toast.error(e.message ?? "Could not promote");
                }
              }}
              className="btn-solid"
            >
              {o.promoted_lead_id ? "Already a lead" : "Promote to lead"}
            </button>
          </div>
        </div>
      </Section>

      <ActionPackagePanel subjectType="OPPORTUNITY" subjectId={o.id} />
    </AdminShell>
  );
};

export default OpportunityDetail;
