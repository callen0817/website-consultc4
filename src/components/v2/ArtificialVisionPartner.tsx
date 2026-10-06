import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import avLogo from "@/assets/artificial-vision-logo-white.png.asset.json";

const ArtificialVisionPartner = () => (
  <section aria-labelledby="av-partner-title" className="border-t border-panel-border bg-panel-elevated">
    <div className="mx-auto grid max-w-6xl gap-10 px-6 py-20 sm:py-24 lg:grid-cols-12 lg:items-center">
      <div className="flex items-center gap-6 lg:col-span-4">
        <img src={avLogo.url} alt="Artificial Vision logo" width={88} height={144} loading="lazy" decoding="async" className="h-28 w-20 shrink-0 object-contain" />
        <h2 id="av-partner-title" className="font-display text-3xl leading-tight sm:text-4xl">Artificial Vision</h2>
      </div>
      <div className="lg:col-span-8">
        <p className="mono text-[11px] uppercase tracking-[0.16em] text-accent">Authorized partner &amp; reseller</p>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed">C4 Consulting is an authorized partner and reseller of Artificial Vision hardware and software.</p>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-panel-muted">Artificial Vision develops technology for the built environment, including AV Pre-VDC for construction document intelligence, AV Scan for spatial capture, and scanAR capture hardware. Explore the products and current availability directly with Artificial Vision.</p>
        <Button asChild variant="link" className="mt-6 h-auto whitespace-normal px-0 py-2 text-accent">
          <a href="https://artificialviz.lovable.app" target="_blank" rel="noopener noreferrer">Explore Artificial Vision <ArrowUpRight aria-hidden="true" /></a>
        </Button>
      </div>
    </div>
  </section>
);

export default ArtificialVisionPartner;