import AdminShell from "./AdminShell";
import logoBlack from "@/assets/logo-black.png";
import { money } from "@/lib/estimate";
import { COMMERCIAL } from "@/config/businessRules";

/** DEMO DATA — structured invoice model with preview. */
const demo = {
  legalCompanyName: "C4 Consulting",
  invoiceNumber: "DEMO-INV-0001",
  invoiceDate: new Date().toISOString().slice(0, 10),
  client: {
    name: "Sample Client",
    company: "Sample Company",
    address: "000 Sample Street, Miami, FL",
    email: "client@example.com",
    phone: "(000) 000-0000",
  },
  lines: [
    {
      projectNumber: "DEMO-001",
      projectName: "Sample Project",
      description: "LiDAR capture, registration and Revit existing-conditions model",
      contractValue: 17500,
      percentComplete: 40,
    },
  ],
  taxRate: 0,
};

const InvoicePreview = () => {
  const lines = demo.lines.map((l) => ({ ...l, current: l.contractValue * (l.percentComplete / 100) }));
  const subtotal = lines.reduce((s, l) => s + l.current, 0);
  const tax = subtotal * demo.taxRate;

  return (
    <AdminShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-4xl">Invoice preview</h1>
        <p className="mono text-[10px] uppercase tracking-[0.14em] text-accent">Demo data — not a real invoice</p>
      </div>

      <article className="mx-auto mt-10 max-w-3xl border border-border bg-card p-10 sm:p-16">
        <header className="flex items-start justify-between gap-8 border-b border-border pb-8">
          <img src={logoBlack} alt="C4 Consulting" className="h-9 w-auto" />
          <div className="text-right mono text-[11px] leading-relaxed tracking-[0.1em] text-muted-foreground">
            <p>{demo.legalCompanyName}</p>
            <p>Date {demo.invoiceDate}</p>
            <p>Invoice {demo.invoiceNumber}</p>
          </div>
        </header>

        <section className="mt-10">
          <h2 className="mono text-[11px] uppercase tracking-[0.2em]">Client information</h2>
          <div className="mt-4 border-t border-border pt-4 text-sm leading-relaxed">
            <p>{demo.client.name}</p>
            <p>{demo.client.company}</p>
            <p className="text-muted-foreground">{demo.client.address}</p>
            <p className="text-muted-foreground">{demo.client.email} · {demo.client.phone}</p>
          </div>
        </section>

        <section className="mt-12">
          <h2 className="mono text-[11px] uppercase tracking-[0.2em]">Project information</h2>
          <table className="mt-4 w-full border-t border-border text-sm">
            <thead>
              <tr className="label">
                <th className="py-3 text-left font-normal">Project</th>
                <th className="py-3 text-right font-normal">Contract</th>
                <th className="py-3 text-right font-normal">% Complete</th>
                <th className="py-3 text-right font-normal">Current invoice</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.projectNumber} className="border-t border-border">
                  <td className="py-4">
                    {l.projectNumber} — {l.projectName}
                    <span className="block text-xs text-muted-foreground">{l.description}</span>
                  </td>
                  <td className="py-4 text-right">{money(l.contractValue)}</td>
                  <td className="py-4 text-right">{l.percentComplete}%</td>
                  <td className="py-4 text-right">{money(l.current)}</td>
                </tr>
              ))}
              <tr className="border-t border-border"><td colSpan={3} className="pt-4">Subtotal</td><td className="pt-4 text-right">{money(subtotal)}</td></tr>
              <tr><td colSpan={3} className="py-1">Tax</td><td className="py-1 text-right">{money(tax)}</td></tr>
              <tr className="border-t border-border">
                <td colSpan={3} className="pt-3 font-display text-lg">Total</td>
                <td className="pt-3 text-right font-display text-lg">{money(subtotal + tax)}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className="mt-12 border-t border-border pt-6 text-sm leading-relaxed">
          <h2 className="mono text-[11px] uppercase tracking-[0.2em]">Payment</h2>
          <p className="mt-4 text-muted-foreground">
            Payment instructions and check/mail details are configurable settings and have not been
            filled in yet. Credit card transactions are subject to a {COMMERCIAL.creditCardFeePercent}% processing fee.
          </p>
          <p className="mt-6">Thank you for your business.</p>
        </section>
      </article>

      <p className="mx-auto mt-6 max-w-3xl text-xs text-muted-foreground">
        Mock/demo data. Payment instructions, tax handling, invoice numbering and PDF export still need C4 input.
      </p>
    </AdminShell>
  );
};

export default InvoicePreview;
