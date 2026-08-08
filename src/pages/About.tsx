import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowRight } from "lucide-react";
import SiteLayout from "@/components/SiteLayout";
import showcaseBim from "@/assets/showcase-bim.jpg";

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
      "C4 Consulting is the systems and implementation practice. Artificial Vision is the affiliated product company building spatial capture software, including scanAR. Field experience from C4 deployments informs the product; C4 remains platform-agnostic in client work.",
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

const About = () => {
  return (
    <SiteLayout>
      <Helmet>
        <title>About — C4 Consulting | Construction Intelligence Systems</title>
        <meta
          name="description"
          content="C4 Consulting was founded by Christopher Allen, a construction technology executive with 15+ years leading BIM/VDC programs, reality capture initiatives, and digital transformation."
        />
        <link rel="canonical" href="https://scanar.lovable.app/about" />
        <meta property="og:title" content="About — C4 Consulting" />
        <meta
          property="og:description"
          content="Construction intelligence systems: reality capture, BIM, digital twins, automation."
        />
        <meta property="og:url" content="https://scanar.lovable.app/about" />
      </Helmet>

      <section className="relative bg-panel text-panel-foreground overflow-hidden">
        <div className="absolute inset-0 grid-field-dark opacity-50 pointer-events-none" aria-hidden="true" />
        <div className="relative container mx-auto px-6 pt-20 pb-16 md:pt-24">
          <div className="grid lg:grid-cols-12 gap-10 items-end">
            <div className="lg:col-span-7 space-y-6">
              <p className="label-accent">About</p>
              <h1 className="font-display text-4xl md:text-6xl leading-[1.02]">
                A technology company that provides consulting
              </h1>
              <p className="text-lg text-panel-muted leading-relaxed max-w-xl">
                C4 Consulting was founded by Christopher Allen, a construction
                technology executive with 15+ years experience leading BIM/VDC
                programs, reality capture initiatives, and digital transformation
                across complex projects.
              </p>
            </div>
            <div className="lg:col-span-5">
              <img
                src={showcaseBim}
                alt="BIM coordination review of federated building systems"
                className="w-full aspect-[16/11] object-cover"
                loading="lazy"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="container mx-auto px-6 py-16 md:py-20">
        <p className="label-accent">Record</p>
        <dl className="mt-8 border-t border-border divide-y divide-border">
          {record.map((r) => (
            <div key={r.label} className="py-6 grid md:grid-cols-4 gap-3">
              <dt className="mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                {r.label}
              </dt>
              <dd className="md:col-span-3 text-sm leading-relaxed max-w-3xl">
                {r.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="container mx-auto px-6 pb-4">
        <div className="border border-border p-10 md:p-16 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-3 max-w-xl">
            <h2 className="font-display text-3xl md:text-4xl">
              Bring us the environment and the constraint.
            </h2>
            <p className="text-muted-foreground text-sm leading-relaxed">
              We specify the capture, the model, the data structure, and the
              automation — with tolerances and deliverables stated up front.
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

export default About;
