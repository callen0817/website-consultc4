import { Link } from "react-router-dom";
import V2Layout, { V2Cta } from "@/components/v2/V2Layout";
import { deployments } from "@/data/deployments";
import { CASE_STUDIES, SITE } from "@/seo/content";
import { JsonLd, breadcrumb } from "@/seo/Seo";

const logoToken = import.meta.env.VITE_LOVABLE_CONNECTOR_LOGO_DEV_API_KEY;
const crumbs = [{ name: "Home", path: "/" }, { name: "Selected work", path: "/work" }];

const V2Work = () => (
  <V2Layout>
    <JsonLd
      data={[
        {
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Selected Work: Reality Capture & BIM Projects",
          url: `${SITE}/work`,
          description: "Selected C4 projects: Fisher Island, Woodward Camp, Bel Air Bay Club, Shattuck Hospital and national retail reality capture and BIM programs.",
        },
        breadcrumb(crumbs),
      ]}
    />

    <section className="border-b border-panel-border">
      <div className="mx-auto max-w-6xl px-6 pb-16 pt-32 sm:pt-40">
        <p className="mono text-[11px] uppercase tracking-[0.2em] text-accent">Selected work</p>
        <h1 className="mt-6 max-w-2xl font-display text-4xl leading-[1.02] tracking-tight sm:text-6xl">
          From reality to deliverable
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-panel-muted">
          Each entry describes the environment, what was captured, the platform stack, and the
          result. Client names are withheld where confidentiality applies.
        </p>
      </div>
    </section>

    <section className="mx-auto max-w-6xl px-6">
      {deployments.map((d) => {
        const study = CASE_STUDIES.find((c) => c.deploymentId === d.id);
        return (
        <article key={d.id} className="grid gap-10 border-b border-panel-border py-16 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-5">
            {d.image && (
              <img
                src={d.image}
                alt={d.alt ?? `${d.name} documentation`}
                width={1200}
                height={900}
                loading="lazy"
                decoding="async"
                className="aspect-[4/3] w-full object-cover opacity-85"
              />
            )}
            <ul className="mt-5 flex flex-wrap gap-2">
              {d.modules.map((m) => (
                <li
                  key={m}
                  className="mono border border-panel-border px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] text-panel-muted"
                >
                  {m}
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-7 lg:col-span-7">
            <div className="space-y-3">
              <div className="flex items-center gap-4">
                <span className="mono text-[11px] tracking-[0.16em] text-accent">{d.id}</span>
                <span className="mono text-[11px] uppercase tracking-[0.14em] text-panel-muted">{d.sector}</span>
              </div>
              <h2 className="font-display text-3xl leading-tight tracking-tight sm:text-4xl">{d.name}</h2>
              {d.subtitle && <p className="text-panel-muted">{d.subtitle}</p>}
            </div>

            {d.clients ? (
              <ul className="grid grid-cols-2 gap-x-8 gap-y-6 border-t border-panel-border pt-8 sm:grid-cols-3">
                {d.clients.map((c) => (
                  <li key={c.domain} className="flex items-center">
                    {logoToken ? (
                      <img
                        src={`https://img.logo.dev/${c.domain}?token=${logoToken}&size=200&format=png&greyscale=true`}
                        alt={`${c.name} logo`}
                        width={120}
                        height={40}
                        loading="lazy"
                        className="h-9 w-auto object-contain opacity-70 invert"
                      />
                    ) : (
                      <span className="mono text-[12px] uppercase tracking-[0.16em] text-panel-muted">{c.name}</span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <dl className="divide-y divide-panel-border border-t border-panel-border">
                {[
                  { t: "Challenge", v: d.challenge },
                  { t: "Stack", v: d.stack },
                  { t: "Outcome", v: d.outcome },
                ].map((row) => (
                  <div key={row.t} className="grid gap-2 py-5 sm:grid-cols-4">
                    <dt className="mono text-[11px] uppercase tracking-[0.14em] text-panel-muted">{row.t}</dt>
                    <dd className="text-sm leading-relaxed sm:col-span-3">{row.v}</dd>
                  </div>
                ))}
              </dl>
            )}
            {study && (
              <Link
                to={study.path}
                className="inline-flex mono text-[11px] uppercase tracking-[0.16em] text-accent hover:text-panel-foreground"
              >
                Read case study →
              </Link>
            )}
          </div>
        </article>
        );
      })}
    </section>

    <section className="mx-auto max-w-6xl px-6 py-24">
      <div className="flex flex-col justify-between gap-8 border border-panel-border p-10 md:flex-row md:items-center md:p-16">
        <div className="max-w-xl space-y-3">
          <p className="mono text-[11px] uppercase tracking-[0.2em] text-accent">Reference set</p>
          <h2 className="font-display text-3xl tracking-tight sm:text-4xl">
            Want detail on a comparable project?
          </h2>
          <p className="text-sm leading-relaxed text-panel-muted">
            We share methodology, accuracy reporting, deliverable samples and references for work in
            the same environment class.
          </p>
        </div>
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <V2Cta label="Scan My Property" />
          <Link to="/contact" className="mono text-[11px] uppercase tracking-[0.16em] text-panel-muted hover:text-panel-foreground">
            Request references
          </Link>
        </div>
      </div>
    </section>
  </V2Layout>
);

export default V2Work;
