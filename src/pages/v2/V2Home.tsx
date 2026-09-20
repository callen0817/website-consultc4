import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowRight } from "lucide-react";
import logoWhite from "@/assets/logo.png";
import heroTransition from "@/assets/v2-hero-transition.jpg";
import { captureAttribution, trackEvent } from "@/lib/funnel";

const captureables = [
  "Interior",
  "Building",
  "Facade",
  "Roof",
  "Site",
  "Landscape",
  "Infrastructure",
  "Other",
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
  { k: "Capture", v: "LiDAR, Matterport, drone and photogrammetry." },
  { k: "Point Cloud", v: "A measured record you can stand inside." },
  { k: "CAD · BIM · Digital", v: "The deliverable your team actually works in." },
];

const Cta = ({ label = "Scan My Property", to = "/v2/scan" }: { label?: string; to?: string }) => (
  <Link
    to={to}
    onClick={() => trackEvent("cta_clicked", { payload: { label } })}
    className="inline-flex items-center gap-3 rounded-full bg-panel-foreground px-8 py-4 text-panel text-base tracking-tight transition-transform duration-300 hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
  >
    {label}
    <ArrowRight className="h-4 w-4" />
  </Link>
);

const V2Home = () => {
  useEffect(() => {
    captureAttribution({ landingVariant: "home" });
    trackEvent("landing_viewed");
  }, []);

  return (
    <div className="bg-panel text-panel-foreground">
      <Helmet>
        <title>C4 Consulting — Capture Reality</title>
        <meta
          name="description"
          content="C4 Consulting turns buildings, spaces and sites into accurate digital information. LiDAR scanning, Matterport, drone, photogrammetry, Scan-to-BIM and CAD worldwide."
        />
      </Helmet>

      <header className="fixed inset-x-0 top-0 z-50 border-b border-panel-border bg-panel/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link to="/v2" className="flex items-center gap-3">
            <img src={logoWhite} alt="C4 Consulting" className="h-6 w-auto" />
            <span className="mono text-[11px] uppercase tracking-[0.2em]">C4 Consulting</span>
          </Link>
          <Link
            to="/v2/scan"
            onClick={() => trackEvent("cta_clicked", { payload: { label: "nav" } })}
            className="rounded-full border border-panel-border px-5 py-2 mono text-[11px] uppercase tracking-[0.16em] transition-colors hover:border-panel-foreground"
          >
            Scan My Property
          </Link>
        </div>
      </header>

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
          <p className="mono text-[11px] uppercase tracking-[0.24em] text-accent">C4 Consulting</p>
          <h1 className="mt-6 font-display text-[3.25rem] leading-[0.95] tracking-tight sm:text-7xl lg:text-8xl">
            Capture reality.
          </h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-panel-muted sm:text-xl">
            Turn buildings, spaces and sites into accurate digital information.
          </p>
          <div className="mt-10 flex flex-col items-start gap-5 sm:flex-row sm:items-center">
            <Cta />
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
      <section className="border-t border-panel-border bg-panel-elevated">
        <div className="mx-auto max-w-6xl px-6 py-24 sm:py-32">
          <h2 className="font-display text-3xl tracking-tight sm:text-5xl">What can C4 capture?</h2>
          <div className="mt-12 grid grid-cols-2 gap-px bg-panel-border sm:grid-cols-4">
            {captureables.map((c) => (
              <Link
                key={c}
                to="/v2/scan"
                onClick={() => trackEvent("cta_clicked", { payload: { card: c, section: "capture" } })}
                className="flex aspect-[4/3] items-end bg-panel p-5 text-lg tracking-tight transition-colors duration-300 hover:bg-panel-elevated hover:text-accent"
              >
                {c}
              </Link>
            ))}
          </div>

          <h2 className="mt-24 font-display text-3xl tracking-tight sm:text-5xl">What can C4 create?</h2>
          <div className="mt-12 flex flex-wrap gap-3">
            {creatables.map((c) => (
              <Link
                key={c}
                to="/v2/scan"
                onClick={() => trackEvent("cta_clicked", { payload: { card: c, section: "create" } })}
                className="rounded-full border border-panel-border px-6 py-3 text-sm tracking-tight transition-colors duration-300 hover:border-accent hover:text-accent"
              >
                {c}
              </Link>
            ))}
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
          <div className="mt-10 flex justify-center">
            <Cta label="Build My Capture Plan" />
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

      {/* FINAL CTA */}
      <section className="border-t border-panel-border">
        <div className="mx-auto max-w-4xl px-6 py-28 text-center sm:py-36">
          <h2 className="font-display text-4xl tracking-tight sm:text-6xl">Have a space in mind?</h2>
          <div className="mt-10 flex justify-center">
            <Cta />
          </div>
        </div>
      </section>

      <footer className="border-t border-panel-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-6 py-10 mono text-[11px] tracking-[0.12em] text-panel-muted sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} C4 Consulting</p>
          <div className="flex gap-6">
            <a href="mailto:chris@consultc4.com" className="hover:text-panel-foreground">chris@consultc4.com</a>
            <Link to="/privacy" className="hover:text-panel-foreground">Privacy</Link>
            <Link to="/" className="hover:text-panel-foreground">Current site</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default V2Home;
