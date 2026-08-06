import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowRight } from "lucide-react";
import SiteLayout from "@/components/SiteLayout";
import heroPointcloud from "@/assets/hero-pointcloud.jpg";
import showcaseBim from "@/assets/showcase-bim.jpg";
import showcaseDrone from "@/assets/showcase-drone.jpg";

const capabilities = [
  {
    title: "Reality Capture",
    copy: "LiDAR scanning, photogrammetry, and existing-conditions documentation that become the measured basis for design and construction.",
  },
  {
    title: "BIM & VDC",
    copy: "Standards, coordination, and construction workflows that keep models useful from preconstruction through closeout.",
  },
  {
    title: "Digital Transformation",
    copy: "Technology strategy and implementation grounded in how your teams actually build.",
  },
  {
    title: "Digital Twins",
    copy: "Spatial documentation and asset information workflows that outlive the project.",
  },
];

const Index = () => {
  return (
    <SiteLayout>
      <Helmet>
        <title>C4 Consulting — Construction Technology Consulting</title>
        <meta
          name="description"
          content="C4 Consulting delivers reality capture, BIM/VDC, digital delivery, and digital twin consulting for complex construction projects. NMSDC-certified."
        />
        <link rel="canonical" href="https://scanar.lovable.app/" />
        <meta property="og:title" content="C4 Consulting — Construction Technology Consulting" />
        <meta
          property="og:description"
          content="Reality capture, BIM, and digital delivery solutions for complex projects."
        />
        <meta property="og:url" content="https://scanar.lovable.app/" />
      </Helmet>

      {/* Hero */}
      <section className="container mx-auto px-6 pt-20 pb-16 md:pt-28">
        <div className="grid lg:grid-cols-12 gap-12 items-end">
          <div className="lg:col-span-7 space-y-8">
            <p className="eyebrow">Construction Technology Consultancy</p>
            <h1 className="font-display text-5xl md:text-6xl lg:text-7xl leading-[1.05]">
              Construction Technology Consulting
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground max-w-xl leading-relaxed">
              Reality capture, BIM, and digital delivery solutions for complex
              projects.
            </p>
            <div className="flex flex-wrap items-center gap-6 pt-2">
              <Link
                to="/services"
                className="group inline-flex items-center gap-2 bg-foreground text-primary-foreground px-8 py-4 text-sm tracking-wide hover:bg-ink-soft transition-colors"
              >
                View Services
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </Link>
              <Link
                to="/projects"
                className="text-sm tracking-wide border-b border-accent pb-1 hover:text-accent transition-colors"
              >
                See selected work
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <figure className="space-y-3">
              <img
                src={heroPointcloud}
                alt="Registered LiDAR point cloud of a historic building interior"
                width={1024}
                height={1280}
                className="w-full aspect-[4/5] object-cover"
                loading="eager"
              />
              <figcaption className="text-xs text-muted-foreground">
                Registered point cloud — existing conditions documentation
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* Credibility band */}
      <section className="border-y border-border bg-muted/40">
        <div className="container mx-auto px-6 py-10 grid gap-8 sm:grid-cols-3 text-sm">
          <div>
            <p className="font-display text-3xl">15+ years</p>
            <p className="text-muted-foreground mt-1">
              Architecture, construction, and BIM leadership
            </p>
          </div>
          <div>
            <p className="font-display text-3xl">NMSDC</p>
            <p className="text-muted-foreground mt-1">
              Certified minority business enterprise
            </p>
          </div>
          <div>
            <p className="font-display text-3xl">Nationwide</p>
            <p className="text-muted-foreground mt-1">
              DMV, Northeast, Texas, Florida, West Coast, Caribbean
            </p>
          </div>
        </div>
      </section>

      {/* Positioning */}
      <section className="container mx-auto px-6 py-20 md:py-28">
        <div className="grid lg:grid-cols-12 gap-12">
          <div className="lg:col-span-4">
            <p className="eyebrow">The Practice</p>
          </div>
          <div className="lg:col-span-8 space-y-6">
            <h2 className="font-display text-3xl md:text-4xl leading-snug">
              We help organizations bridge physical construction environments
              with digital workflows.
            </h2>
            <p className="text-muted-foreground leading-relaxed max-w-2xl">
              C4 Consulting works alongside owners, architects, engineers, and
              contractors on projects where accuracy and coordination carry real
              consequence — data centers, hospitals, historic structures,
              hospitality assets, and high-end residences. We measure what
              exists, structure the information, and put it to work in the tools
              your teams already use.
            </p>
            <Link
              to="/about"
              className="inline-flex items-center gap-2 text-sm border-b border-accent pb-1 hover:text-accent transition-colors"
            >
              About the firm
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section className="container mx-auto px-6 pb-20 md:pb-28">
        <div className="rule mb-12" />
        <div className="grid gap-x-12 gap-y-12 md:grid-cols-2">
          {capabilities.map((c, i) => (
            <article key={c.title} className="space-y-3">
              <p className="text-xs text-accent tracking-widest">
                0{i + 1}
              </p>
              <h3 className="font-display text-2xl">{c.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed max-w-md">
                {c.copy}
              </p>
            </article>
          ))}
        </div>
        <div className="mt-12">
          <Link
            to="/services"
            className="inline-flex items-center gap-2 text-sm border-b border-accent pb-1 hover:text-accent transition-colors"
          >
            Full service detail
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* Imagery pair */}
      <section className="container mx-auto px-6 pb-20 md:pb-28 grid md:grid-cols-2 gap-6">
        <figure className="space-y-3">
          <img
            src={showcaseBim}
            alt="Coordinated BIM model with structural and mechanical systems"
            className="w-full aspect-[4/3] object-cover"
            loading="lazy"
          />
          <figcaption className="text-xs text-muted-foreground">
            Coordinated federated model — BIM/VDC delivery
          </figcaption>
        </figure>
        <figure className="space-y-3">
          <img
            src={showcaseDrone}
            alt="Aerial documentation of an active construction site"
            className="w-full aspect-[4/3] object-cover"
            loading="lazy"
          />
          <figcaption className="text-xs text-muted-foreground">
            Aerial site documentation — progress and verification
          </figcaption>
        </figure>
      </section>

      {/* CTA */}
      <section className="container mx-auto px-6 pb-4">
        <div className="border border-border p-10 md:p-16 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-3 max-w-xl">
            <h2 className="font-display text-3xl md:text-4xl">
              Have a project with existing conditions to resolve?
            </h2>
            <p className="text-muted-foreground text-sm leading-relaxed">
              Tell us about the site, the schedule, and what the model needs to
              support. We will tell you exactly what we would capture and why.
            </p>
          </div>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 bg-foreground text-primary-foreground px-8 py-4 text-sm tracking-wide hover:bg-ink-soft transition-colors shrink-0"
          >
            Contact the practice
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </SiteLayout>
  );
};

export default Index;
