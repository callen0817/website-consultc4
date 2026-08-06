import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowRight } from "lucide-react";
import SiteLayout from "@/components/SiteLayout";
import showcaseBim from "@/assets/showcase-bim.jpg";

const credentials = [
  {
    label: "SMSDC / NMSDC certification",
    copy: "Certified minority business enterprise through the Southern Minority Supplier Development Council, part of the NMSDC network — qualifying for supplier diversity and government procurement requirements.",
  },
  {
    label: "Architecture and construction background",
    copy: "Practice grounded in architectural training and field construction experience, not software sales.",
  },
  {
    label: "BIM leadership",
    copy: "Authoring and enforcing BIM standards, execution plans, and coordination processes on active projects.",
  },
  {
    label: "Reality capture expertise",
    copy: "Terrestrial and mobile LiDAR, photogrammetry, drone documentation, and registration under survey control.",
  },
];

const About = () => {
  return (
    <SiteLayout>
      <Helmet>
        <title>About — C4 Consulting | Construction Technology Practice</title>
        <meta
          name="description"
          content="C4 Consulting combines architectural knowledge, construction experience, BIM leadership, and reality capture expertise to deliver practical technology solutions."
        />
        <link rel="canonical" href="https://scanar.lovable.app/about" />
        <meta property="og:title" content="About — C4 Consulting" />
        <meta
          property="og:description"
          content="A boutique construction technology practice: architecture, construction, BIM leadership, and reality capture."
        />
        <meta property="og:url" content="https://scanar.lovable.app/about" />
      </Helmet>

      <section className="container mx-auto px-6 pt-20 pb-14 md:pt-24">
        <div className="grid lg:grid-cols-12 gap-10 items-end">
          <div className="lg:col-span-7 space-y-6">
            <p className="eyebrow">About</p>
            <h1 className="font-display text-4xl md:text-6xl leading-[1.08]">
              A practice built between the field and the model
            </h1>
            <p className="text-lg text-muted-foreground leading-relaxed max-w-xl">
              C4 Consulting combines architectural knowledge, construction
              experience, BIM leadership, and reality capture expertise to
              deliver practical technology solutions.
            </p>
          </div>
          <div className="lg:col-span-5">
            <img
              src={showcaseBim}
              alt="BIM model review of coordinated building systems"
              className="w-full aspect-[16/11] object-cover"
              loading="lazy"
            />
          </div>
        </div>
      </section>

      <section className="container mx-auto px-6 py-16 md:py-20">
        <div className="rule mb-12" />
        <div className="grid lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4">
            <h2 className="font-display text-3xl">Founder</h2>
            <p className="text-sm text-muted-foreground mt-2">
              Chris — Principal, C4 Consulting
            </p>
          </div>
          <div className="lg:col-span-8 space-y-5 text-muted-foreground leading-relaxed max-w-2xl">
            <p>
              C4 Consulting — legally Creative Coordinated Construction
              Consulting, LLC — was founded to close the gap between how projects
              are documented and how they are actually built. The practice grew
              out of years spent moving between design studios, coordination
              meetings, and active job sites, where the same problem kept
              surfacing: the information handed to the people building the work
              rarely matched the conditions in front of them.
            </p>
            <p>
              That experience shapes how we engage. We start with measurement,
              not tooling. We write standards that trades will follow rather than
              ignore. And we stay accountable for whether the model held up
              during construction, not just whether it looked complete at
              handover.
            </p>
            <p>
              The firm works nationally — the DMV, New York, Dallas–Fort Worth,
              South Florida, Orlando, Fort Myers and Cape Coral, Las Vegas, Los
              Angeles, Portland — and across the Caribbean, with recurring work in
              government, data center, industrial, healthcare, hospitality,
              historic, and high-end residential sectors.
            </p>
          </div>
        </div>
      </section>

      <section className="container mx-auto px-6 pb-16 md:pb-20">
        <div className="rule mb-12" />
        <div className="grid lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4">
            <h2 className="font-display text-3xl">Credibility</h2>
          </div>
          <div className="lg:col-span-8">
            <dl className="divide-y divide-border border-t border-border">
              {credentials.map((c) => (
                <div key={c.label} className="py-5 grid sm:grid-cols-3 gap-2">
                  <dt className="text-sm font-medium">{c.label}</dt>
                  <dd className="sm:col-span-2 text-sm text-muted-foreground leading-relaxed">
                    {c.copy}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section className="container mx-auto px-6 pb-16">
        <div className="rule mb-12" />
        <div className="grid lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4">
            <h2 className="font-display text-3xl">How we work</h2>
          </div>
          <div className="lg:col-span-8 grid sm:grid-cols-2 gap-8">
            {[
              {
                t: "Scope before mobilization",
                c: "We confirm what the deliverable must support before anyone brings a scanner to site.",
              },
              {
                t: "Accuracy stated, not implied",
                c: "Tolerances, control, and LOD are defined in writing at the start of every engagement.",
              },
              {
                t: "Deliverables you can open",
                c: "Native files, documented structure, and formats your existing team already uses.",
              },
              {
                t: "Independent of any vendor",
                c: "Recommendations follow the project, not a reseller relationship.",
              },
            ].map((i) => (
              <div key={i.t} className="space-y-2">
                <h3 className="font-display text-xl">{i.t}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {i.c}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container mx-auto px-6 pb-4">
        <div className="border border-border p-10 md:p-16 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-3 max-w-xl">
            <h2 className="font-display text-3xl md:text-4xl">
              Let's discuss your project
            </h2>
            <p className="text-muted-foreground text-sm leading-relaxed">
              Direct conversation with the principal — no intake queue.
            </p>
          </div>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 bg-foreground text-primary-foreground px-8 py-4 text-sm tracking-wide hover:bg-ink-soft transition-colors shrink-0"
          >
            Contact us
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </SiteLayout>
  );
};

export default About;
