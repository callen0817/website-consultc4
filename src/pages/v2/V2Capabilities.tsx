import { Link } from "react-router-dom";
import V2Layout, { V2Cta } from "@/components/v2/V2Layout";
import { capabilities } from "@/data/capabilities";
import { SITE } from "@/seo/content";
import { JsonLd, breadcrumb } from "@/seo/Seo";

const crumbs = [{ name: "Home", path: "/" }, { name: "Capabilities", path: "/capabilities" }];

const V2Capabilities = () => (
  <V2Layout>
    <JsonLd
      data={[
        {
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Capabilities: Reality Capture, BIM & Digital Twins",
          url: `${SITE}/capabilities`,
          description: "C4's five disciplines: reality capture, BIM intelligence, digital twins, construction automation and technology strategy.",
        },
        breadcrumb(crumbs),
      ]}
    />

    <section className="border-b border-panel-border">
      <div className="mx-auto max-w-6xl px-6 pb-16 pt-32 sm:pt-40">
        <p className="mono text-[11px] uppercase tracking-[0.2em] text-accent">Capabilities</p>
        <h1 className="mt-6 max-w-2xl font-display text-4xl leading-[1.02] tracking-tight sm:text-6xl">
          Capture is the start, not the deliverable
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-panel-muted">
          Five capability sets, deployed individually or as a full pipeline from field capture to the
          model and data your team works in.
        </p>
      </div>
    </section>

    <section className="mx-auto max-w-6xl px-6">
      {capabilities.map((c) => (
        <article key={c.slug} className="grid gap-10 border-b border-panel-border py-16 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-5">
            <img
              src={c.image}
              alt={c.alt}
              width={1200}
              height={825}
              loading="lazy"
              decoding="async"
              className="aspect-[16/11] w-full object-cover opacity-85"
            />
          </div>
          <div className="space-y-6 lg:col-span-7">
            <div className="flex items-center gap-4">
              <span className="mono text-[11px] tracking-[0.16em] text-accent">{c.code}</span>
              <span className="mono text-[11px] uppercase tracking-[0.14em] text-panel-muted">
                {c.statement}
              </span>
            </div>
            <h2 className="font-display text-3xl leading-tight tracking-tight sm:text-4xl">{c.name}</h2>
            <p className="text-sm leading-relaxed text-panel-muted">{c.short}</p>
            <ul className="flex flex-wrap gap-2">
              {c.modules.map((m) => (
                <li
                  key={m}
                  className="mono border border-panel-border px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] text-panel-muted"
                >
                  {m}
                </li>
              ))}
            </ul>
            <div className="border-t border-panel-border pt-6">
              <p className="mono text-[11px] uppercase tracking-[0.14em] text-panel-muted">Deliverables</p>
              <ul className="mt-3 space-y-1.5 text-sm text-panel-muted">
                {c.deliverables.slice(0, 5).map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </div>
            <Link
              to={`/capabilities/${c.slug}`}
              className="inline-flex mono text-[11px] uppercase tracking-[0.16em] text-accent hover:text-panel-foreground"
            >
              Full detail →
            </Link>
          </div>
        </article>
      ))}
    </section>

    <section className="mx-auto max-w-4xl px-6 py-28 text-center">
      <h2 className="font-display text-3xl tracking-tight sm:text-5xl">Start with the space.</h2>
      <p className="mx-auto mt-6 max-w-lg text-panel-muted">
        Tell C4 what exists today and what the data has to support.
      </p>
      <div className="mt-10 flex justify-center">
        <V2Cta />
      </div>
    </section>
  </V2Layout>
);

export default V2Capabilities;
