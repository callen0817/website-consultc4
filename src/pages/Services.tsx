import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowRight } from "lucide-react";
import SiteLayout from "@/components/SiteLayout";
import serviceBimModel from "@/assets/service-bim-model.jpg";
import serviceDocumentation from "@/assets/service-documentation.jpg";
import showcaseBim from "@/assets/showcase-bim.jpg";
import showcaseDrone from "@/assets/showcase-drone.jpg";
import heroPointcloud from "@/assets/hero-pointcloud.jpg";

const categories = [
  {
    id: "reality-capture",
    number: "01",
    title: "Reality Capture",
    intro:
      "Measured documentation of what is actually there — the foundation every downstream decision depends on.",
    services: [
      {
        name: "LiDAR scanning",
        copy: "Terrestrial and mobile laser scanning with registered, survey-controlled point clouds.",
      },
      {
        name: "Photogrammetry",
        copy: "Image-based reconstruction for facades, interiors, monuments, and site context.",
      },
      {
        name: "Existing conditions documentation",
        copy: "Verified plans, sections, elevations, and RCPs derived from captured data.",
      },
      {
        name: "Scan-to-BIM workflows",
        copy: "Point clouds converted to disciplined, tolerance-defined models with clear LOD.",
      },
    ],
    image: heroPointcloud,
    caption: "Terrestrial LiDAR capture",
  },
  {
    id: "bim-vdc",
    number: "02",
    title: "BIM & VDC",
    intro:
      "Model discipline and coordination practices that hold up under construction pressure.",
    services: [
      {
        name: "BIM standards",
        copy: "Execution plans, templates, naming, and LOD frameworks tailored to your delivery model.",
      },
      {
        name: "Coordination",
        copy: "Clash resolution and trade coordination run as a managed process, not a report dump.",
      },
      {
        name: "Digital delivery",
        copy: "Owner-ready deliverables, data requirements, and handover documentation.",
      },
      {
        name: "Construction workflows",
        copy: "Field layout, verification, and model-to-site processes the trades will actually use.",
      },
    ],
    image: serviceBimModel,
    caption: "Federated coordination model",
  },
  {
    id: "digital-transformation",
    number: "03",
    title: "Digital Transformation",
    intro:
      "Practical technology change management for design and construction organizations.",
    services: [
      {
        name: "Technology strategy",
        copy: "Assessment of current state, tooling, and gaps against your project pipeline.",
      },
      {
        name: "Implementation",
        copy: "Platform rollout, configuration, and team training with measured adoption.",
      },
      {
        name: "Workflow optimization",
        copy: "Removing duplicated effort between design, estimating, field, and closeout.",
      },
      {
        name: "Process improvement",
        copy: "Documented standards and governance so improvements survive staff turnover.",
      },
    ],
    image: showcaseBim,
    caption: "Common data environment implementation",
  },
  {
    id: "digital-twins",
    number: "04",
    title: "Digital Twins",
    intro:
      "Spatial and asset information that continues serving the building after turnover.",
    services: [
      {
        name: "Spatial documentation",
        copy: "Accurate, maintained record of space, systems, and geometry as built.",
      },
      {
        name: "Virtual environments",
        copy: "Navigable environments for stakeholder review, training, and facility orientation.",
      },
      {
        name: "Asset information workflows",
        copy: "Structured asset data connected to operations and maintenance systems.",
      },
      {
        name: "Lifecycle updates",
        copy: "Recapture and update cycles that keep the record trustworthy over time.",
      },
    ],
    image: serviceDocumentation,
    caption: "Asset information model",
  },
];

const Services = () => {
  return (
    <SiteLayout>
      <Helmet>
        <title>Services — Reality Capture, BIM/VDC & Digital Delivery | C4 Consulting</title>
        <meta
          name="description"
          content="C4 Consulting services: LiDAR scanning and reality capture, BIM & VDC coordination, digital transformation, and digital twin workflows for complex construction projects."
        />
        <link rel="canonical" href="https://scanar.lovable.app/services" />
        <meta property="og:title" content="Services — C4 Consulting" />
        <meta
          property="og:description"
          content="Reality capture, BIM/VDC, digital transformation, and digital twin consulting."
        />
        <meta property="og:url" content="https://scanar.lovable.app/services" />
      </Helmet>

      {/* Header */}
      <section className="container mx-auto px-6 pt-20 pb-14 md:pt-24">
        <div className="grid lg:grid-cols-12 gap-10 items-end">
          <div className="lg:col-span-7 space-y-6">
            <p className="eyebrow">Services</p>
            <h1 className="font-display text-4xl md:text-6xl leading-[1.08]">
              Four practices, one continuous workflow
            </h1>
            <p className="text-muted-foreground leading-relaxed max-w-xl">
              Most engagements begin with capture and end with information an
              owner can rely on for years. We can lead the whole arc or step into
              the part of it that is failing.
            </p>
          </div>
          <div className="lg:col-span-5">
            <img
              src={showcaseDrone}
              alt="Aerial documentation of an active construction site"
              className="w-full aspect-[16/10] object-cover"
              loading="lazy"
            />
          </div>
        </div>
      </section>

      {/* Index list */}
      <section className="container mx-auto px-6 pb-16">
        <div className="rule" />
        <ul className="grid sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border border-b border-border">
          {categories.map((c) => (
            <li key={c.id}>
              <a
                href={`#${c.id}`}
                className="block px-0 sm:px-6 py-6 hover:bg-muted/50 transition-colors"
              >
                <span className="text-xs text-accent tracking-widest">
                  {c.number}
                </span>
                <span className="block font-display text-xl mt-1">
                  {c.title}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      {/* Categories */}
      {categories.map((c, idx) => (
        <section
          key={c.id}
          id={c.id}
          className="container mx-auto px-6 py-14 md:py-20 scroll-mt-24"
        >
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-14">
            <div className={`lg:col-span-5 ${idx % 2 ? "lg:order-2" : ""}`}>
              <figure className="space-y-3 lg:sticky lg:top-28">
                <img
                  src={c.image}
                  alt={`${c.title} — ${c.caption}`}
                  className="w-full aspect-[4/3] object-cover bg-muted"
                  loading="lazy"
                />
                <figcaption className="text-xs text-muted-foreground">
                  {c.caption}
                </figcaption>
              </figure>
            </div>

            <div className={`lg:col-span-7 ${idx % 2 ? "lg:order-1" : ""}`}>
              <p className="text-xs text-accent tracking-widest">{c.number}</p>
              <h2 className="font-display text-3xl md:text-4xl mt-2">
                {c.title}
              </h2>
              <p className="text-muted-foreground leading-relaxed mt-4 max-w-xl">
                {c.intro}
              </p>

              <dl className="mt-10 divide-y divide-border border-t border-border">
                {c.services.map((s) => (
                  <div key={s.name} className="py-5 grid sm:grid-cols-3 gap-2">
                    <dt className="text-sm font-medium">{s.name}</dt>
                    <dd className="sm:col-span-2 text-sm text-muted-foreground leading-relaxed">
                      {s.copy}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>
      ))}

      {/* CTA */}
      <section className="container mx-auto px-6 pb-4">
        <div className="border border-border p-10 md:p-16 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-3 max-w-xl">
            <h2 className="font-display text-3xl md:text-4xl">
              Not sure which service you need?
            </h2>
            <p className="text-muted-foreground text-sm leading-relaxed">
              Describe the project. We will scope the right combination of
              capture, modeling, and delivery — and say plainly if you do not need
              all of it.
            </p>
          </div>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 bg-foreground text-primary-foreground px-8 py-4 text-sm tracking-wide hover:bg-ink-soft transition-colors shrink-0"
          >
            Request a scope review
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </SiteLayout>
  );
};

export default Services;
