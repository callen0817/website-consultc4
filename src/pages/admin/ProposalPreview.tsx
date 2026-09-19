import { useEffect, useState } from "react";
import AdminShell from "./AdminShell";
import logoBlack from "@/assets/logo-black.png";
import { COMMERCIAL } from "@/config/businessRules";
import { money } from "@/lib/estimate";
import { supabase } from "@/integrations/supabase/client";

/**
 * DEMO DATA — structured proposal model with an editable preview.
 * Legal terms are loaded from the active, locked legal_templates record.
 */
const demo = {
  legalCompanyName: COMMERCIAL.legalCompanyName,
  proposalNumber: "001",
  proposalDate: new Date().toISOString().slice(0, 10),
  preparedFor: "Sample Client / Sample Company",
  reference: "Sample Project — Existing Conditions Capture",
  scope: [
    "Terrestrial LiDAR capture of the interior and immediate exterior within the agreed boundary.",
    "Registration of all scan positions into a single coordinated point cloud.",
    `Revit existing-conditions model at ${COMMERCIAL.defaultLod}.`,
    "Delivery of registered point cloud (E57/RCS) and native model files.",
  ],
  assumptions: [
    "Continuous site access during normal working hours.",
    "Spaces are reasonably clear and accessible at time of capture.",
    "One mobilization to site.",
  ],
  exclusions: [
    "Trees, movable or non-fixed furniture, and liquids unless specifically requested.",
    "Survey control, permits, and third-party fees.",
    "Concealed conditions not visible at time of capture.",
  ],
  pricing: [
    { label: "LiDAR capture and registration", amount: 5000 },
    { label: "Revit existing-conditions model", amount: 12500 },
  ],
  taxRate: null as number | null,
  notes: [
    `Standard retainer of ${COMMERCIAL.retainerPercent}% due at award.`,
    `Credit card transactions are subject to a ${COMMERCIAL.creditCardFeePercent}% processing fee.`,
  ],
};

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="mt-12">
    <h2 className="mono text-[11px] uppercase tracking-[0.2em]">{title}</h2>
    <div className="mt-4 border-t border-border pt-4 text-sm leading-relaxed">{children}</div>
  </section>
);

const ProposalPreview = () => {
  const [d] = useState(demo);
  const [legalTerms, setLegalTerms] = useState("Loading approved terms…");
  const subtotal = d.pricing.reduce((s, p) => s + p.amount, 0);
  const tax = d.taxRate == null ? null : subtotal * d.taxRate;

  useEffect(() => {
    let active = true;
    supabase
      .from("legal_templates")
      .select("body")
      .eq("is_active", true)
      .eq("locked", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        setLegalTerms(error || !data?.body ? "Approved terms are unavailable." : data.body);
      });
    return () => { active = false; };
  }, []);

  return (
    <AdminShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-4xl">Proposal preview</h1>
        <p className="mono text-[10px] uppercase tracking-[0.14em] text-accent">Demo data — not a real proposal</p>
      </div>

      <article className="mx-auto mt-10 max-w-3xl border border-border bg-card p-10 sm:p-16">
        <header className="flex items-start justify-between gap-8 border-b border-border pb-8">
          <img src={logoBlack} alt="C4 Consulting" className="h-9 w-auto" />
          <div className="text-right mono text-[11px] leading-relaxed tracking-[0.1em] text-muted-foreground">
            <p>{d.legalCompanyName}</p>
            <p>chris@consultc4.com</p>
            <p>(301) 254-5556</p>
          </div>
        </header>

        <dl className="mt-10 grid gap-6 sm:grid-cols-2">
          <div><dt className="label">Prepared for</dt><dd className="mt-1 text-sm">{d.preparedFor}</dd></div>
          <div><dt className="label">Proposal date</dt><dd className="mt-1 text-sm">{d.proposalDate}</dd></div>
          <div><dt className="label">Proposal number</dt><dd className="mt-1 text-sm">{d.proposalNumber}</dd></div>
          <div><dt className="label">Reference / project</dt><dd className="mt-1 text-sm">{d.reference}</dd></div>
        </dl>

        <Section title="Scope of services">
          <ul className="space-y-2">{d.scope.map((s) => <li key={s}>{s}</li>)}</ul>
        </Section>
        <Section title="Assumptions">
          <ul className="space-y-2">{d.assumptions.map((s) => <li key={s}>{s}</li>)}</ul>
        </Section>
        <Section title="Exclusions">
          <ul className="space-y-2">{d.exclusions.map((s) => <li key={s}>{s}</li>)}</ul>
        </Section>

        <Section title="Pricing">
          <table className="w-full text-sm">
            <tbody>
              {d.pricing.map((p) => (
                <tr key={p.label} className="border-b border-border">
                  <td className="py-3">{p.label}</td>
                  <td className="py-3 text-right">{money(p.amount)}</td>
                </tr>
              ))}
              <tr><td className="pt-4">Subtotal</td><td className="pt-4 text-right">{money(subtotal)}</td></tr>
              <tr><td className="py-1">Tax</td><td className="py-1 text-right">{money(tax)}</td></tr>
              <tr className="border-t border-border">
                <td className="pt-3 font-display text-lg">Proposal total</td>
                <td className="pt-3 text-right font-display text-lg">{money(subtotal + (tax ?? 0))}</td>
              </tr>
            </tbody>
          </table>
        </Section>

        <Section title="Notes">
          <ul className="space-y-2">{d.notes.map((s) => <li key={s}>{s}</li>)}</ul>
        </Section>

        <Section title="General terms and conditions for services">
          <div className="whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">{legalTerms}</div>
        </Section>

        <Section title="Customer acceptance of proposal">
          <div className="grid gap-10 sm:grid-cols-2">
            <div className="space-y-8">
              {["Customer signature & date", "Customer name & title", "Customer company"].map((l) => (
                <div key={l}>
                  <div className="h-8 border-b border-border" />
                  <p className="label mt-2">{l}</p>
                </div>
              ))}
            </div>
            <div className="space-y-8">
              <div>
                <div className="h-8 border-b border-border" />
                <p className="label mt-2">Service provider signature & date</p>
              </div>
              <div>
                <p className="text-sm">Christopher Allen</p>
                <p className="label mt-1">Owner</p>
              </div>
            </div>
          </div>
        </Section>
      </article>

      <p className="mx-auto mt-6 max-w-3xl text-xs text-muted-foreground">
        Mock/demo: client, project, scope and pricing content above is sample data. The legal identity,
        numbering format and locked terms are approved. PDF export is not built yet.
      </p>
    </AdminShell>
  );
};

export default ProposalPreview;
