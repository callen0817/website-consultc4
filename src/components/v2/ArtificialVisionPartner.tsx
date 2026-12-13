import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import avLogo from "@/assets/artificial-vision-logo-white.png";
import scanarMPhoto from "@/assets/scanar-m.jpg";

const scanarMHighlights = [
  { value: "96 ch · 360° × 90°", label: "RoboSense Airy LiDAR" },
  { value: "856,320 pts/s", label: "10 Hz · 60 m max / 30 m @ 10%" },
  { value: "1/4-20 Mount", label: "Handheld · Backpack · Hardhat · Tripod" },
  { value: "SMSDC / NMSDC MBE", label: "Authorized reseller & procurement" },
];

const ArtificialVisionPartner = () => (
  <section id="artificial-vision" aria-labelledby="av-partner-title" className="scroll-mt-20 border-t border-panel-border bg-panel-elevated">
    <div className="mx-auto max-w-6xl px-6 py-20 sm:py-24">
      <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-6">
          <div className="flex items-center gap-5">
            <img
              src={avLogo}
              alt="Artificial Vision logo"
              width={88}
              height={144}
              loading="lazy"
              decoding="async"
              className="h-20 w-14 shrink-0 object-contain"
            />
            <div>
              <p className="mono text-[11px] uppercase tracking-[0.16em] text-accent">
                Authorized MBE partner &amp; reseller
              </p>
              <h2 id="av-partner-title" className="mt-2 font-display text-3xl leading-tight sm:text-4xl">
                Artificial Vision
              </h2>
            </div>
          </div>

          <p className="mt-6 text-lg leading-relaxed">
            C4 Consulting is an SMSDC / NMSDC certified minority business enterprise (MBE) and authorized reseller of Artificial Vision hardware and software.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-panel-muted">
            Procure <strong className="font-normal text-panel-foreground">AV scanAR M</strong> capture hardware alongside AV Synthesis, AV Scan and the Artificial Vision software suite through C4 Consulting — supporting enterprise, institutional and government supplier diversity requirements with field-tested onboarding.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-panel-muted">
            <strong className="font-normal text-panel-foreground">AV scanAR M</strong> connects an external RoboSense Airy LiDAR directly to a compatible iPhone or iPad powered by AV SLAM, using the host&apos;s native cameras and sensors with universal 1/4-20 mounting. Custom LiDAR solutions and tailored sensor configurations are also possible — inquire for more.
          </p>

          <div className="mt-7 grid gap-px border border-panel-border bg-panel-border sm:grid-cols-2">
            {scanarMHighlights.map((item) => (
              <div key={item.value} className="bg-panel px-4 py-3.5">
                <p className="font-display text-sm tracking-tight text-panel-foreground">{item.value}</p>
                <p className="mt-1 mono text-[10px] uppercase tracking-[0.12em] text-panel-muted">{item.label}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-5">
            <Link
              to="/contact?service=AV%20scanAR%20M%20Hardware"
              className="inline-flex items-center gap-3 rounded-full bg-panel-foreground px-7 py-3.5 text-sm tracking-tight text-panel transition-transform duration-300 hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Inquire about AV scanAR M
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/contact?service=Custom%20LiDAR%20Solutions"
              className="inline-flex items-center gap-1.5 mono text-[11px] uppercase tracking-[0.16em] text-panel-foreground hover:text-accent transition-colors"
            >
              Custom LiDAR Solutions
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <a
              href="https://artificialviz.com/scanar#scanar-m"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 mono text-[11px] uppercase tracking-[0.16em] text-accent hover:text-panel-foreground transition-colors"
            >
              Explore Artificial Vision
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="border border-panel-border bg-panel">
            <div className="bg-white p-4 sm:p-6">
              <img
                src={scanarMPhoto}
                alt="AV scanAR M LiDAR mount shown attached to an iPad, front mount view, and side profile"
                width={1024}
                height={576}
                loading="lazy"
                decoding="async"
                className="h-auto w-full object-contain"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-panel-border bg-panel px-5 py-3.5">
              <span className="mono text-[10px] uppercase tracking-[0.14em] text-panel-muted">
                AV scanAR M · Mounted on iPad, front, and side views
              </span>
              <span className="mono text-[10px] uppercase tracking-[0.14em] text-accent">
                BYO iPhone / iPad · External LiDAR
              </span>
            </div>
            <p className="border-t border-panel-border bg-panel-elevated px-5 py-3 text-xs leading-relaxed text-panel-muted">
              Airy component values are not complete-system ratings. External LiDAR operation and simultaneous display/power require host-specific testing.
            </p>
          </div>
        </div>
      </div>
    </div>
  </section>
);

export default ArtificialVisionPartner;