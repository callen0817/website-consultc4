import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import V2Layout from "@/components/v2/V2Layout";
import scanarMPhoto from "@/assets/scanar-m.jpg";
import { SITE } from "@/seo/content";
import { JsonLd, breadcrumb } from "@/seo/Seo";

const crumbs = [{ name: "Home", path: "/" }, { name: "Contact", path: "/contact" }];
const SCANAR_M_SERVICE = "AV scanAR M Hardware (Authorized MBE Reseller)";
const CUSTOM_LIDAR_SERVICE = "Custom LiDAR Solutions";

const V2Contact = () => {
  const [searchParams] = useSearchParams();
  const [service, setService] = useState("");

  useEffect(() => {
    const requested = searchParams.get("service");
    if (requested) setService(requested);
  }, [searchParams]);

  const isScanarInquiry = /scanar|artificial vision/i.test(service);
  const isCustomLidarInquiry = /custom\s+lidar/i.test(service);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const chosenService = service || String(form.get("service") || "General");
    const subject = encodeURIComponent(`Project inquiry — ${chosenService}`);
    const body = encodeURIComponent(
      `Name: ${form.get("name")}\n` +
        `Company: ${form.get("company")}\n` +
        `Email: ${form.get("email")}\n` +
        `Phone: ${form.get("phone")}\n` +
        `Project location: ${form.get("location")}\n` +
        `Service of interest: ${chosenService}\n\n` +
        `Project details:\n${form.get("details")}\n`
    );
    window.location.href = `mailto:chris@consultc4.com?subject=${subject}&body=${body}`;
  };

  const field =
    "w-full border border-panel-border bg-panel-elevated px-4 py-3 text-sm text-panel-foreground outline-none transition-colors focus:border-accent";
  const labelClass = "mono text-[11px] uppercase tracking-[0.14em] text-panel-muted";

  return (
    <V2Layout>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "ContactPage",
            name: "Contact C4 Consulting",
            url: `${SITE}/contact`,
            description: "Contact C4 Consulting about laser scanning, Scan-to-BIM, point cloud to BIM/CAD, remote BIM production, AV scanAR M hardware or custom LiDAR solutions.",
          },
          breadcrumb(crumbs),
        ]}
      />

      <section className="border-b border-panel-border">
        <div className="mx-auto max-w-6xl px-6 pb-16 pt-32 sm:pt-40">
          <p className="mono text-[11px] uppercase tracking-[0.2em] text-accent">Contact</p>
          <h1 className="mt-6 max-w-2xl font-display text-4xl leading-[1.02] tracking-tight sm:text-6xl">
            Talk to C4
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-panel-muted">
            Describe the environment, the schedule, and what the data has to support — or inquire
            about AV scanAR M hardware and custom LiDAR solutions through C4. Prefer an
            instant capture plan and estimate range?{" "}
            <Link to="/scan" className="text-accent hover:text-panel-foreground">
              Scan My Property
            </Link>
            .
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-12 px-6 py-20 lg:grid-cols-12">
        <div className="space-y-10 lg:col-span-4">
          <div className="space-y-3">
            <h2 className={labelClass}>Direct</h2>
            <p className="text-sm">
              <a href="mailto:chris@consultc4.com" className="hover:text-accent">chris@consultc4.com</a>
            </p>
          </div>
          <div className="space-y-3">
            <h2 className={labelClass}>Coverage</h2>
            <p className="text-sm leading-relaxed text-panel-muted">
              New York City · Los Angeles · Washington DC, Maryland and Virginia · Houston · Miami ·
              Orlando · Dallas · Las Vegas · London · Caribbean
            </p>
          </div>
          <div className="space-y-3">
            <h2 className={labelClass}>Certification</h2>
            <p className="text-sm leading-relaxed text-panel-muted">
              NMSDC / SMSDC certified minority business enterprise. Available for supplier diversity
              and government procurement requirements.
            </p>
          </div>
          <div className="space-y-3 border-t border-panel-border pt-8">
            <h2 className={labelClass}>Authorized MBE Reseller &amp; Custom LiDAR</h2>
            <p className="text-sm leading-relaxed text-panel-muted">
              C4 Consulting is an authorized minority-certified reseller of Artificial Vision
              hardware and software, including <span className="text-panel-foreground">AV scanAR M</span>.
              Custom LiDAR solutions are also possible for specialized deployments — inquire for more.
            </p>
            <div className="flex flex-col items-start gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setService(SCANAR_M_SERVICE)}
                className="mono text-[11px] uppercase tracking-[0.16em] text-accent hover:text-panel-foreground transition-colors"
              >
                Inquire about AV scanAR M →
              </button>
              <button
                type="button"
                onClick={() => setService(CUSTOM_LIDAR_SERVICE)}
                className="mono text-[11px] uppercase tracking-[0.16em] text-panel-foreground hover:text-accent transition-colors"
              >
                Inquire about custom LiDAR solutions →
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8">
          {isScanarInquiry && (
            <div className="mb-8 max-w-2xl border border-panel-border bg-panel-elevated">
              <div className="grid gap-5 p-5 sm:grid-cols-12 sm:items-center">
                <div className="bg-white p-2 sm:col-span-5">
                  <img
                    src={scanarMPhoto}
                    alt="AV scanAR M LiDAR mount shown attached to an iPad, front mount view, and side profile"
                    width={1024}
                    height={576}
                    className="h-auto w-full object-contain"
                  />
                </div>
                <div className="space-y-2 sm:col-span-7">
                  <p className="mono text-[10px] uppercase tracking-[0.16em] text-accent">
                    Authorized MBE Reseller · Artificial Vision
                  </p>
                  <p className="font-display text-lg tracking-tight">AV scanAR M Hardware Inquiry</p>
                  <p className="text-xs leading-relaxed text-panel-muted">
                    Procure AV scanAR M through C4 Consulting (SMSDC / NMSDC certified MBE). Share
                    quantity, mounting needs, compatible iPhone/iPad host and any supplier-diversity
                    procurement details below.
                  </p>
                </div>
              </div>
            </div>
          )}

          {isCustomLidarInquiry && !isScanarInquiry && (
            <div className="mb-8 max-w-2xl border border-panel-border bg-panel-elevated p-5">
              <p className="mono text-[10px] uppercase tracking-[0.16em] text-accent">
                Custom LiDAR Solutions · C4 Consulting
              </p>
              <p className="mt-2 font-display text-lg tracking-tight">Tailored LiDAR Hardware &amp; Capture Configurations</p>
              <p className="mt-2 text-xs leading-relaxed text-panel-muted">
                Custom LiDAR solutions are possible for specialized environments, mounting
                requirements, sensor pairings and enterprise or government MBE procurement. Share
                your use case and constraints below.
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="max-w-2xl space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <label htmlFor="name" className={labelClass}>Name</label>
                <input id="name" name="name" required className={field} />
              </div>
              <div className="space-y-2">
                <label htmlFor="company" className={labelClass}>Company</label>
                <input id="company" name="company" className={field} />
              </div>
              <div className="space-y-2">
                <label htmlFor="email" className={labelClass}>Email</label>
                <input id="email" name="email" type="email" required className={field} />
              </div>
              <div className="space-y-2">
                <label htmlFor="phone" className={labelClass}>Phone</label>
                <input id="phone" name="phone" className={field} />
              </div>
              <div className="space-y-2">
                <label htmlFor="location" className={labelClass}>Project location</label>
                <input id="location" name="location" className={field} />
              </div>
              <div className="space-y-2">
                <label htmlFor="service" className={labelClass}>Service or hardware of interest</label>
                <input
                  id="service"
                  name="service"
                  value={service}
                  onChange={(e) => setService(e.target.value)}
                  placeholder="e.g. Scan-to-BIM, Custom LiDAR Solutions, AV scanAR M Hardware"
                  className={field}
                />
              </div>
            </div>
            <div className="space-y-2">
              <label htmlFor="details" className={labelClass}>Project or hardware inquiry details</label>
              <textarea
                id="details"
                name="details"
                rows={6}
                placeholder={
                  isScanarInquiry
                    ? "Quantity, preferred mounting (handheld, hardhat, backpack, tripod), iPhone/iPad host and any MBE procurement requirements."
                    : isCustomLidarInquiry
                      ? "Environment, sensor or mounting requirements, target deliverables, host/compute needs and any MBE procurement details."
                      : undefined
                }
                className={field}
              />
            </div>
            <button
              type="submit"
              className="rounded-full bg-panel-foreground px-8 py-3.5 text-panel text-sm tracking-tight transition-transform hover:scale-[1.02]"
            >
              Send inquiry
            </button>
          </form>
        </div>
      </section>
    </V2Layout>
  );
};

export default V2Contact;
