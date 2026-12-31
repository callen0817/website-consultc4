import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import logoWhite from "@/assets/logo.png";
import { ExplorerFrame } from "./ProjectExplorer";
import type { Campaign } from "@/config/campaigns";
import { captureAttribution, trackEvent } from "@/lib/funnel";
import { SeoMeta } from "@/seo/Seo";

/**
 * One shared campaign landing template. Every /scan-to-bim, /lidar, /matterport,
 * /drone, /existing-conditions, /architects, /contractors and /property page is
 * this component driven by campaign configuration.
 */
const CampaignLanding = ({ campaign }: { campaign: Campaign }) => {
  const flow = useRef<HTMLDivElement>(null);

  useEffect(() => {
    captureAttribution({
      landingVariant: campaign.slug,
      campaignSlug: campaign.slug,
      campaignId: campaign.campaignId,
    });
    trackEvent("landing_viewed", { payload: { campaign: campaign.slug } });
  }, [campaign]);

  const start = () => {
    trackEvent("cta_clicked", { payload: { label: campaign.ctaLabel, campaign: campaign.slug } });
    flow.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="bg-panel text-panel-foreground">
      <SeoMeta
        title={`${campaign.headline} | C4 Consulting`}
        description={campaign.supporting}
        path={`/${campaign.slug}`}
        noindex
        image={campaign.image}
        imageAlt={campaign.imageAlt}
      />

      <header className="fixed inset-x-0 top-0 z-50 border-b border-panel-border bg-panel/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link to="/" className="flex items-center gap-3">
            <img src={logoWhite} alt="C4 Consulting" className="h-6 w-auto" />
            <span className="mono text-[11px] uppercase tracking-[0.2em]">C4 Consulting</span>
          </Link>
          <button onClick={start} className="rounded-full border border-panel-border px-5 py-2 mono text-[11px] uppercase tracking-[0.16em] hover:border-panel-foreground">
            {campaign.ctaLabel}
          </button>
        </div>
      </header>

      {/* HERO */}
      <section className="relative flex min-h-[100svh] items-end overflow-hidden">
        <img
          src={campaign.image}
          alt={campaign.imageAlt}
          width={1920}
          height={1088}
          className="absolute inset-0 h-full w-full object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-panel via-panel/60 to-panel/20" aria-hidden />
        <div className="relative mx-auto w-full max-w-6xl px-6 pb-20 pt-32">
          <p className="mono text-[11px] uppercase tracking-[0.24em] text-accent">{campaign.eyebrow}</p>
          <h1 className="mt-6 max-w-3xl font-display text-[3rem] leading-[0.95] tracking-tight sm:text-7xl lg:text-8xl">
            {campaign.headline}
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-panel-muted sm:text-xl">{campaign.supporting}</p>
          <div className="mt-10">
            <button
              onClick={start}
              className="inline-flex items-center gap-3 rounded-full bg-panel-foreground px-8 py-4 text-panel text-base tracking-tight transition-transform duration-300 hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {campaign.ctaLabel}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* PROBLEM → OUTCOME */}
      <section className="border-t border-panel-border">
        <div className="mx-auto grid max-w-6xl gap-px px-6 py-24 sm:grid-cols-2 sm:py-32">
          <div className="sm:pr-12">
            <p className="label text-panel-muted">The problem</p>
            <p className="mt-5 font-display text-2xl leading-tight tracking-tight sm:text-4xl">{campaign.problem}</p>
          </div>
          <div className="mt-12 border-t border-panel-border pt-12 sm:mt-0 sm:border-l sm:border-t-0 sm:pl-12 sm:pt-0">
            <p className="label text-accent">The outcome</p>
            <p className="mt-5 font-display text-2xl leading-tight tracking-tight sm:text-4xl">{campaign.outcome}</p>
          </div>
        </div>
      </section>

      <section className="border-t border-panel-border bg-panel-elevated">
        <div className="mx-auto grid max-w-6xl gap-px px-6 py-16 sm:grid-cols-3">
          {campaign.points.map((p, i) => (
            <div key={p} className="py-4 sm:px-6">
              <span className="mono text-[11px] tracking-[0.2em] text-accent">{String(i + 1).padStart(2, "0")}</span>
              <p className="mt-3 text-lg tracking-tight">{p}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ABBREVIATED CONFIGURATOR */}
      <section ref={flow} className="scroll-mt-16 border-t border-panel-border">
        <div className="mx-auto max-w-6xl px-6 py-20 sm:py-28">
          <ExplorerFrame estimate campaign={campaign} />
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="border-t border-panel-border bg-panel-elevated">
        <div className="mx-auto max-w-4xl px-6 py-24 text-center sm:py-32">
          <h2 className="font-display text-3xl tracking-tight sm:text-5xl">Have a space in mind?</h2>
          <div className="mt-8 flex justify-center">
            <button onClick={start} className="inline-flex items-center gap-3 rounded-full bg-panel-foreground px-8 py-4 text-panel">
              {campaign.ctaLabel}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      <footer className="border-t border-panel-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-6 py-10 mono text-[11px] tracking-[0.12em] text-panel-muted sm:flex-row sm:justify-between">
          <p>© <span suppressHydrationWarning>{new Date().getFullYear()}</span> C4 Consulting</p>
          <div className="flex gap-6">
            <a href="mailto:chris@consultc4.com" className="hover:text-panel-foreground">chris@consultc4.com</a>
            <Link to="/privacy" className="hover:text-panel-foreground">Privacy</Link>
            <Link to="/" className="hover:text-panel-foreground">C4</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default CampaignLanding;
