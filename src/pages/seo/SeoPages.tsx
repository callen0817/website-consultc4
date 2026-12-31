import { ServiceSample } from "@/pages/v2/ProjectExplorer";
import lodDiagram from "@/assets/bim-lod-progression.png.asset.json";
import { useEffect } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import V2Layout, { V2Cta } from "@/components/v2/V2Layout";
import ArtificialVisionPartner from "@/components/v2/ArtificialVisionPartner";
import { captureAttribution, trackEvent } from "@/lib/funnel";
import { deployments } from "@/data/deployments";
import {
  SERVICES, REMOTE, LOCATIONS, CASE_STUDIES, RESOURCES, PHYSICAL_NOTE, SITE, CONTENT_UPDATED,
  labelFor, type ServiceContent,
} from "@/seo/content";
import { IMAGES } from "@/seo/images";
import { JsonLd, SeoMeta, breadcrumb, provider } from "@/seo/Seo";

/* ------------------------------------------------------------ primitives */

const useLanding = (variant: string) =>
  useEffect(() => {
    captureAttribution({ landingVariant: variant });
    trackEvent("landing_viewed", { payload: { page: variant } });
  }, [variant]);

export const Crumbs = ({ items }: { items: { name: string; path: string }[] }) => (
  <nav aria-label="Breadcrumb" className="mono text-[11px] uppercase tracking-[0.16em] text-panel-muted">
    <ol className="flex flex-wrap gap-2">
      {items.map((it, i) => (
        <li key={it.path} className="flex gap-2">
          {i > 0 && <span aria-hidden>/</span>}
          {i === items.length - 1 ? <span aria-current="page">{it.name}</span> : <Link to={it.path} className="hover:text-panel-foreground">{it.name}</Link>}
        </li>
      ))}
    </ol>
  </nav>
);

const Hero = ({ eyebrow, h1, lede, crumbs, image, alt, quotePath }: { quotePath?: string; eyebrow: string; h1: string; lede: string; crumbs: { name: string; path: string }[]; image?: string; alt?: string }) => (
  <section className="border-b border-panel-border">
    <div className="mx-auto grid max-w-6xl gap-10 px-6 pb-16 pt-28 sm:pt-36 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <Crumbs items={crumbs} />
        <p className="mt-8 mono text-[11px] uppercase tracking-[0.2em] text-accent">{eyebrow}</p>
        <h1 className="mt-5 font-display text-4xl leading-[1.02] tracking-tight sm:text-6xl">{h1}</h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-panel-muted">{lede}</p>
        <div className="mt-10"><V2Cta to={quotePath} /></div>
      </div>
      {image && (
        <div className="lg:col-span-5">
          <img src={image} alt={alt ?? ""} width={1200} height={900} fetchPriority="high" decoding="async" className="aspect-[4/3] w-full object-cover opacity-80" />
        </div>
      )}
    </div>
  </section>
);

export const Block = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="border-b border-panel-border">
    <div className="mx-auto grid max-w-6xl gap-6 px-6 py-14 lg:grid-cols-12">
      <h2 className="font-display text-2xl tracking-tight sm:text-3xl lg:col-span-4">{title}</h2>
      <div className="text-panel-muted leading-relaxed lg:col-span-8">{children}</div>
    </div>
  </section>
);

export const List = ({ items }: { items: string[] }) => (
  <ul className="space-y-3">
    {items.map((i) => (
      <li key={i} className="flex gap-3"><span className="mt-2 h-1 w-3 shrink-0 bg-accent" aria-hidden />{i}</li>
    ))}
  </ul>
);

export const LinkGrid = ({ paths }: { paths: string[] }) => (
  <ul className="grid gap-px bg-panel-border sm:grid-cols-2">
    {paths.map((p) => (
      <li key={p} className="bg-panel">
        <Link to={p} className="flex items-center justify-between p-5 text-panel-foreground transition-colors hover:text-accent">
          {labelFor(p)} <span aria-hidden>→</span>
        </Link>
      </li>
    ))}
  </ul>
);

const WorkCards = ({ slugs, label = "Selected work" }: { slugs: string[]; label?: string }) => {
  const items = CASE_STUDIES.filter((c) => slugs.includes(c.slug));
  if (!items.length) return null;
  return (
    <Block title={label}>
      <div className="grid gap-px bg-panel-border sm:grid-cols-2">
        {items.map((c) => {
          const d = deployments.find((x) => x.id === c.deploymentId);
          return (
            <Link key={c.slug} to={c.path} className="group block bg-panel p-5">
              {d?.image && <img src={d.image} alt={d.alt ?? d.name} width={1200} height={900} loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover opacity-80 transition-opacity group-hover:opacity-100" />}
              <p className="mt-4 mono text-[11px] uppercase tracking-[0.14em]">{d?.sector}</p>
              <h3 className="mt-2 font-display text-xl tracking-tight text-panel-foreground">{d?.name}</h3>
              <p className="mt-2 text-sm">{d?.subtitle}</p>
            </Link>
          );
        })}
      </div>
    </Block>
  );
};

const Faqs = ({ faqs }: { faqs: { q: string; a: string }[] }) =>
  faqs.length ? (
    <Block title="FAQ">
      <dl className="space-y-8">
        {faqs.map((f) => (
          <div key={f.q}>
            <dt className="text-panel-foreground">{f.q}</dt>
            <dd className="mt-2">{f.a}</dd>
          </div>
        ))}
      </dl>
    </Block>
  ) : null;

const faqLd = (faqs: { q: string; a: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
});

const Closing = ({ text = "Tell C4 about the property. A few questions produce a capture plan and a preliminary estimate range." }: { text?: string }) => (
  <section>
    <div className="mx-auto max-w-6xl px-6 py-20">
      <h2 className="max-w-xl font-display text-3xl tracking-tight sm:text-4xl">Start with the property.</h2>
      <p className="mt-4 max-w-xl text-panel-muted">{text}</p>
      <div className="mt-8 flex flex-wrap items-center gap-6">
        <V2Cta />
        <Link to="/contact" className="mono text-[11px] uppercase tracking-[0.16em] text-panel-muted hover:text-panel-foreground">Contact C4</Link>
      </div>
    </div>
  </section>
);

/* ------------------------------------------------------------ services */

const ServiceView = ({ s }: { s: ServiceContent }) => {
  useLanding(s.slug);
  const parent = s.kind === "remote" ? { name: "Remote BIM", path: "/remote-bim" } : { name: "Services", path: "/services" };
  const crumbs = s.path === "/remote-bim" ? [{ name: "Home", path: "/" }, { name: s.name, path: s.path }] : [{ name: "Home", path: "/" }, parent, { name: s.name, path: s.path }];
  return (
    <V2Layout>
      <JsonLd
        data={[
          { "@context": "https://schema.org", "@type": "Service", name: s.name, serviceType: s.name, description: s.description, url: `${SITE}${s.path}`, provider, areaServed: s.kind === "remote" ? "Worldwide" : "United States" },
          breadcrumb(crumbs),
          ...(s.faqs.length ? [faqLd(s.faqs)] : []),
        ]}
      />
      <Hero quotePath={s.slug.includes("cad") ? "/contact?service=CAD" : "/scan?service="+(s.kind==="remote"?"model":s.slug)} eyebrow={s.eyebrow} h1={s.h1} lede={s.lede} crumbs={crumbs} image={IMAGES[s.image]} alt={s.imageAlt} />
      {!s.slug.includes("drone") && <ServiceSample />}
      <details className="border-y border-panel-border">
        <summary className="mx-auto max-w-6xl cursor-pointer px-6 py-8 text-xl">Scope, accuracy and deliverables</summary>
      <Block title="What it is"><p>{s.what}</p></Block>
      <Block title="When it's used"><List items={s.when} /></Block>
      <Block title="What C4 does"><List items={s.c4Does} /></Block>
      <Block title="Typical inputs"><List items={s.inputs} /></Block>
      <Block title="Typical deliverables"><List items={s.deliverables} /></Block>
      {s.accuracy && <Block title={s.accuracy.includes("LOD") ? "Accuracy and LOD" : "Accuracy"}><p>{s.accuracy}</p></Block>}
      <Block title="Project types"><List items={s.projectTypes} /></Block>
      </details>
      <WorkCards slugs={s.work} />
      <Block title="Related services"><LinkGrid paths={s.related} /></Block>
      <Faqs faqs={s.faqs} />
      <Closing text={s.kind === "remote" ? "Describe your dataset and deliverable. No site visit is needed when usable scan data is supplied." : undefined} />
    </V2Layout>
  );
};

export const ServicePage = () => {
  const { slug } = useParams();
  const s = SERVICES.find((x) => x.slug === slug);
  if (!s) return <Navigate to="/services" replace />;
  return <ServiceView s={s} />;
};

export const RemotePage = ({ slug }: { slug: string }) => <ServiceView s={REMOTE.find((x) => x.slug === slug)!} />;

export const ServicesIndex = () => {
  useLanding("services");
  const crumbs = [{ name: "Home", path: "/" }, { name: "Services", path: "/services" }];
  return (
    <V2Layout>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: "Reality capture and BIM services",
            url: `${SITE}/services`,
            description: "C4's reality capture and BIM services: 3D laser scanning, LiDAR, Scan-to-BIM, point cloud to BIM and CAD, Matterport, drone and existing conditions.",
          },
          breadcrumb(crumbs),
        ]}
      />
      <Hero eyebrow="Services" h1="Reality capture and BIM services" lede="On-site capture where C4 operates. Remote BIM and CAD production anywhere." crumbs={crumbs} />
      <ServiceSample />
      <section className="border-b border-panel-border">
        <div className="mx-auto max-w-6xl px-6 py-14">
          <h2 className="font-display text-2xl tracking-tight sm:text-3xl">Capture and modeling</h2>
          <div className="mt-8 grid gap-px bg-panel-border sm:grid-cols-2 lg:grid-cols-3">
            {SERVICES.filter((s) => s.slug !== "reality-capture").map((s) => (
              <Link key={s.slug} to={s.path} className="group block bg-panel">
                <img src={IMAGES[s.image]} alt={s.imageAlt} width={1200} height={900} loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover opacity-70 transition-opacity group-hover:opacity-100" />
                <div className="p-5">
                  <h3 className="font-display text-xl tracking-tight group-hover:text-accent">{s.name}</h3>
                  <p className="mt-2 text-sm text-panel-muted">{s.lede}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
      <Block title="Capture platforms">
        <p className="mb-6">
          For LiDAR scans and virtual tours, C4 deploys <strong className="font-normal text-panel-foreground">NavVis VLX</strong>, <strong className="font-normal text-panel-foreground">Matterport (Pro3)</strong> and <strong className="font-normal text-panel-foreground">AV scanAR M</strong> alongside terrestrial LiDAR and drone photogrammetry — matched to site size, access and deliverables.
        </p>
        <List
          items={[
            "NavVis VLX — wearable mobile LiDAR and panoramic virtual tours for large commercial floors, campuses and industrial facilities",
            "Matterport (Pro3) — navigable 3D virtual tours, visual progress records and schematic floor plans",
            "AV scanAR M — compact external RoboSense Airy LiDAR paired with iPhone/iPad and AV SLAM for agile field capture, also procurable through C4 as an SMSDC/NMSDC certified minority-owned authorized reseller",
            "Custom LiDAR solutions — tailored sensor configurations, mounting setups and capture workflows are possible for specialized requirements; inquire for more",
          ]}
        />
        <div className="mt-6 flex flex-wrap gap-6">
          <Link to="/contact?service=AV%20scanAR%20M%20Hardware" className="mono text-[11px] uppercase tracking-[0.16em] text-accent hover:text-panel-foreground">
            Inquire about AV scanAR M hardware →
          </Link>
          <Link to="/contact?service=Custom%20LiDAR%20Solutions" className="mono text-[11px] uppercase tracking-[0.16em] text-panel-foreground hover:text-accent">
            Inquire about custom LiDAR solutions →
          </Link>
        </div>
      </Block>
      <Block title="Programs">
        <p className="mb-6">Capture once, capture over time, or standardize capture across many properties.</p>
        <LinkGrid paths={["/services/progress-capture", "/services/portfolio-capture"]} />
      </Block>
      <Block title="Remote BIM and CAD">
        <p className="mb-6">Already have scan data? C4 works from supplied point clouds for customers worldwide — no site visit required.</p>
        <LinkGrid paths={REMOTE.map((r) => r.path)} />
      </Block>
      <Block title="Disciplines">
        <p className="mb-6">How these services fit C4's broader capabilities.</p>
        <Link to="/capabilities" className="text-panel-foreground underline underline-offset-4 hover:text-accent">Explore C4 capabilities</Link>
      </Block>
      <Closing />
    </V2Layout>
  );
};

/* ------------------------------------------------------------ locations */

export const LocationsIndex = () => {
  useLanding("locations");
  const crumbs = [{ name: "Home", path: "/" }, { name: "Locations", path: "/locations" }];
  return (
    <V2Layout>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: "Service Areas: Where C4 Captures On Site",
            url: `${SITE}/locations`,
            description: "Markets where C4 provides on-site reality capture — Washington DC, New York, Miami, Atlanta, Houston and Los Angeles — plus remote BIM worldwide.",
          },
          breadcrumb(crumbs),
        ]}
      />
      <Hero eyebrow="Service areas" h1="Where C4 captures on site" lede="C4 provides physical capture in the markets below, and remote BIM/CAD production for customers anywhere." crumbs={crumbs} />
      <Block title="Markets C4 serves"><LinkGrid paths={LOCATIONS.map((l) => l.path)} /></Block>
      <Block title="Outside these areas?">
        <p className="mb-6">If your property is elsewhere and you already have scan data, C4 can produce BIM and CAD remotely.</p>
        <LinkGrid paths={["/remote-bim", "/remote-point-cloud-to-bim"]} />
      </Block>
      <Closing />
    </V2Layout>
  );
};

export const LocationPage = () => {
  const { slug } = useParams();
  const l = LOCATIONS.find((x) => x.slug === slug);
  useLanding(`location-${slug}`);
  if (!l) return <Navigate to="/locations" replace />;
  const crumbs = [{ name: "Home", path: "/" }, { name: "Locations", path: "/locations" }, { name: l.city, path: l.path }];
  return (
    <V2Layout>
      <JsonLd
        data={[
          { "@context": "https://schema.org", "@type": "Service", name: `Reality capture and Scan-to-BIM in ${l.city}`, serviceType: "3D laser scanning and Scan-to-BIM", url: `${SITE}${l.path}`, provider, areaServed: { "@type": "Place", name: l.serviceArea } },
          breadcrumb(crumbs),
        ]}
      />
      <Hero eyebrow={l.city} h1={l.h1} lede={l.intro} crumbs={crumbs} />
      <Block title="Service area"><p>C4 serves {l.serviceArea}. C4 does not operate a public office in this market; work is scheduled per project.</p></Block>
      <Block title="Physical capture"><p>{PHYSICAL_NOTE}</p></Block>
      <Block title={`Services in ${l.city}`}><LinkGrid paths={l.services} /></Block>
      <Block title="Common project types"><List items={l.projectTypes} /></Block>
      <Block title="Remote BIM"><p className="mb-6">If the building has already been scanned, C4 can model it remotely without scheduling a visit.</p><LinkGrid paths={["/remote-bim", "/services/scan-to-bim"]} /></Block>
      <WorkCards slugs={l.work} label="Related work" />
      <Block title="Multiple properties?">
        <p className="mb-6">C4 can coordinate standardized capture across locations in several markets, with remote BIM and CAD production for all of them.</p>
        <LinkGrid paths={["/services/portfolio-capture", "/services/progress-capture"]} />
      </Block>
      <Closing />
    </V2Layout>
  );
};

/* ------------------------------------------------------------ case studies */

export const ProjectPage = () => {
  const { slug } = useParams();
  const c = CASE_STUDIES.find((x) => x.slug === slug);
  const d = c && deployments.find((x) => x.id === c.deploymentId);
  useLanding(`project-${slug}`);
  if (!c || !d) return <Navigate to="/work" replace />;
  const crumbs = [{ name: "Home", path: "/" }, { name: "Work", path: "/work" }, { name: d.name, path: c.path }];
  return (
    <V2Layout>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "CreativeWork",
            name: c.h1,
            headline: c.h1,
            description: c.description,
            url: `${SITE}${c.path}`,
            author: provider,
            publisher: provider,
          },
          breadcrumb(crumbs),
        ]}
      />
      <Hero eyebrow={d.sector} h1={c.h1} lede={d.subtitle ?? ""} crumbs={crumbs} image={d.image} alt={d.alt} />
      {c.location && <Block title="Location"><p>{c.location}</p></Block>}
      {d.challenge && <Block title="Challenge"><p>{d.challenge}</p></Block>}
      <Block title="Capture approach"><List items={c.approach} />{d.stack && <p className="mt-6 mono text-[11px] uppercase tracking-[0.14em]">{d.stack}</p>}</Block>
      <Block title="Deliverables"><List items={c.deliverables} /></Block>
      {d.outcome && <Block title="Outcome"><p>{d.outcome}</p></Block>}
      <Block title="Services used"><LinkGrid paths={c.services} /></Block>
      <Closing />
    </V2Layout>
  );
};

/* ------------------------------------------------------------ resources */

export const ResourcesIndex = () => {
  useLanding("resources");
  const crumbs = [{ name: "Home", path: "/" }, { name: "Resources", path: "/resources" }];
  return (
    <V2Layout>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: "Resources: Scan-to-BIM & Laser Scanning Guides",
            url: `${SITE}/resources`,
            description: "Practical guides on Scan-to-BIM, laser scanning accuracy, point-cloud file formats, LOD and choosing capture methods.",
          },
          breadcrumb(crumbs),
        ]}
      />
      <Hero eyebrow="Resources" h1="Scan-to-BIM and laser scanning guides" lede="Short, practical answers to the questions teams ask before a capture or modeling project." crumbs={crumbs} />
      <section className="mx-auto max-w-6xl px-6 py-14">
        <ul className="border-t border-panel-border">
          {RESOURCES.map((a) => (
            <li key={a.slug} className="border-b border-panel-border">
              <Link to={a.path} className="group grid gap-2 py-8 sm:grid-cols-12">
                <h2 className="font-display text-2xl tracking-tight group-hover:text-accent sm:col-span-6">{a.h1}</h2>
                <p className="text-panel-muted sm:col-span-6">{a.summary}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <ArtificialVisionPartner />
      <Closing />
    </V2Layout>
  );
};

export const ResourcePage = () => {
  const { slug } = useParams();
  const a = RESOURCES.find((x) => x.slug === slug);
  useLanding(`resource-${slug}`);
  if (!a) return <Navigate to="/resources" replace />;
  const crumbs = [{ name: "Home", path: "/" }, { name: "Resources", path: "/resources" }, { name: a.h1, path: a.path }];
  return (
    <V2Layout>
      <JsonLd
        data={[
          { "@context": "https://schema.org", "@type": "Article", headline: a.h1, description: a.description, url: `${SITE}${a.path}`, mainEntityOfPage: `${SITE}${a.path}`, author: provider, publisher: provider, dateModified: CONTENT_UPDATED },
          breadcrumb(crumbs),
        ]}
      />
      <article>
        <header className="border-b border-panel-border">
          <div className="mx-auto max-w-3xl px-6 pb-14 pt-28 sm:pt-36">
            <Crumbs items={crumbs} />
            <h1 className="mt-8 font-display text-4xl leading-[1.05] tracking-tight sm:text-5xl">{a.h1}</h1>
            <p className="mt-6 text-lg leading-relaxed text-panel-muted">{a.summary}</p>
          </div>
        </header>
        <div className="mx-auto max-w-3xl px-6 py-10">
          {a.sections.map((s) => (
            <section key={s.h} className="py-6">
              <h2 className="font-display text-2xl tracking-tight">{s.h}</h2>
              {s.image && <img src={lodDiagram.url} alt={s.image.alt} loading="lazy" className="mt-6 w-full border border-panel-border" />}
              {s.p.map((p) => <p key={p} className="mt-4 leading-relaxed text-panel-muted">{p}</p>)}
            </section>
          ))}
          <section className="mt-6 border-t border-panel-border pt-8">
            <h2 className="mono text-[11px] uppercase tracking-[0.16em]">Related</h2>
            <div className="mt-4"><LinkGrid paths={a.related} /></div>
          </section>
        </div>
      </article>
      <Closing />
    </V2Layout>
  );
};

/* ------------------------------------------------------------ 404 */

export const BrandedNotFound = () => (
  <V2Layout>
    <SeoMeta
      title="Page not found | C4 Consulting"
      description="The requested page could not be found on consultc4.com. Explore C4 Consulting's reality capture, 3D laser scanning and Scan-to-BIM services."
      noindex
    />
    <section className="mx-auto max-w-3xl px-6 pb-24 pt-36">
      <p className="mono text-[11px] uppercase tracking-[0.2em] text-accent">404</p>
      <h1 className="mt-5 font-display text-4xl tracking-tight sm:text-6xl">This page isn't here.</h1>
      <p className="mt-6 text-lg text-panel-muted">The address may have changed. These are good places to continue:</p>
      <div className="mt-10"><LinkGrid paths={["/services", "/services/scan-to-bim", "/remote-bim", "/locations", "/work", "/contact"]} /></div>
    </section>
  </V2Layout>
);
