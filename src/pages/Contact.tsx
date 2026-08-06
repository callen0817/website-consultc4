import { Helmet } from "react-helmet-async";
import { ArrowRight } from "lucide-react";
import SiteLayout from "@/components/SiteLayout";

const Contact = () => {
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const subject = encodeURIComponent(
      `Project inquiry — ${form.get("service") || "General"}`
    );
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

  const inputClass =
    "w-full bg-background border border-input px-4 py-3 text-sm focus:outline-none focus:border-accent transition-colors";

  return (
    <SiteLayout>
      <Helmet>
        <title>Contact — C4 Consulting | Construction Technology Consulting</title>
        <meta
          name="description"
          content="Contact C4 Consulting to scope reality capture, BIM/VDC, digital delivery, or digital twin work. Email chris@consultc4.com or call (301) 254-5556."
        />
        <link rel="canonical" href="https://scanar.lovable.app/contact" />
        <meta property="og:title" content="Contact — C4 Consulting" />
        <meta
          property="og:description"
          content="Scope a reality capture, BIM, or digital delivery engagement with C4 Consulting."
        />
        <meta property="og:url" content="https://scanar.lovable.app/contact" />
      </Helmet>

      <section className="container mx-auto px-6 pt-20 pb-14 md:pt-24">
        <div className="max-w-3xl space-y-6">
          <p className="eyebrow">Contact</p>
          <h1 className="font-display text-4xl md:text-6xl leading-[1.08]">
            Start a conversation
          </h1>
          <p className="text-muted-foreground leading-relaxed">
            Tell us about the site, the schedule, and what the deliverable needs
            to support. We respond with a scope recommendation, not a brochure.
          </p>
        </div>
      </section>

      <section className="container mx-auto px-6 pb-20">
        <div className="rule mb-12" />
        <div className="grid lg:grid-cols-12 gap-12">
          <div className="lg:col-span-4 space-y-10">
            <div className="space-y-3">
              <h2 className="text-xs uppercase tracking-[0.18em]">Direct</h2>
              <p className="text-sm">
                <a href="mailto:chris@consultc4.com" className="hover:text-accent transition-colors">
                  chris@consultc4.com
                </a>
              </p>
              <p className="text-sm">
                <a href="tel:+13012545556" className="hover:text-accent transition-colors">
                  (301) 254-5556
                </a>
              </p>
            </div>
            <div className="space-y-3">
              <h2 className="text-xs uppercase tracking-[0.18em]">Coverage</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Washington DC, Maryland, and Virginia · New York · Dallas–Fort
                Worth · Miami and South Florida · Orlando · Fort Myers and Cape
                Coral · Las Vegas · Los Angeles · Portland · Caribbean
              </p>
            </div>
            <div className="space-y-3">
              <h2 className="text-xs uppercase tracking-[0.18em]">
                Certification
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                NMSDC / SMSDC certified minority business enterprise. Available
                for supplier diversity and government procurement requirements.
              </p>
            </div>
          </div>

          <div className="lg:col-span-8">
            <form onSubmit={handleSubmit} className="space-y-5 max-w-2xl">
              <div className="grid sm:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <label htmlFor="name" className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
                    Name
                  </label>
                  <input id="name" name="name" required className={inputClass} />
                </div>
                <div className="space-y-2">
                  <label htmlFor="company" className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
                    Company
                  </label>
                  <input id="company" name="company" className={inputClass} />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <label htmlFor="email" className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
                    Email
                  </label>
                  <input id="email" name="email" type="email" required className={inputClass} />
                </div>
                <div className="space-y-2">
                  <label htmlFor="phone" className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
                    Phone
                  </label>
                  <input id="phone" name="phone" className={inputClass} />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <label htmlFor="location" className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
                    Project location
                  </label>
                  <input id="location" name="location" className={inputClass} />
                </div>
                <div className="space-y-2">
                  <label htmlFor="service" className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
                    Service of interest
                  </label>
                  <select id="service" name="service" defaultValue="Reality Capture" className={inputClass}>
                    <option>Reality Capture</option>
                    <option>BIM &amp; VDC</option>
                    <option>Digital Transformation</option>
                    <option>Digital Twins</option>
                    <option>Not sure yet</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="details" className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
                  Project details
                </label>
                <textarea
                  id="details"
                  name="details"
                  rows={6}
                  required
                  placeholder="Building type, approximate size, schedule, and what the deliverable needs to support."
                  className={`${inputClass} resize-none`}
                />
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-2 bg-foreground text-primary-foreground px-8 py-4 text-sm tracking-wide hover:bg-ink-soft transition-colors"
              >
                Send inquiry
                <ArrowRight className="w-4 h-4" />
              </button>
              <p className="text-xs text-muted-foreground">
                Submitting opens your email client with the details prefilled.
              </p>
            </form>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
};

export default Contact;
