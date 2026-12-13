import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import heroTransition from "@/assets/v2-hero-transition.jpg";
import captureInterior from "@/assets/capture-interior.jpg";
import captureBuilding from "@/assets/capture-building.jpg";
import captureFacade from "@/assets/capture-facade.jpg";
import captureRoof from "@/assets/capture-roof.jpg";
import captureSite from "@/assets/capture-site.jpg";
import captureLandscape from "@/assets/capture-landscape.jpg";
import captureInfrastructure from "@/assets/capture-infrastructure.jpg";
import captureIndustrial from "@/assets/capture-industrial.jpg";
import { captureAttribution, trackEvent } from "@/lib/funnel";
import { capabilities } from "@/data/capabilities";
import { deployments } from "@/data/deployments";
import V2Layout, { V2Cta } from "@/components/v2/V2Layout";
import ArtificialVisionPartner from "@/components/v2/ArtificialVisionPartner";
import { BRAND, CASE_STUDIES, SITE } from "@/seo/content";
import { JsonLd, provider } from "@/seo/Seo";

const captureables = [
  { label: "Interior", image: captureInterior, alt: "Building interior being laser scanned" },
  { label: "Building", image: captureBuilding, alt: "Whole commercial building exterior with measured overlay" },
  { label: "Facade", image: captureFacade, alt: "Ornate building facade documented flat-on" },
  { label: "Roof", image: captureRoof, alt: "Aerial view of a commercial roof with mechanical units" },
  { label: "Site", image: captureSite, alt: "Aerial view of an active construction site" },
  { label: "Landscape", image: captureLandscape, alt: "Aerial view of estate grounds and landscape" },
  { label: "Infrastructure", image: captureInfrastructure, alt: "Bridge and highway infrastructure at dusk" },
  { label: "Other", image: captureIndustrial, alt: "Industrial facility with dense pipe racks" },
];

const creatables = [
  "BIM",
  "CAD",
  "Floor Plans",
  "Point Clouds",
  "Virtual Tours",
  "Existing Conditions",
  "Progress Documentation",
  "Photogrammetry",
  "Other",
];

const chain = [
  { k: "Reality", v: "The building, space or site as it actually is." },
  { k: "Capture", v: "LiDAR scans and virtual tours with NavVis VLX, Matterport, AV scanAR M and drone photogrammetry." },
  { k: "Point Cloud", v: "A measured record you can stand inside." },
  { k: "CAD · BIM · Digital", v: "The deliverable your team actually works in." },
];

const captureDevices = [
  {
    code: "01",
    role: "Mobile LiDAR & Virtual Tours",
    name: "NavVis VLX",
    description:
      "Wearable mobile mapping for large commercial floors, campuses and industrial facilities — producing dense measured point clouds alongside panoramic navigable walkthroughs.",
    to: "/services/3d-laser-scanning",
    cta: "Explore 3D Laser Scanning",
  },
  {
    code: "02",
    role: "Virtual Tours & Visual Records",
    name: "Matterport",
    description:
      "Matterport Pro3 capture for immersive, browser-based 3D virtual tours, remote site familiarization, progress records and schematic floor plans.",
    to: "/services/matterport",
    cta: "Explore Matterport & Virtual Tours",
  },
  {
    code: "03",
    role: "Compact External LiDAR & SLAM",
    name: "AV scanAR M",
    description:
      "Compact RoboSense Airy LiDAR paired with iPhone or iPad and AV SLAM for agile handheld, hardhat, backpack or tripod LiDAR capture — deployed in the field and available through C4 as an authorized MBE reseller.",
    to: "/contact?service=AV%20scanAR%20M%20Hardware",
    cta: "Inquire about AV scanAR M",
  },
];

const featured = deployments.filter((d) => d.image).slice(0, 3);
const caseStudyPath = (deploymentId: string) =>
  CASE_STUDIES.find((c) => c.deploymentId === deploymentId)?.path ?? "/work";

const V2Home = () => {
  useEffect(() => {
    captureAttribution({ landingVariant: "home" });
    trackEvent("landing_viewed");
  }, []);

  return (
    <V2Layout>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: BRAND,
          url: `${SITE}/`,
          publisher: provider,
        }}
      />

      {/* HERO */}
      <section className="relative flex min-h-[100svh] items-end overflow-hidden">
        <img
          src={heroTransition}
          alt="A building interior dissolving into a LiDAR point cloud"
          width={1920}
          height={1088}
          className="absolute inset-0 h-full w-full object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-panel via-panel/60 to-panel/20" aria-hidden />
        <div className="relative mx-auto w-full max-w-6xl px-6 pb-20 pt-32">
          <p className="mono text-[11px] uppercase tracking-[0.24em] text-accent">C4 Consulting · Reality capture · 3D laser scanning · Scan-to-BIM</p>
          <h1 className="mt-6 font-display text-[3.25rem] leading-[0.95] tracking-tight sm:text-7xl lg:text-8xl">
            Capture reality.
          </h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-panel-muted sm:text-xl">
            Turn buildings, spaces and sites into accurate digital information.
          </p>
          <div className="mt-10 flex flex-col items-start gap-5 sm:flex-row sm:items-center">
            <V2Cta />
            <a href="#reality" className="mono text-[11px] uppercase tracking-[0.18em] text-panel-muted hover:text-panel-foreground">
              Explore C4
            </a>
          </div>
          <p className="mt-5 text-sm text-panel-muted">
            A few questions. A capture plan and estimate range in about a minute.
          </p>
        </div>
      </section>

      {/* REALITY → DATA → MODEL */}
      <section id="reality" className="border-t border-panel-border">
        <div className="mx-auto max-w-6xl px-6 py-24 sm:py-32">
          <h2 className="max-w-xl font-display text-3xl leading-tight tracking-tight sm:text-5xl">
            From physical space to usable data.
          </h2>
          <ol className="mt-16 space-y-px">
            {chain.map((s, i) => (
              <li
                key={s.k}
                className="group grid gap-2 border-t border-panel-border py-8 transition-colors hover:bg-panel-elevated sm:grid-cols-12 sm:gap-8"
              >
                <span className="mono text-[11px] tracking-[0.2em] text-accent sm:col-span-2">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="font-display text-2xl tracking-tight sm:col-span-4 sm:text-3xl">{s.k}</span>
                <span className="text-sm leading-relaxed text-panel-muted sm:col-span-6">{s.v}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* WHAT CAN C4 CAPTURE */}
      <section id="capture" className="border-t border-panel-border bg-panel-elevated">
        <div className="mx-auto max-w-6xl px-6 py-24 sm:py-32">
          <h2 className="font-display text-3xl tracking-tight sm:text-5xl">What can C4 capture?</h2>
          <div className="mt-12 grid grid-cols-1 gap-px bg-panel-border sm:grid-cols-2 lg:grid-cols-4">
            {captureables.map((c) => (
              <Link
                key={c.label}
                to="/scan"
                onClick={() => trackEvent("cta_clicked", { payload: { card: c.label, section: "capture" } })}
                className="group relative block aspect-[4/3] overflow-hidden bg-panel"
              >
                <img
                  src={c.image}
                  alt={c.alt}
                  width={1024}
                  height={768}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover opacity-70 transition-all duration-500 group-hover:scale-[1.04] group-hover:opacity-90"
                />
                <span className="absolute inset-0 bg-gradient-to-t from-panel via-panel/30 to-transparent" aria-hidden />
                <span className="absolute inset-x-0 bottom-0 flex items-end p-5 text-lg tracking-tight transition-colors group-hover:text-accent">
                  {c.label}
                </span>
              </Link>
            ))}
          </div>

          <h2 className="mt-24 font-display text-3xl tracking-tight sm:text-5xl">What can C4 create?</h2>
          <div className="mt-12 flex flex-wrap gap-3">
            {creatables.map((c) => (
              <Link
                key={c}
                to="/scan"
                onClick={() => trackEvent("cta_clicked", { payload: { card: c, section: "create" } })}
                className="rounded-full border border-panel-border px-6 py-3 text-sm tracking-tight transition-colors duration-300 hover:border-accent hover:text-accent"
              >
                {c}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* SELECTED WORK */}
      <section className="border-t border-panel-border">
        <div className="mx-auto max-w-6xl px-6 py-24 sm:py-32">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="mono text-[11px] uppercase tracking-[0.2em] text-accent">Selected work</p>
              <h2 className="mt-5 max-w-xl font-display text-3xl leading-tight tracking-tight sm:text-5xl">
                From reality to deliverable.
              </h2>
            </div>
            <Link to="/work" className="mono text-[11px] uppercase tracking-[0.16em] text-panel-muted hover:text-panel-foreground">
              All selected work →
            </Link>
          </div>

          <div className="mt-14 grid gap-px bg-panel-border sm:grid-cols-3">
            {featured.map((d) => (
              <Link key={d.id} to={caseStudyPath(d.id)} className="group block bg-panel p-5">
                <img
                  src={d.image}
                  alt={d.alt ?? `${d.name} documentation`}
                  width={1200}
                  height={900}
                  loading="lazy"
                  decoding="async"
                  className="aspect-[4/3] w-full object-cover opacity-80 transition-opacity duration-500 group-hover:opacity-100"
                />
                <p className="mt-5 mono text-[11px] uppercase tracking-[0.14em] text-panel-muted">{d.sector}</p>
                <h3 className="mt-2 font-display text-2xl tracking-tight">{d.name}</h3>
                <p className="mt-3 text-sm leading-relaxed text-panel-muted">{d.subtitle}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* CAPABILITIES */}
      <section className="border-t border-panel-border bg-panel-elevated">
        <div className="mx-auto max-w-6xl px-6 py-24 sm:py-32">
          <p className="mono text-[11px] uppercase tracking-[0.2em] text-accent">Capabilities</p>
          <h2 className="mt-5 max-w-xl font-display text-3xl leading-tight tracking-tight sm:text-5xl">
            What C4 does beyond the scan.
          </h2>
          <ul className="mt-14 space-y-px">
            {capabilities.map((c) => (
              <li key={c.slug}>
                <Link
                  to={`/capabilities/${c.slug}`}
                  className="grid gap-2 border-t border-panel-border py-7 transition-colors hover:bg-panel sm:grid-cols-12 sm:gap-8"
                >
                  <span className="mono text-[11px] tracking-[0.18em] text-accent sm:col-span-2">{c.code}</span>
                  <span className="font-display text-2xl tracking-tight sm:col-span-4">{c.name}</span>
                  <span className="text-sm leading-relaxed text-panel-muted sm:col-span-6">{c.short}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Link
            to="/capabilities"
            className="mt-10 inline-flex items-center gap-2 mono text-[11px] uppercase tracking-[0.16em] text-panel-muted hover:text-panel-foreground"
          >
            All capabilities <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>

      {/* ENGAGEMENT MODELS */}
      <section className="border-t border-panel-border">
        <div className="mx-auto max-w-6xl px-6 py-24 sm:py-32">
          <h2 className="max-w-2xl font-display text-3xl leading-tight tracking-tight sm:text-5xl">
            Capture once. Capture over time. Capture everywhere.
          </h2>
          <div className="mt-14 grid gap-px bg-panel-border sm:grid-cols-3">
            {[
              { k: "Project Capture", v: "Document a single property, building or site.", to: "/scan", cta: "Start a project" },
              { k: "Progress Capture", v: "Create a consistent digital record as the project changes.", to: "/services/progress-capture", cta: "Explore Progress Capture" },
              { k: "Portfolio Capture", v: "Standardize reality capture across multiple properties and markets.", to: "/services/portfolio-capture", cta: "Explore Portfolio Capture" },
            ].map((m, i) => (
              <Link
                key={m.k}
                to={m.to}
                onClick={() => trackEvent("cta_clicked", { payload: { card: m.k, section: "engagement" } })}
                className="group flex flex-col bg-panel p-7 transition-colors hover:bg-panel-elevated"
              >
                <span className="mono text-[11px] tracking-[0.2em] text-accent">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-6 font-display text-2xl tracking-tight">{m.k}</h3>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-panel-muted">{m.v}</p>
                <span className="mt-8 inline-flex items-center gap-2 mono text-[11px] uppercase tracking-[0.16em] text-panel-muted group-hover:text-accent">
                  {m.cta} <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* CAPTURE DEVICES */}
      <section id="devices" className="border-t border-panel-border bg-panel-elevated">
        <div className="mx-auto max-w-6xl px-6 py-24 sm:py-32">
          <p className="mono text-[11px] uppercase tracking-[0.2em] text-accent">LiDAR &amp; virtual tour platforms</p>
          <h2 className="mt-5 max-w-2xl font-display text-3xl leading-tight tracking-tight sm:text-5xl">
            Devices we deploy in the field.
          </h2>
          <p className="mt-5 max-w-2xl text-sm leading-relaxed text-panel-muted">
            C4 captures LiDAR scans and virtual tours using NavVis VLX, Matterport and AV scanAR M —
            matching the platform to your building&apos;s size, access, tolerance and deliverables.
          </p>
          <div className="mt-14 grid gap-px bg-panel-border md:grid-cols-3">
            {captureDevices.map((d) => (
              <Link
                key={d.name}
                to={d.to}
                onClick={() => trackEvent("cta_clicked", { payload: { card: d.name, section: "devices" } })}
                className="group flex flex-col bg-panel p-7 transition-colors hover:bg-panel-elevated"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="mono text-[11px] tracking-[0.2em] text-accent">{d.code}</span>
                  <span className="mono text-[10px] uppercase tracking-[0.14em] text-panel-muted">{d.role}</span>
                </div>
                <h3 className="mt-6 font-display text-2xl tracking-tight">{d.name}</h3>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-panel-muted">{d.description}</p>
                <span className="mt-8 inline-flex items-center gap-2 mono text-[11px] uppercase tracking-[0.16em] text-panel-muted group-hover:text-accent">
                  {d.cta} <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
          </div>
          <div className="mt-6 flex flex-col justify-between gap-4 border border-panel-border bg-panel px-7 py-5 sm:flex-row sm:items-center">
            <p className="text-sm leading-relaxed text-panel-muted">
              <span className="text-panel-foreground">Need something specialized?</span> Custom LiDAR solutions are possible for unique site constraints, sensor integrations and hardware workflows.
            </p>
            <Link
              to="/contact?service=Custom%20LiDAR%20Solutions"
              onClick={() => trackEvent("cta_clicked", { payload: { card: "Custom LiDAR Solutions", section: "devices" } })}
              className="inline-flex shrink-0 items-center gap-2 mono text-[11px] uppercase tracking-[0.16em] text-accent hover:text-panel-foreground transition-colors"
            >
              Inquire for more <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* ONE REQUEST */}
      <section className="border-t border-panel-border">
        <div className="mx-auto max-w-4xl px-6 py-28 text-center sm:py-40">
          <h2 className="font-display text-3xl leading-tight tracking-tight sm:text-6xl">
            You don't need to know which scanner you need.
          </h2>
          <p className="mx-auto mt-6 max-w-lg text-lg text-panel-muted">
            Tell us about the project. C4 will suggest the capture plan.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-5 sm:flex-row">
            <V2Cta label="Build My Capture Plan" />
            <Link to="/contact" className="mono text-[11px] uppercase tracking-[0.18em] text-panel-muted hover:text-panel-foreground">
              Or just talk to C4
            </Link>
          </div>
        </div>
      </section>

      {/* WORLDWIDE */}
      <section className="border-t border-panel-border bg-panel-elevated">
        <div className="mx-auto max-w-6xl px-6 py-24 sm:py-32">
          <p className="mono text-[11px] uppercase tracking-[0.2em] text-accent">Worldwide</p>
          <h2 className="mt-6 max-w-2xl font-display text-3xl leading-tight tracking-tight sm:text-5xl">
            Projects anywhere. Capture resources matched to the location.
          </h2>
          <p className="mt-6 max-w-xl text-sm leading-relaxed text-panel-muted">
            C4 coordinates the right capture resources for each project and location, then handles
            registration, modeling and delivery. Established coverage includes Miami, New York City,
            Atlanta, Houston and Los Angeles.
          </p>
        </div>
      </section>

      <ArtificialVisionPartner />

      {/* FINAL CTA */}
      <section className="border-t border-panel-border">
        <div className="mx-auto max-w-4xl px-6 py-28 text-center sm:py-36">
          <h2 className="font-display text-4xl tracking-tight sm:text-6xl">Have a space in mind?</h2>
          <div className="mt-10 flex justify-center">
            <V2Cta />
          </div>
        </div>
      </section>
    </V2Layout>
  );
};

export default V2Home;
