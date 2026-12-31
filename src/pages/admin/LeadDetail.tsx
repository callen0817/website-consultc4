import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import ClientAccess from "./ClientAccess";
import { ProjectTeam } from "./ProjectTeam";
import AdminShell from "./AdminShell";
import { PIPELINE } from "./Leads";
import { supabase } from "@/integrations/supabase/client";
import { MODE_LABELS, money, type PricingMode } from "@/lib/estimate";
import { COMMERCIAL } from "@/config/businessRules";
import { toast } from "@/hooks/use-toast";
import type { Tables } from "@/integrations/supabase/types";
import ActionPackagePanel from "@/components/admin/ActionPackagePanel";

type Lead = Tables<"leads">;

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="grid gap-1 border-b border-border py-4 sm:grid-cols-3">
    <dt className="label normal-case tracking-[0.06em]">{label}</dt>
    <dd className="sm:col-span-2 text-sm leading-relaxed">{children}</dd>
  </div>
);

const LeadDetail = () => {
  const { id } = useParams();
  const [lead, setLead] = useState<Lead | null>(null);
  const [events, setEvents] = useState<{ event: string; created_at: string }[]>([]);

  useEffect(() => {
    if (!id) return;
    supabase
      .from("leads")
      .select("*")
      .eq("id", id)
      .maybeSingle()
      .then(async ({ data }) => {
        setLead(data);
        if (data?.reference) {
          const { data: ev } = await supabase
            .from("funnel_events")
            .select("event,created_at")
            .eq("lead_reference", data.reference)
            .order("created_at", { ascending: true });
          setEvents(ev ?? []);
        }
      });
  }, [id]);

  const update = async (patch: Partial<Lead>) => {
    if (!lead) return;
    const { error } = await supabase.from("leads").update(patch).eq("id", lead.id);
    if (error) return toast({ title: "Update failed", description: error.message, variant: "destructive" });
    if (patch.call_status === "SCHEDULED") {
      await supabase.from("funnel_events").insert({
        session_id: lead.session_id ?? "admin",
        event: "call_scheduled",
        lead_reference: lead.reference,
        campaign_slug: lead.campaign_slug,
      });
    }
    setLead({ ...lead, ...patch } as Lead);
    toast({ title: "Lead updated" });
  };

  if (!lead) {
    return (
      <AdminShell>
        <p className="text-sm text-muted-foreground">Loading lead…</p>
      </AdminShell>
    );
  }

  const mid = ((Number(lead.estimate_low ?? 0)) + Number(lead.estimate_high ?? 0)) / 2;
  // Internal cost is derived from the server-calculated figures stored on the
  // lead; no internal rate constants exist in client code.
  const internalCost =
    lead.internal_gross_margin == null ? null : mid - Number(lead.internal_gross_margin);
  const breakdown = (lead.estimate_breakdown as unknown as { label: string; basis: string; amount: number }[]) ?? [];
  const callClicked = events.some((e) => e.event === "call_clicked" || e.event === "call_scheduled");
  const abandonedAfterContact =
    !callClicked &&
    (lead.call_status ?? "NOT_SCHEDULED") === "NOT_SCHEDULED" &&
    ["NEW", "QUALIFIED"].includes(lead.status) &&
    Date.now() - new Date(lead.created_at).getTime() > 3600000;

  return (
    <AdminShell>
      <Link to="/admin/leads" className="mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground hover:text-foreground">
        ← All leads
      </Link>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="mono text-[11px] tracking-[0.16em] text-accent">{lead.reference}</p>
          <h1 className="mt-2 font-display text-4xl">{lead.client_name ?? "Unnamed lead"}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{lead.company_name ?? "—"}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {lead.priority && (
              <span className="border border-border px-3 py-1 mono text-[10px] uppercase tracking-[0.12em]">
                Priority {lead.priority} · internal
              </span>
            )}
            {lead.existing_client && (
              <span className="border border-border px-3 py-1 mono text-[10px] uppercase tracking-[0.12em]">Existing client</span>
            )}
            {abandonedAfterContact && (
              <span className="border border-accent px-3 py-1 mono text-[10px] uppercase tracking-[0.12em] text-accent">
                Abandoned after contact
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <label className="sr-only" htmlFor="status">Status</label>
          <select
            id="status"
            value={lead.status}
            onChange={(e) => update({ status: e.target.value })}
            className="border border-border bg-background px-4 py-2 mono text-[11px] uppercase tracking-[0.12em]"
          >
            {[...((PIPELINE as readonly string[]).includes(lead.status) ? [] : [lead.status]), ...PIPELINE].map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}
          </select>
          <label className="sr-only" htmlFor="call">Call status</label>
          <select
            id="call"
            value={lead.call_status ?? "NOT_SCHEDULED"}
            onChange={(e) => update({ call_status: e.target.value })}
            className="border border-border bg-background px-4 py-2 mono text-[11px] uppercase tracking-[0.12em]"
          >
            {["NOT_SCHEDULED", "SCHEDULED", "COMPLETED", "NO_RESPONSE"].map((s) => (
              <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
            ))}
          </select>
        </div>
      </div>

      <ClientAccess key={lead.id} lead={lead.id} />
      {["WON","ACTIVE","COMPLETE"].includes(lead.status) && <ProjectTeam key={lead.id+lead.status} lead={lead.id} closed={lead.status==="COMPLETE"} />}
      <div className="mt-12 grid gap-16 lg:grid-cols-2">
        <section>
          <h2 className="label">Contact</h2>
          <form
            className="mt-4 grid gap-3 border-t border-border pt-4"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const v = (k: string) => (String(f.get(k) ?? "").trim() || null);
              update({ client_name: v("client_name"), company_name: v("company_name"), email: v("email"), phone: v("phone") } as Partial<Lead>);
            }}
          >
            {([["client_name", "Contact name", lead.client_name], ["company_name", "Company", lead.company_name], ["email", "Email", lead.email], ["phone", "Phone", lead.phone]] as const).map(([k, l, val]) => (
              <label key={k} className="grid gap-1 text-sm sm:grid-cols-3 sm:items-center">
                <span className="label normal-case tracking-[0.06em]">{l}</span>
                <input name={k} type={k === "email" ? "email" : "text"} defaultValue={val ?? ""} className="sm:col-span-2 border border-border bg-background px-3 py-2" />
              </label>
            ))}
            <button type="submit" className="justify-self-start border border-foreground px-4 py-2 mono text-[10px] uppercase tracking-[0.12em] hover:bg-foreground hover:text-background">Save contact</button>
          </form>
          <dl className="mt-6 border-t border-border">
            <Row label="Project address">{[lead.address, lead.city, lead.state, lead.country].filter(Boolean).join(", ") || "—"}</Row>
            <Row label="Created">{new Date(lead.created_at).toLocaleString()}</Row>
            <Row label="Last activity">{new Date(lead.last_activity_at).toLocaleString()}</Row>
          </dl>

          <h2 className="label mt-12">Project</h2>
          <dl className="mt-4 border-t border-border">
            <Row label="Project type">{lead.project_type ?? "—"}</Row>
            <Row label="Requested deliverables">{lead.deliverables.join(", ") || "—"}</Row>
            <Row label="Size">
              {lead.size_unknown ? "Unknown — confirm on call" : lead.size_value ? `${Number(lead.size_value).toLocaleString()} ${lead.size_unit}` : "—"}
            </Row>
            <Row label="Timeline">{lead.timeline ?? "—"}{lead.target_date ? ` · ${lead.target_date}` : ""}</Row>
            <Row label="Existing input data">
              {lead.has_existing_data ?? "—"}
              {lead.existing_formats.length > 0 && ` · ${lead.existing_formats.join(", ")}`}
            </Row>
            <Row label="Added from suggestions">{lead.cross_sell.join(", ") || "—"}</Row>
            <Row label="Existing client">{lead.existing_client ? "Yes — worked with C4 before" : "No"}</Row>
            <Row label="Notes">{lead.notes ?? "—"}</Row>
          </dl>

          <h2 className="label mt-12">Attribution</h2>
          <dl className="mt-4 border-t border-border">
            <Row label="Lead source">{lead.lead_source ?? "—"}</Row>
            <Row label="Campaign">{lead.campaign_slug ?? lead.campaign ?? "—"}</Row>
            <Row label="Campaign id">{lead.campaign_id ?? "—"}</Row>
            <Row label="Landing page">{lead.landing_page ?? lead.landing_variant ?? "—"}</Row>
            <Row label="UTM">
              {[lead.utm_source, lead.utm_medium, lead.utm_campaign, lead.utm_content, lead.utm_term].filter(Boolean).join(" / ") || "—"}
            </Row>
            <Row label="Referrer">{lead.referrer ?? "—"}</Row>
            <Row label="Session">{lead.session_id ?? "—"}</Row>
          </dl>
        </section>

        <section>
          <h2 className="label">Recommendation</h2>
          <dl className="mt-4 border-t border-border">
            <Row label="Capture method">{lead.recommended_method ?? "—"}</Row>
            <Row label="Equipment">{lead.recommended_equipment ?? "—"}</Row>
            <Row label="Deliverables">{lead.recommended_deliverables.join(" · ") || "—"}</Row>
            <Row label="Rationale">
              <ul className="space-y-1">{lead.recommendation_reasons.map((r) => <li key={r}>{r}</li>)}</ul>
            </Row>
          </dl>

          <h2 className="label mt-12">Customer estimate</h2>
          <dl className="mt-4 border-t border-border">
            <Row label="Range">{lead.estimate_low != null ? `${money(lead.estimate_low)} – ${money(lead.estimate_high)}` : "Review required"}</Row>
            <Row label="Breakdown">
              <ul className="space-y-1">
                {breakdown.map((b) => (
                  <li key={b.label} className="flex justify-between gap-6">
                    <span>{b.label}<span className="block text-xs text-muted-foreground">{b.basis}</span></span>
                    <span>{money(b.amount)}</span>
                  </li>
                ))}
                {breakdown.length === 0 && "—"}
              </ul>
            </Row>
            <Row label="Location">{lead.location_review_required ? "CUSTOM LOCATION REVIEW REQUIRED" : "Established coverage"}</Row>
            <Row label="Retainer">{COMMERCIAL.retainerPercent}% · card fee {COMMERCIAL.creditCardFeePercent}%</Row>
          </dl>

          <div className="mt-12 border border-border bg-muted/40 p-6">
            <h2 className="label">Pricing basis — admin only</h2>
            <dl className="mt-4 border-t border-border">
              <Row label="Mode">{lead.pricing_mode === "PROJECT_STUDIO" ? "Interactive estimate" : lead.pricing_mode ? MODE_LABELS[lead.pricing_mode as PricingMode] ?? lead.pricing_mode : "—"}</Row>
              <Row label={lead.pricing_mode === "PROJECT_STUDIO" ? "Travel" : "Geographic minimum"}>{money(lead.pricing_geo_minimum)}</Row>
              <Row label="Production">{money(lead.pricing_production)}</Row>
              <Row label={lead.pricing_mode === "PROJECT_STUDIO" ? "Administration" : "Processing"}>{Number(lead.pricing_processing ?? 0) > 0 ? money(lead.pricing_processing) : "Included / $0"}</Row>
              <Row label="Formula">{lead.pricing_formula ?? "—"}</Row>
              <Row label="Calculated price">{money(lead.pricing_calculated)}</Row>
              <Row label="Customer estimate">
                {lead.estimate_low != null ? `${money(lead.estimate_low)} – ${money(lead.estimate_high)}` : "Review required"}
                <span className="block text-xs text-muted-foreground">−10% / +20% of the calculated price</span>
              </Row>
              <Row label="Internal location cost">
                {lead.internal_travel_cost == null ? "Not established — custom location review" : money(lead.internal_travel_cost)}
              </Row>
              <Row label="Additional scope review">
                <ul className="space-y-1">
                  {(lead.pricing_review_flags ?? []).map((f) => <li key={f}>{f}</li>)}
                  {(lead.pricing_review_flags ?? []).length === 0 && "None"}
                </ul>
              </Row>
            </dl>
          </div>

          <div className="mt-12 border border-border bg-muted/40 p-6">
            <h2 className="label">Internal only — never shown to clients</h2>
            <dl className="mt-4 border-t border-border">
              <Row label="Travel / contractor cost">{money(lead.internal_travel_cost)}</Row>
              <Row label="Outsourced BIM cost">{money(lead.internal_bim_cost)}</Row>
              <Row label="Processing effort">{Number(lead.internal_processing_hours ?? 0).toFixed(1)} hrs</Row>
              <Row label="Total internal cost">{money(internalCost)}</Row>
              <Row label="Estimated gross contribution">
                {money(lead.internal_gross_margin)}
                {mid > 0 && internalCost != null && (
                  <span className="text-muted-foreground"> · {(((mid - internalCost) / mid) * 100).toFixed(0)}%</span>
                )}
              </Row>
            </dl>
          </div>

          <div className="mt-12 border border-border bg-muted/40 p-6">
            <h2 className="label">Internal lead priority — never shown to clients</h2>
            <dl className="mt-4 border-t border-border">
              <Row label="Priority">{lead.priority ?? "—"} · score {lead.priority_score ?? "—"}</Row>
              <Row label="Signals">
                <ul className="space-y-1">
                  {lead.priority_reasons.map((r) => <li key={r}>{r}</li>)}
                  {lead.priority_reasons.length === 0 && "—"}
                </ul>
              </Row>
              <Row label="Note">Operational priority only. C4 still reviews and approves every project.</Row>
            </dl>
          </div>

          <div className="mt-12">
            <h2 className="label">Acquisition activity</h2>
            <dl className="mt-4 border-t border-border">
              {events.map((e) => (
                <Row key={`${e.event}-${e.created_at}`} label={e.event.replace(/_/g, " ")}>
                  {new Date(e.created_at).toLocaleString()}
                </Row>
              ))}
              {events.length === 0 && <Row label="Events">No tracked events for this reference.</Row>}
            </dl>
          </div>

          <div className="mt-10 flex flex-wrap gap-3">
            <Link to="/admin/proposal" className="btn-outline">Proposal preview</Link>
            <Link to="/admin/invoice" className="btn-outline">Invoice preview</Link>
          </div>

          <ActionPackagePanel subjectType="LEAD" subjectId={lead.id} />
        </section>
      </div>
    </AdminShell>
  );
};

export default LeadDetail;
