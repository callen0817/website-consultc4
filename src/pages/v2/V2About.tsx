import V2Layout, { V2Cta } from "@/components/v2/V2Layout";
import captureIndustrial from "@/assets/capture-industrial.jpg";
import { SITE } from "@/seo/content";
import { JsonLd, breadcrumb } from "@/seo/Seo";

const crumbs = [{ name: "Home", path: "/" }, { name: "About", path: "/about" }];

const record = [
  {
    label: "Founder",
    value:
      "Christopher Allen — construction technology executive, 15+ years leading BIM/VDC programs, reality capture initiatives, and digital transformation across complex projects.",
  },
  {
    label: "Certification",
    value:
      "SMSDC / NMSDC certified minority business enterprise. Qualifies for supplier diversity and government procurement requirements.",
  },
  {
    label: "Legal entity",
    value: "Creative Coordinated Construction Consulting, LLC (C4 Consulting).",
  },
  {
    label: "Artificial Vision",
    value:
      "C4 Consulting is the systems and implementation practice and an SMSDC / NMSDC certified minority-owned authorized reseller of Artificial Vision hardware and software — including AV scanAR M, AV Synthesis and AV Scan. Field deployments using NavVis VLX, Matterport and AV scanAR M keep C4 platform-agnostic while supporting supplier diversity procurement.",
  },
  {
    label: "Sectors",
    value:
      "Government, data centers, industrial, healthcare, hospitality, historic preservation, high-end residential, single-family residential, retail, educational, mixed-use entertainment facilities.",
  },
  {
    label: "Coverage",
    value:
      "New York City, Los Angeles, DMV, Houston, Miami, Orlando, Dallas, Las Vegas, London, Caribbean.",
  },
];

const V2About = () => (
  <V2Layout>
    <JsonLd
      data={[
        {
          "@context": "https://schema.org",
          "@type": "AboutPage",
          name: "About C4 Consulting",
          url: `${SITE}/about`,
          description: "About C4 Consulting (Creative Coordinated Construction Consulting LLC), a reality capture and BIM consultancy for the built environment.",
        },
        breadcrumb(crumbs),
      ]}
    />

    <section className="border-b border-panel-border">
      <div className="mx-auto grid max-w-6xl items-end gap-10 px-6 pb-16 pt-32 sm:pt-40 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <p className="mono text-[11px] uppercase tracking-[0.2em] text-accent">About</p>
          <h1 className="font-display text-4xl leading-[1.02] tracking-tight sm:text-6xl">
            A technology company that provides consulting
          </h1>
          <p className="max-w-xl text-lg leading-relaxed text-panel-muted">
            C4 Consulting was founded by Christopher Allen, a construction technology executive with
            15+ years experience leading BIM/VDC programs, reality capture initiatives, and digital
            transformation across complex projects.
          </p>
        </div>
        <div className="lg:col-span-5">
          <img
            src={captureIndustrial}
            alt="Industrial building systems with digital documentation overlay"
            width={1200}
            height={825}
            loading="lazy"
            decoding="async"
            className="aspect-[16/11] w-full object-cover opacity-80"
          />
        </div>
      </div>
    </section>

    <section className="mx-auto max-w-6xl px-6 py-20">
      <p className="mono text-[11px] uppercase tracking-[0.2em] text-accent">Record</p>
      <dl className="mt-8 divide-y divide-panel-border border-t border-panel-border">
        {record.map((r) => (
          <div key={r.label} className="grid gap-3 py-6 md:grid-cols-4">
            <dt className="mono text-[11px] uppercase tracking-[0.14em] text-panel-muted">{r.label}</dt>
            <dd className="max-w-3xl text-sm leading-relaxed md:col-span-3">{r.value}</dd>
          </div>
        ))}
      </dl>
    </section>

    <section className="mx-auto max-w-4xl px-6 pb-28 text-center">
      <h2 className="font-display text-3xl tracking-tight sm:text-5xl">
        Bring us the environment and the constraint.
      </h2>
      <div className="mt-10 flex justify-center">
        <V2Cta />
      </div>
    </section>
  </V2Layout>
);

export default V2About;
