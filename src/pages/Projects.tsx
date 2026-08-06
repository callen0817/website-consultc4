import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowRight } from "lucide-react";
import SiteLayout from "@/components/SiteLayout";
import heroPointcloud from "@/assets/hero-pointcloud.jpg";
import showcaseBim from "@/assets/showcase-bim.jpg";
import showcaseDrone from "@/assets/showcase-drone.jpg";
import cardConstructionDrawings from "@/assets/card-construction-drawings.png";
import cardPhotogrammetry from "@/assets/card-photogrammetry.png";
import cardCad from "@/assets/card-2d-cad-drafting.png";

const caseStudies = [
  {
    type: "Luxury Residential",
    title: "Estate renovation with no reliable drawings",
    challenge:
      "A multi-level residence had been altered repeatedly over decades. The design team could not trust any existing documentation, and millwork tolerances left no room for assumptions.",
    technology: "Terrestrial LiDAR scanning, scan-to-BIM, Revit documentation",
    outcome:
      "A measured model accurate to the millwork, with plans, sections, and elevations the architect used directly for permit and fabrication.",
    image: heroPointcloud,
    alt: "Point cloud scan data of a residential interior",
  },
  {
    type: "Commercial",
    title: "Core-and-shell fit-out coordination",
    challenge:
      "Tenant improvements were colliding with as-built structure and overhead systems that did not match the base building model.",
    technology: "LiDAR scanning, federated BIM coordination, clash resolution",
    outcome:
      "Conflicts resolved before mobilization, protecting the ceiling plenum design and avoiding field rework during fit-out.",
    image: showcaseBim,
    alt: "Coordinated BIM model of commercial building systems",
  },
  {
    type: "Hospitality",
    title: "Multi-property brand standards documentation",
    challenge:
      "An operator needed consistent, comparable documentation across properties captured by different vendors in different formats.",
    technology: "Reality capture standards, photogrammetry, digital twin delivery",
    outcome:
      "A single documentation standard and navigable spatial record per property, used for capital planning and renovation scoping.",
    image: cardPhotogrammetry,
    contain: true,
    alt: "Photogrammetric model of a hospitality interior",
  },
  {
    type: "Government",
    title: "Federal facility as-built verification",
    challenge:
      "Secure facility work with restricted access windows, strict documentation requirements, and no tolerance for re-visits.",
    technology: "Controlled LiDAR capture, survey control, digital delivery package",
    outcome:
      "Complete capture within the approved access window and a deliverable package meeting agency documentation requirements.",
    image: cardConstructionDrawings,
    contain: true,
    alt: "Construction documentation drawing set",
  },
  {
    type: "Healthcare",
    title: "Active hospital above-ceiling documentation",
    challenge:
      "Renovation planning required accurate above-ceiling conditions in occupied clinical areas, with minimal disruption to operations.",
    technology: "Phased LiDAR scanning, MEP scan-to-BIM, coordination support",
    outcome:
      "Accurate MEP existing-conditions model that let the engineering team route new systems without exploratory demolition.",
    image: showcaseDrone,
    alt: "Aerial documentation of a healthcare campus site",
  },
  {
    type: "Historic Preservation",
    title: "Measured record of a protected structure",
    challenge:
      "A protected building required a precise dimensional record for restoration review, without contact or intervention on fragile surfaces.",
    technology: "LiDAR scanning, photogrammetry, measured 2D documentation",
    outcome:
      "A non-contact measured record and drawing set supporting preservation review and long-term archival documentation.",
    image: cardCad,
    contain: true,
    alt: "Measured 2D drafting of a historic structure",
  },
];

const Projects = () => {
  return (
    <SiteLayout>
      <Helmet>
        <title>Projects — Selected Case Studies | C4 Consulting</title>
        <meta
          name="description"
          content="Selected C4 Consulting case studies across luxury residential, commercial, hospitality, government, healthcare, and historic preservation projects."
        />
        <link rel="canonical" href="https://scanar.lovable.app/projects" />
        <meta property="og:title" content="Projects — C4 Consulting" />
        <meta
          property="og:description"
          content="Curated case studies in reality capture, BIM coordination, and digital delivery."
        />
        <meta property="og:url" content="https://scanar.lovable.app/projects" />
      </Helmet>

      <section className="container mx-auto px-6 pt-20 pb-14 md:pt-24">
        <div className="max-w-3xl space-y-6">
          <p className="eyebrow">Selected Work</p>
          <h1 className="font-display text-4xl md:text-6xl leading-[1.08]">
            Projects where accuracy carried consequence
          </h1>
          <p className="text-muted-foreground leading-relaxed">
            A curated set of engagements rather than a full project list. Client
            names are withheld where confidentiality applies; scope, method, and
            outcome are described as delivered.
          </p>
        </div>
      </section>

      <section className="container mx-auto px-6 pb-10">
        <div className="rule" />
        {caseStudies.map((c) => (
          <article
            key={c.title}
            className="grid lg:grid-cols-12 gap-8 lg:gap-14 py-14 border-b border-border"
          >
            <div className="lg:col-span-5">
              <img
                src={c.image}
                alt={c.alt}
                className={`w-full aspect-[4/3] bg-muted ${
                  c.contain ? "object-contain p-10" : "object-cover"
                }`}
                loading="lazy"
              />
            </div>
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-2">
                <p className="eyebrow">{c.type}</p>
                <h2 className="font-display text-2xl md:text-3xl">{c.title}</h2>
              </div>
              <dl className="divide-y divide-border border-t border-border">
                <div className="py-4 grid sm:grid-cols-4 gap-2">
                  <dt className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
                    Challenge
                  </dt>
                  <dd className="sm:col-span-3 text-sm leading-relaxed">
                    {c.challenge}
                  </dd>
                </div>
                <div className="py-4 grid sm:grid-cols-4 gap-2">
                  <dt className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
                    Technology
                  </dt>
                  <dd className="sm:col-span-3 text-sm leading-relaxed">
                    {c.technology}
                  </dd>
                </div>
                <div className="py-4 grid sm:grid-cols-4 gap-2">
                  <dt className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
                    Outcome
                  </dt>
                  <dd className="sm:col-span-3 text-sm leading-relaxed">
                    {c.outcome}
                  </dd>
                </div>
              </dl>
            </div>
          </article>
        ))}
      </section>

      <section className="container mx-auto px-6 py-14">
        <div className="border border-border p-10 md:p-16 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-3 max-w-xl">
            <h2 className="font-display text-3xl md:text-4xl">
              Want detail on a comparable project?
            </h2>
            <p className="text-muted-foreground text-sm leading-relaxed">
              We can share methodology, deliverable samples, and references for
              work similar to yours.
            </p>
          </div>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 bg-foreground text-primary-foreground px-8 py-4 text-sm tracking-wide hover:bg-ink-soft transition-colors shrink-0"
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
