import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowRight } from "lucide-react";
import SiteLayout from "@/components/SiteLayout";
import heroPointcloud from "@/assets/hero-pointcloud.jpg";
import showcaseBim from "@/assets/showcase-bim.jpg";
import showcaseDrone from "@/assets/showcase-drone.jpg";
import showcaseLidar from "@/assets/showcase-lidar.jpg";
import serviceDocumentation from "@/assets/service-documentation.jpg";
import serviceBimModel from "@/assets/service-bim-model.jpg";

const deployments = [
  {
    id: "DPL.01",
    sector: "Luxury Residential",
    name: "740 Park Avenue",
    subtitle: "Luxury residential digital documentation",
    challenge:
      "Complex existing conditions in a landmark cooperative with no reliable drawing set and millwork tolerances that left no room for assumption.",
    stack: "Terrestrial LiDAR + Scan-to-BIM + Revit documentation",
    modules: ["Reality Capture", "BIM Intelligence"],
    outcome:
      "Measured model accurate to the millwork; plans, sections, and elevations used directly for approvals and fabrication.",
    image: heroPointcloud,
    alt: "Point cloud documentation of a luxury residential interior",
  },
  {
    id: "DPL.02",
    sector: "Historic Preservation",
    name: "Woolworth Mansion",
    subtitle: "Non-contact measured record and digital twin",
    challenge:
      "Protected historic fabric required a precise dimensional record without contact or intervention on fragile surfaces.",
    stack: "LiDAR + photogrammetry + Matterport twin",
    modules: ["Reality Capture", "Digital Twins"],
    outcome:
      "Archival measured record and navigable spatial twin supporting preservation review and restoration planning.",
    image: serviceDocumentation,
    alt: "Measured documentation of a historic mansion",
  },
  {
    id: "DPL.03",
    sector: "Commercial",
    name: "Manhattan West",
    subtitle: "Enterprise BIM coordination and data pipeline",
    challenge:
      "Large-scale commercial development with multi-trade coordination and inconsistent model data across contributors.",
    stack: "Navisworks + Autodesk Construction Cloud + Power BI reporting",
    modules: ["BIM Intelligence", "Construction Automation"],
    outcome:
      "Standardized federated model process with tracked issues and leadership dashboards on live model health.",
    image: showcaseBim,
    alt: "Federated BIM coordination model of a commercial development",
  },
  {
    id: "DPL.04",
    sector: "Cultural / Government",
    name: "Qatar National Theater",
    subtitle: "Complex geometry capture and asset documentation",
    challenge:
      "Highly articulated architectural geometry requiring verified as-built documentation for operations and future works.",
    stack: "LiDAR + photogrammetry + asset information model",
    modules: ["Reality Capture", "Digital Twins"],
    outcome:
      "Registered spatial record and asset documentation set delivered to the operating authority.",
    image: serviceBimModel,
    alt: "Asset information model of a cultural building",
  },
  {
    id: "DPL.05",
    sector: "Healthcare",
    name: "Active hospital MEP capture",
    subtitle: "Above-ceiling conditions in occupied clinical space",
    challenge:
      "Renovation planning required accurate above-ceiling MEP conditions with minimal disruption to clinical operations.",
    stack: "Phased LiDAR + MEP scan-to-BIM + coordination support",
    modules: ["Reality Capture", "BIM Intelligence"],
    outcome:
      "Existing-conditions MEP model that let engineers route new systems without exploratory demolition.",
    image: showcaseLidar,
    alt: "LiDAR scanner capturing above-ceiling conditions",
  },
  {
    id: "DPL.06",
    sector: "Industrial / Data Center",
    name: "Site progress verification program",
    subtitle: "Recurring aerial and terrestrial capture cycle",
    challenge:
      "Fast-moving site needed verifiable progress and as-built records at defined intervals across large footprints.",
    stack: "UAV photogrammetry + terrestrial LiDAR + automated reporting",
    modules: ["Reality Capture", "Construction Automation"],
    outcome:
      "Scheduled capture cycle with automated progress deliverables and dimensional verification against model.",
    image: showcaseDrone,
    alt: "Aerial progress documentation of an industrial construction site",
  },
];

const Projects = () => {
  return (
    <SiteLayout>
      <Helmet>
        <title>Deployments — Reality Capture & BIM Implementations | C4 Consulting</title>
        <meta
          name="description"
          content="Selected C4 Consulting deployments: 740 Park Avenue, Woolworth Mansion, Manhattan West, Qatar National Theater, healthcare, industrial and data center reality capture programs."
        />
        <link rel="canonical" href="https://scanar.lovable.app/projects" />
        <meta property="og:title" content="Deployments — C4 Consulting" />
        <meta
          property="og:description"
          content="Technology implementations across residential, commercial, cultural, healthcare, and industrial environments."
        />
        <meta property="og:url" content="https://scanar.lovable.app/projects" />
      </Helmet>

      <section className="relative border-b border-border overflow-hidden">
        <div className="absolute inset-0 grid-field opacity-60 pointer-events-none" aria-hidden="true" />
        <div className="relative container mx-auto px-6 pt-20 pb-16 md:pt-24">
          <div className="max-w-3xl space-y-6">
            <p className="label-accent">Deployments</p>
            <h1 className="font-display text-4xl md:text-6xl leading-[1.02]">
              Systems deployed on real environments
            </h1>
            <p className="text-lg text-muted-foreground leading-relaxed">
              Each entry describes the environment, the capability modules
              deployed, the platform stack, and the measured result. Client names
              are withheld where confidentiality applies.
            </p>
          </div>
        </div>
      </section>

      <section className="container mx-auto px-6">
        {deployments.map((d) => (
          <article
            key={d.id}
            className="grid lg:grid-cols-12 gap-8 lg:gap-14 py-14 border-b border-border"
          >
            <div className="lg:col-span-5">
              <img
                src={d.image}
                alt={d.alt}
                className="w-full aspect-[4/3] bg-muted object-cover"
                loading="lazy"
              />
              <ul className="mt-4 flex flex-wrap gap-2">
                {d.modules.map((m) => (
                  <li
                    key={m}
                    className="mono text-[11px] uppercase tracking-[0.12em] border border-border px-3 py-1.5 text-muted-foreground"
                  >
                    {m}
                  </li>
                ))}
              </ul>
            </div>
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-2">
                <div className="flex items-center gap-4">
                  <span className="mono text-[11px] tracking-[0.16em] text-accent">
                    {d.id}
                  </span>
                  <span className="mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                    {d.sector}
                  </span>
                </div>
                <h2 className="font-display text-2xl md:text-4xl leading-tight">
                  {d.name}
                </h2>
                <p className="text-muted-foreground">{d.subtitle}</p>
              </div>
              <dl className="divide-y divide-border border-t border-border">
                <div className="py-4 grid sm:grid-cols-4 gap-2">
                  <dt className="mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                    Challenge
                  </dt>
                  <dd className="sm:col-span-3 text-sm leading-relaxed">{d.challenge}</dd>
                </div>
                <div className="py-4 grid sm:grid-cols-4 gap-2">
                  <dt className="mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                    Stack
                  </dt>
                  <dd className="sm:col-span-3 text-sm leading-relaxed">{d.stack}</dd>
                </div>
                <div className="py-4 grid sm:grid-cols-4 gap-2">
                  <dt className="mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                    Outcome
                  </dt>
                  <dd className="sm:col-span-3 text-sm leading-relaxed">{d.outcome}</dd>
                </div>
              </dl>
            </div>
          </article>
        ))}
      </section>

      <section className="container mx-auto px-6 py-14">
        <div className="bg-panel text-panel-foreground p-10 md:p-16 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-3 max-w-xl">
            <p className="label-accent">Reference set</p>
            <h2 className="font-display text-3xl md:text-4xl">
              Want detail on a comparable deployment?
            </h2>
            <p className="text-panel-muted text-sm leading-relaxed">
              We share methodology, accuracy reporting, deliverable samples, and
              references for work in the same environment class.
            </p>
          </div>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 bg-panel-foreground text-panel px-7 py-3.5 text-sm tracking-wide hover:bg-accent hover:text-accent-foreground transition-colors shrink-0"
          >
            Request references
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </SiteLayout>
  );
};

export default Projects;
