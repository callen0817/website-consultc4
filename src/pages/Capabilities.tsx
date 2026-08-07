import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import SiteLayout from "@/components/SiteLayout";
import PipelineDiagram from "@/components/PipelineDiagram";
import { capabilities } from "@/data/capabilities";

const stack = [
  { label: "Capture", detail: "Spatial truth acquired from the physical asset." },
  { label: "Structure", detail: "Data classified, registered, and schema-bound." },
  { label: "Automate", detail: "Pipelines remove manual handling between systems." },
  { label: "Operate", detail: "Teams run the project on live, verified information." },
];

const Capabilities = () => {
  return (
    <SiteLayout>
      <Helmet>
        <title>Capabilities — Reality Capture, BIM Intelligence & Automation | C4 Consulting</title>
        <meta
          name="description"
          content="C4 Consulting's capability platform: reality capture and LiDAR, BIM intelligence, digital twins, construction automation, and technology strategy — deployed as modular systems."
        />
        <link rel="canonical" href="https://scanar.lovable.app/capabilities" />
        <meta property="og:title" content="Capabilities — C4 Consulting" />
        <meta
          property="og:description"
          content="A modular capability platform for construction intelligence."
        />
        <meta property="og:url" content="https://scanar.lovable.app/capabilities" />
      </Helmet>

      <section className="relative border-b border-border overflow-hidden">
        <div className="absolute inset-0 grid-field opacity-60 pointer-events-none" aria-hidden="true" />
        <div className="relative container mx-auto px-6 pt-20 pb-16 md:pt-24">
          <div className="max-w-3xl space-y-6">
            <p className="label-accent">Capability Platform</p>
            <h1 className="font-display text-4xl md:text-6xl leading-[1.02]">
              Five capability modules for the built environment
            </h1>
            <p className="text-lg text-muted-foreground leading-relaxed">
              Each module is a defined system — instrumentation, platforms,
              workflow, and deliverables specified before deployment. Run one
              module against a single project or stack all five across a program.
            </p>
          </div>
          <div className="mt-12">
            <PipelineDiagram nodes={stack} title="Platform operating model" />
          </div>
        </div>
      </section>

      <section className="container mx-auto px-6 py-16 md:py-20">
        <div className="grid gap-px bg-border md:grid-cols-2">
          {capabilities.map((c) => (
            <article key={c.slug} className="bg-background p-8 md:p-10 flex flex-col">
              <div className="flex items-start justify-between gap-6">
                <div>
                  <span className="mono text-[11px] tracking-[0.16em] text-accent">
                    {c.code}
                  </span>
                  <h2 className="font-display text-2xl md:text-3xl mt-2 leading-tight">
                    {c.name}
                  </h2>
                </div>
                <img
                  src={c.image}
                  alt={c.alt}
                  className="w-28 h-20 object-cover bg-muted shrink-0"
                  loading="lazy"
                />
              </div>

              <p className="text-sm text-muted-foreground leading-relaxed mt-5">
                {c.short}
              </p>

              <ul className="mt-6 grid gap-2">
                {c.modules.map((m) => (
                  <li key={m} className="flex items-start gap-3 text-sm">
                    <span className="mono text-accent text-[11px] mt-1">+</span>
                    <span>{m}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-8 pt-6 border-t border-border flex items-center justify-between">
                <p className="mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                  {c.platforms.slice(0, 3).join(" · ")}
                </p>
                <Link
                  to={`/capabilities/${c.slug}`}
                  className="inline-flex items-center gap-2 text-sm border-b border-accent pb-1 hover:text-accent transition-colors"
                >
                  Module detail
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="container mx-auto px-6 pb-4">
        <div className="bg-panel text-panel-foreground p-10 md:p-16 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-3 max-w-xl">
            <p className="label-accent">Scoping</p>
            <h2 className="font-display text-3xl md:text-4xl">
              Not sure which modules apply?
            </h2>
            <p className="text-panel-muted text-sm leading-relaxed">
              Send the project. We return the module set, tolerances, platform
              stack, and deliverable list — and say plainly which modules you do
              not need.
            </p>
          </div>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 bg-panel-foreground text-panel px-7 py-3.5 text-sm tracking-wide hover:bg-accent hover:text-accent-foreground transition-colors shrink-0"
          >
            Request a system scope
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </SiteLayout>
  );
};

export default Capabilities;
