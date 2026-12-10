import { Link } from "react-router-dom";
import V2Layout from "@/components/v2/V2Layout";
import { SITE } from "@/seo/content";
import { JsonLd, breadcrumb } from "@/seo/Seo";

const crumbs = [{ name: "Home", path: "/" }, { name: "Contact", path: "/contact" }];

const V2Contact = () => {
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const subject = encodeURIComponent(`Project inquiry — ${form.get("service") || "General"}`);
    const body = encodeURIComponent(
      `Name: ${form.get("name")}\n` +
        `Company: ${form.get("company")}\n` +
        `Email: ${form.get("email")}\n` +
        `Phone: ${form.get("phone")}\n` +
        `Project location: ${form.get("location")}\n` +
        `Service of interest: ${form.get("service")}\n\n` +
        `Project details:\n${form.get("details")}\n`
    );
    window.location.href = `mailto:chris@consultc4.com?subject=${subject}&body=${body}`;
  };

  const field =
    "w-full border border-panel-border bg-panel-elevated px-4 py-3 text-sm text-panel-foreground outline-none transition-colors focus:border-accent";
  const labelClass = "mono text-[11px] uppercase tracking-[0.14em] text-panel-muted";

  return (
    <V2Layout>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "ContactPage",
            name: "Contact C4 Consulting",
            url: `${SITE}/contact`,
            description: "Contact C4 Consulting about laser scanning, Scan-to-BIM, point cloud to BIM/CAD or remote BIM production.",
          },
          breadcrumb(crumbs),
        ]}
      />

      <section className="border-b border-panel-border">
        <div className="mx-auto max-w-6xl px-6 pb-16 pt-32 sm:pt-40">
          <p className="mono text-[11px] uppercase tracking-[0.2em] text-accent">Contact</p>
          <h1 className="mt-6 max-w-2xl font-display text-4xl leading-[1.02] tracking-tight sm:text-6xl">
            Talk to C4
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-panel-muted">
            Describe the environment, the schedule, and what the data has to support. Prefer an
            instant capture plan and estimate range?{" "}
            <Link to="/scan" className="text-accent hover:text-panel-foreground">
              Scan My Property
            </Link>
            .
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-12 px-6 py-20 lg:grid-cols-12">
        <div className="space-y-10 lg:col-span-4">
          <div className="space-y-3">
            <h2 className={labelClass}>Direct</h2>
            <p className="text-sm">
              <a href="mailto:chris@consultc4.com" className="hover:text-accent">chris@consultc4.com</a>
            </p>
          </div>
          <div className="space-y-3">
            <h2 className={labelClass}>Coverage</h2>
            <p className="text-sm leading-relaxed text-panel-muted">
              New York City · Los Angeles · Washington DC, Maryland and Virginia · Houston · Miami ·
              Orlando · Dallas · Las Vegas · London · Caribbean
            </p>
          </div>
          <div className="space-y-3">
            <h2 className={labelClass}>Certification</h2>
            <p className="text-sm leading-relaxed text-panel-muted">
              NMSDC / SMSDC certified minority business enterprise. Available for supplier diversity
              and government procurement requirements.
            </p>
          </div>
        </div>

        <div className="lg:col-span-8">
          <form onSubmit={handleSubmit} className="max-w-2xl space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <label htmlFor="name" className={labelClass}>Name</label>
                <input id="name" name="name" required className={field} />
              </div>
              <div className="space-y-2">
                <label htmlFor="company" className={labelClass}>Company</label>
                <input id="company" name="company" className={field} />
              </div>
              <div className="space-y-2">
                <label htmlFor="email" className={labelClass}>Email</label>
                <input id="email" name="email" type="email" required className={field} />
              </div>
              <div className="space-y-2">
                <label htmlFor="phone" className={labelClass}>Phone</label>
                <input id="phone" name="phone" className={field} />
              </div>
              <div className="space-y-2">
                <label htmlFor="location" className={labelClass}>Project location</label>
                <input id="location" name="location" className={field} />
              </div>
              <div className="space-y-2">
                <label htmlFor="service" className={labelClass}>Service of interest</label>
                <input id="service" name="service" className={field} />
              </div>
            </div>
            <div className="space-y-2">
              <label htmlFor="details" className={labelClass}>Project details</label>
              <textarea id="details" name="details" rows={6} className={field} />
            </div>
            <button
              type="submit"
              className="rounded-full bg-panel-foreground px-8 py-3.5 text-panel text-sm tracking-tight transition-transform hover:scale-[1.02]"
            >
              Send inquiry
            </button>
          </form>
        </div>
      </section>
    </V2Layout>
  );
};

export default V2Contact;
