import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import SiteLayout from "@/components/SiteLayout";
import PipelineDiagram from "@/components/PipelineDiagram";
import { capabilities } from "@/data/capabilities";
import heroPointcloud from "@/assets/hero-pointcloud.jpg";
import showcaseBim from "@/assets/showcase-bim.jpg";
import showcaseDrone from "@/assets/showcase-drone.jpg";
import serviceDocumentation from "@/assets/service-documentation.jpg";

const stack = [
  { label: "Reality Capture", detail: "LiDAR, SLAM, and photogrammetric capture under survey control." },
  { label: "Spatial Data", detail: "Registered point clouds, meshes, and verified geometry." },
  { label: "BIM Intelligence", detail: "Structured models carrying operational, not decorative, data." },
  { label: "Construction Decisions", detail: "Coordination, cost, and field decisions made on measured fact." },
];

const transform = [
  { label: "Physical Building", detail: "Existing structure, systems, and site as they actually are." },
  { label: "Scan Data", detail: "Millimeter-scale spatial record captured in a single pass." },
  { label: "Model", detail: "Classified geometry with declared tolerance and LOD." },
  { label: "Analytics", detail: "Dashboards, quantities, and asset data teams act on." },
];

const metrics = [
  { value: "15+ yrs", label: "BIM/VDC & reality capture leadership" },
  { value: "5 modules", label: "Deployable capability platform" },
  { value: "SMSDC", label: "Certified minority business enterprise" },
  { value: "11 markets", label: "DMV to Caribbean coverage" },
];

const Index = () => {
  return (
    <SiteLayout>
      <Helmet>
        <title>C4 Consulting — Construction Intelligence Infrastructure</title>
        <meta
          name="description"
          content="C4 Consulting connects reality capture, BIM, digital twins, and automation into intelligent workflows for the built environment. LiDAR, Matterport, BIM/VDC, and construction data systems."
        />
        <link rel="canonical" href="https://scanar.lovable.app/" />
        <meta property="og:title" content="C4 Consulting — Construction Intelligence Infrastructure" />
        <meta
          property="og:description"
          content="Reality capture, BIM intelligence, digital twins, and construction automation as deployable systems."
        />
        <meta property="og:url" content="https://scanar.lovable.app/" />
      </Helmet>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border">
        <div className="absolute inset-0 grid-field opacity-60 pointer-events-none" aria-hidden="true" />
        <div className="relative container mx-auto px-6 pt-20 pb-16 md:pt-28">
          <div className="grid lg:grid-cols-12 gap-12 items-end">
            <div className="lg:col-span-7 space-y-8">
              <p className="label-accent">C4.SYSTEM — Built Environment Intelligence</p>
              <h1 className="font-display text-[2.75rem] md:text-6xl lg:text-[4.5rem] leading-[0.98]">
                Construction Intelligence Infrastructure
              </h1>
              <p className="text-lg md:text-xl text-muted-foreground max-w-2xl leading-relaxed">
                C4 Consulting connects reality capture, BIM, digital twins, and
                automation into intelligent workflows for the built environment.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link to="/capabilities" className="btn-solid">
                  Explore Capabilities
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link to="/projects" className="btn-outline">
                  View Projects
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 grid grid-cols-2 gap-px bg-border">
              <img
                src={heroPointcloud}
                alt="Registered LiDAR point cloud of a building interior"
                className="w-full aspect-square object-cover"
                loading="eager"
              />
              <img
                src={showcaseBim}
                alt="Coordinated federated BIM model"
                className="w-full aspect-square object-cover"
                loading="eager"
              />
              <img
                src={showcaseDrone}
                alt="Aerial photogrammetric capture of an active project site"
                className="w-full aspect-square object-cover"
                loading="lazy"
              />
              <img
                src={serviceDocumentation}
                alt="Extracted construction documentation set"
                className="w-full aspect-square object-cover"
                loading="lazy"
              />
            </div>
          </div>

          <div className="mt-14">
            <PipelineDiagram nodes={stack} title="Signal path — capture to decision" />
          </div>
        </div>
      </section>

      {/* Metrics strip */}
      <section className="border-b border-border bg-muted/50">
        <div className="container mx-auto px-6 grid sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border">
          {metrics.map((m) => (
            <div key={m.label} className="py-8 sm:px-6 first:sm:pl-0 last:sm:pr-0">
              <p className="font-display text-3xl">{m.value}</p>
              <p className="label mt-2 leading-relaxed normal-case tracking-[0.06em]">
                {m.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 1 — physical to digital */}
      <section className="bg-panel text-panel-foreground">
        <div className="container mx-auto px-6 py-20 md:py-28 space-y-12">
          <div className="grid lg:grid-cols-12 gap-10">
            <div className="lg:col-span-5">
              <p className="label-accent">01 / Transformation</p>
              <h2 className="font-display text-3xl md:text-5xl mt-4 leading-[1.05]">
                From Physical Reality to Digital Intelligence
              </h2>
            </div>
            <div className="lg:col-span-7 space-y-5 text-panel-muted leading-relaxed max-w-2xl">
              <p>
                Buildings create enormous amounts of information — geometry,
                systems, sequence, cost, condition. Most of it is captured once,
                stored badly, and never used again.
              </p>
              <p>
                C4 captures that information at source, structures it against a
                defined schema, and transforms it into digital systems your teams
                operate on daily. The output is not a report. It is
                infrastructure.
              </p>
            </div>
          </div>

          <PipelineDiagram
            nodes={transform}
            variant="dark"
            title="Data transformation sequence"
          />
        </div>
      </section>

      {/* Capability platform */}
      <section className="container mx-auto px-6 py-20 md:py-28">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="space-y-4 max-w-2xl">
            <p className="label-accent">02 / Platform</p>
            <h2 className="font-display text-3xl md:text-5xl leading-[1.05]">
              Five modules. Deploy one or the whole stack.
            </h2>
          </div>
          <Link to="/capabilities" className="link-underline">
            All capabilities
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="mt-12 border-t border-border">
          {capabilities.map((c) => (
            <Link
              key={c.slug}
              to={`/capabilities/${c.slug}`}
              className="group grid md:grid-cols-12 gap-4 md:gap-8 py-7 border-b border-border hover:bg-muted/60 transition-colors"
            >
              <div className="md:col-span-2">
                <span className="mono text-[11px] tracking-[0.16em] text-accent">
                  {c.code}
                </span>
              </div>
              <div className="md:col-span-4">
                <h3 className="font-display text-2xl leading-tight">{c.name}</h3>
              </div>
              <div className="md:col-span-5 text-sm text-muted-foreground leading-relaxed">
                {c.short}
              </div>
              <div className="md:col-span-1 flex md:justify-end">
                <ArrowUpRight className="w-5 h-5 text-muted-foreground group-hover:text-accent transition-colors" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="container mx-auto px-6 pb-4">
        <div className="border border-border p-10 md:p-16 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-3 max-w-xl">
            <p className="label-accent">Deployment intake</p>
            <h2 className="font-display text-3xl md:text-4xl">
              Describe the environment. We will specify the system.
            </h2>
            <p className="text-muted-foreground text-sm leading-relaxed">
              Site conditions, schedule, and what the data has to support. You
              get a scoped capture, model, and automation plan — with tolerances
              and deliverables stated up front.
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

export default Index;
