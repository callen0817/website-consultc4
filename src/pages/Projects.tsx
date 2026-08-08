import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowRight } from "lucide-react";
import SiteLayout from "@/components/SiteLayout";
import showcaseBim from "@/assets/showcase-bim.jpg";
import projectFisherIsland from "@/assets/project-fisher-island.jpg";
import projectWoodwardCamp from "@/assets/project-woodward-camp.jpg";
import projectHospitalMep from "@/assets/project-hospital-mep.jpg";
import projectBelAirBayClub from "@/assets/project-bel-air-bay-club.jpg";

const logoToken = import.meta.env.VITE_LOVABLE_CONNECTOR_LOGO_DEV_API_KEY;

type Deployment = {
  id: string;
  sector: string;
  name: string;
  subtitle?: string;
  challenge?: string;
  stack?: string;
  modules: string[];
  outcome?: string;
  image?: string;
  alt?: string;
  clients?: { name: string; domain: string }[];
};

const deployments: Deployment[] = [
  {
    id: "DPL.01",
    sector: "Luxury Residential",
    name: "Fisher Island",
    subtitle: "Luxury residential digital documentation",
    challenge:
      "Complex existing conditions in a landmark cooperative with no reliable drawing set and millwork tolerances that left no room for assumption.",
    stack: "Terrestrial LiDAR + Scan-to-BIM + Revit documentation",
    modules: ["Reality Capture", "BIM Intelligence"],
    outcome:
      "Measured model accurate to the millwork; plans, sections, and elevations used directly for approvals and fabrication.",
    image: projectFisherIsland,
    alt: "Aerial view of a luxury island residential development",
  },
  {
    id: "DPL.02",
    sector: "Mixed-Use Entertainment Facilities",
    name: "Woodward Camp",
    subtitle: "Campus-scale capture and federated model",
    challenge:
      "Creating a massive model for an extreme sports park spanning two multi-acre campuses with multiple mixed-use and residential buildings along with outdoor sports facilities, separated by a quarter-mile road.",
    stack: "LiDAR + photogrammetry + Matterport twin",
    modules: ["Reality Capture", "Digital Twins"],
    outcome:
      "Archival measured record and navigable spatial twin supporting preservation review and restoration planning.",
    image: projectWoodwardCamp,
    alt: "Outdoor extreme sports park campus with skate bowls and lodge buildings",
  },
  {
    id: "DPL.03",
    sector: "Commercial",
    name: "Bel Air Bay Club",
    subtitle: "Enterprise BIM coordination and data pipeline",
    challenge:
      "Large-scale commercial development with multi-trade coordination and inconsistent model data across contributors.",
    stack: "Navisworks + Autodesk Construction Cloud + Power BI reporting",
    modules: ["BIM Intelligence", "Construction Automation"],
    outcome:
      "Standardized federated model process with tracked issues and leadership dashboards on live model health.",
    image: projectBelAirBayClub,
    alt: "Oceanfront private club building on the California coastline",
  },
  {
    id: "DPL.04",
    sector: "Healthcare",
    name: "Shattuck Hospital",
    subtitle: "Above-ceiling conditions in occupied clinical space",
    challenge:
      "Renovation planning required accurate above-ceiling MEP conditions with minimal disruption to clinical operations.",
    stack: "Phased LiDAR + MEP scan-to-BIM + coordination support",
    modules: ["Reality Capture", "BIM Intelligence"],
    outcome:
      "Existing-conditions MEP model that let engineers route new systems without exploratory demolition.",
    image: projectHospitalMep,
    alt: "Above-ceiling MEP conditions in a hospital corridor",
  },
  {
    id: "DPL.05",
    sector: "Retail",
    name: "Retail programs",
    modules: ["Reality Capture", "BIM Intelligence"],
    clients: [
      { name: "Gap", domain: "gap.com" },
      { name: "Williams Sonoma", domain: "williams-sonoma.com" },
      { name: "Amazon", domain: "amazon.com" },
      { name: "Sephora", domain: "sephora.com" },
      { name: "RH", domain: "rh.com" },
      { name: "TD Bank", domain: "td.com" },
    ],
  },
];

const Projects = () => {
  return (
    <SiteLayout>
      <Helmet>
        <title>Deployments — Reality Capture & BIM Implementations | C4 Consulting</title>
        <meta
          name="description"
          content="Selected C4 Consulting deployments: Fisher Island, Woodward Camp, Bel Air Bay Club, Shattuck Hospital, and national retail reality capture and BIM programs."
        />
        <link rel="canonical" href="https://scanar.lovable.app/projects" />
        <meta property="og:title" content="Deployments — C4 Consulting" />
        <meta
          property="og:description"
          content="Technology implementations across residential, commercial, retail, healthcare, and mixed-use entertainment environments."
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
                src={d.image ?? showcaseBim}
                alt={d.alt ?? `${d.name} documentation`}
                width={1200}
                height={900}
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
                {d.subtitle && <p className="text-muted-foreground">{d.subtitle}</p>}
              </div>

              {d.clients ? (
                <ul className="grid grid-cols-2 sm:grid-cols-3 gap-x-8 gap-y-6 border-t border-border pt-8">
                  {d.clients.map((c) => (
                    <li key={c.domain} className="flex items-center">
                      {logoToken ? (
                        <img
                          src={`https://img.logo.dev/${c.domain}?token=${logoToken}&size=200&format=png&greyscale=true`}
                          alt={`${c.name} logo`}
                          width={120}
                          height={40}
                          loading="lazy"
                          className="h-10 w-auto object-contain opacity-80"
                        />
                      ) : (
                        <span className="mono text-[12px] uppercase tracking-[0.16em] text-muted-foreground">
                          {c.name}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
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
              )}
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
