import { Link, useParams, Navigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import SiteLayout from "@/components/SiteLayout";
import PipelineDiagram from "@/components/PipelineDiagram";
import { capabilities, getCapability } from "@/data/capabilities";

const CapabilityDetail = () => {
  const { slug } = useParams();
  const cap = getCapability(slug);

  if (!cap) return <Navigate to="/capabilities" replace />;

  const others = capabilities.filter((c) => c.slug !== cap.slug);
  const url = `https://scanar.lovable.app/capabilities/${cap.slug}`;

  return (
    <SiteLayout>
      <Helmet>
        <title>{`${cap.name} — ${cap.statement} | C4 Consulting`}</title>
        <meta name="description" content={`${cap.short} ${cap.statement} Platforms: ${cap.platforms.join(", ")}.`} />
        <link rel="canonical" href={url} />
        <meta property="og:title" content={`${cap.name} — C4 Consulting`} />
        <meta property="og:description" content={cap.statement} />
        <meta property="og:url" content={url} />
        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Service",
            name: cap.name,
            description: cap.short,
            provider: { "@type": "Organization", name: "C4 Consulting" },
            serviceType: cap.modules,
          })}
        </script>
      </Helmet>

      {/* Hero */}
      <section className="relative bg-panel text-panel-foreground overflow-hidden">
        <div className="absolute inset-0 grid-field-dark opacity-50 pointer-events-none" aria-hidden="true" />
        <div className="relative container mx-auto px-6 pt-16 pb-16 md:pt-20">
          <Link
            to="/capabilities"
            className="mono text-[11px] uppercase tracking-[0.16em] text-panel-muted hover:text-panel-foreground transition-colors"
          >
            ← Capability Platform
          </Link>
          <div className="grid lg:grid-cols-12 gap-10 items-end mt-8">
            <div className="lg:col-span-7 space-y-6">
              <p className="label-accent">{cap.code}</p>
              <h1 className="font-display text-4xl md:text-6xl leading-[1.02]">
                {cap.name}
              </h1>
              <p className="text-lg md:text-xl text-panel-muted leading-relaxed max-w-xl">
                {cap.statement}
              </p>
              <ul className="flex flex-wrap gap-2 pt-2">
                {cap.modules.map((m) => (
                  <li
                    key={m}
                    className="mono text-[11px] uppercase tracking-[0.12em] border border-panel-border px-3 py-1.5 text-panel-muted"
                  >
                    {m}
                  </li>
                ))}
              </ul>
            </div>
            <div className="lg:col-span-5">
              <img
                src={cap.image}
                alt={cap.alt}
                className="w-full aspect-[4/3] object-cover"
                loading="eager"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Technology */}
      <section className="container mx-auto px-6 py-16 md:py-20">
        <div className="grid lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4">
            <p className="label-accent">Technology</p>
            <h2 className="font-display text-3xl mt-3">Specification</h2>
          </div>
          <div className="lg:col-span-8">
            <dl className="border-t border-border divide-y divide-border">
              {cap.technology.map((t) => (
                <div key={t.label} className="py-5 grid sm:grid-cols-3 gap-2">
                  <dt className="mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                    {t.label}
                  </dt>
                  <dd className="sm:col-span-2 text-sm leading-relaxed">{t.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* Platforms */}
      <section className="border-y border-border bg-muted/50">
        <div className="container mx-auto px-6 py-12">
          <p className="label-accent">Platforms</p>
          <ul className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-px bg-border">
            {cap.platforms.map((p) => (
              <li
                key={p}
                className="bg-background px-4 py-6 font-display text-base text-center"
              >
                {p}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Workflow */}
      <section className="container mx-auto px-6 py-16 md:py-20 space-y-8">
        <div className="max-w-2xl space-y-3">
          <p className="label-accent">Workflow</p>
          <h2 className="font-display text-3xl md:text-4xl">
            How the module is deployed
          </h2>
        </div>
        <PipelineDiagram
          nodes={cap.workflow.map((w) => ({ label: w.step, detail: w.detail }))}
          title={`${cap.code} — deployment sequence`}
        />
      </section>

      {/* Deliverables + deployments */}
      <section className="container mx-auto px-6 pb-16 md:pb-20 grid lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7">
          <p className="label-accent">Deliverables</p>
          <ul className="mt-6 border-t border-border divide-y divide-border">
            {cap.deliverables.map((d) => (
              <li key={d} className="py-4 flex items-start gap-4 text-sm">
                <span className="mono text-[11px] text-accent mt-1">→</span>
                <span className="leading-relaxed">{d}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="lg:col-span-5">
          <p className="label-accent">Projects</p>
          <ul className="mt-6 border-t border-border divide-y divide-border">
            {cap.deployments.map((d) => (
              <li key={d} className="py-4 font-display text-lg">
                {d}
              </li>
            ))}
          </ul>
          <Link to="/projects" className="link-underline mt-6">
            All deployments
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* Other modules */}
      <section className="container mx-auto px-6 pb-16">
        <div className="rule mb-8" />
        <p className="label-accent">Adjacent modules</p>
        <div className="mt-6 border-t border-border">
          {others.map((c) => (
            <Link
              key={c.slug}
              to={`/capabilities/${c.slug}`}
              className="group grid md:grid-cols-12 gap-3 md:gap-8 py-6 border-b border-border hover:bg-muted/60 transition-colors"
            >
              <span className="md:col-span-2 mono text-[11px] tracking-[0.16em] text-accent">
                {c.code}
              </span>
              <h3 className="md:col-span-4 font-display text-xl">{c.name}</h3>
              <p className="md:col-span-5 text-sm text-muted-foreground leading-relaxed">
                {c.short}
              </p>
              <span className="md:col-span-1 flex md:justify-end">
                <ArrowUpRight className="w-5 h-5 text-muted-foreground group-hover:text-accent transition-colors" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="container mx-auto px-6 pb-4">
        <div className="border border-border p-10 md:p-16 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-3 max-w-xl">
            <h2 className="font-display text-3xl md:text-4xl">
              Deploy {cap.name.toLowerCase()} on your project
            </h2>
            <p className="text-muted-foreground text-sm leading-relaxed">
              Send scope, schedule, and site constraints. You get tolerances,
              platform stack, and a deliverable list before anyone mobilizes.
            </p>
          </div>
          <Link to="/contact" className="btn-solid shrink-0">
            Request deployment
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </SiteLayout>
  );
};

export default CapabilityDetail;
