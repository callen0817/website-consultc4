import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import V2Layout from "@/components/v2/V2Layout";
import { supabase } from "@/integrations/supabase/client";
import { captureAttribution, sessionId, trackEvent } from "@/lib/funnel";
import { CASE_STUDIES, SITE } from "@/seo/content";
import { IMAGES } from "@/seo/images";
import { JsonLd, breadcrumb, provider } from "@/seo/Seo";
import { Block, Crumbs, LinkGrid, List } from "./SeoPages";

/* ------------------------------------------------------------ shared */

type Field =
  | { key: string; label: string; type: "text" | "email" | "textarea"; required?: boolean; placeholder?: string }
  | { key: string; label: string; type: "select"; options: string[]; required?: boolean };

const inputCls =
  "mt-2 w-full border border-panel-border bg-panel px-4 py-3 text-panel-foreground placeholder:text-panel-muted focus:border-accent focus:outline-none";

const Intake = ({
  interest, title, fields, submitLabel, projectLabelKey,
}: { interest: "PORTFOLIO_CAPTURE" | "PROGRESS_CAPTURE"; title: string; fields: Field[]; submitLabel: string; projectLabelKey?: string }) => {
  const [values, setValues] = useState<Record<string, string>>({});
  const [honeypot, setHoneypot] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");
  const set = (k: string, v: string) => setValues((x) => ({ ...x, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("saving");
    const a = captureAttribution();
    const labelled = fields.map((f) => `${f.label}: ${values[f.key] || "—"}`).join("\n");
    const { data, error } = await supabase.functions.invoke("submit-lead", {
      body: {
        honeypot,
        pricingContext: { mode: "CUSTOM_REVIEW" },
        lead: {
          service_interest: interest,
          project_type: interest,
          client_name: values.name,
          company_name: values.organization || null,
          email: values.email,
          notes: labelled.slice(0, 2000),
          timeline: (values.timing || values.duration || "").slice(0, 80) || null,
          city: projectLabelKey ? (values[projectLabelKey] || "").slice(0, 120) || null : null,
          has_existing_data: values.existingData ? values.existingData.slice(0, 40) : null,
          size_unknown: true,
          answers: { interest, ...values },
          pricing_mode: "CUSTOM_REVIEW",
          session_id: sessionId(),
          lead_source: a.lead_source, campaign: a.campaign, campaign_slug: a.campaign_slug, campaign_id: a.campaign_id,
          landing_variant: a.landing_variant, landing_page: a.landing_page,
          utm_source: a.utm_source, utm_medium: a.utm_medium, utm_campaign: a.utm_campaign,
          utm_content: a.utm_content, utm_term: a.utm_term, referrer: a.referrer,
        },
      },
    });
    if (error || !data?.ok) {
      setState("error");
      setMsg(data?.error ?? "We couldn't send your request. Please try again or email chris@consultc4.com.");
      return;
    }
    trackEvent("contact_captured", { payload: { interest } });
    setState("done");
    setMsg(`Thank you. C4 will be in touch to schedule a conversation. Reference ${data.reference}.`);
  };

  return (
    <section id="intake" className="scroll-mt-24 border-b border-panel-border bg-panel-elevated">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-20 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <h2 className="font-display text-3xl tracking-tight sm:text-4xl">{title}</h2>
          <p className="mt-4 text-panel-muted">A few questions to start the conversation. No scanner knowledge needed, and no automatic quote — C4 follows up to discuss scope.</p>
        </div>
        {state === "done" ? (
          <p role="status" className="text-lg lg:col-span-8">{msg}</p>
        ) : (
          <form onSubmit={submit} className="grid gap-5 sm:grid-cols-2 lg:col-span-8">
            <input type="text" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} className="hidden" aria-hidden />
            {fields.map((f) => (
              <label key={f.key} className={`block text-sm ${f.type === "textarea" ? "sm:col-span-2" : ""}`}>
                <span className="mono text-[11px] uppercase tracking-[0.14em] text-panel-muted">{f.label}{f.required ? " *" : ""}</span>
                {f.type === "select" ? (
                  <select required={f.required} value={values[f.key] ?? ""} onChange={(e) => set(f.key, e.target.value)} className={inputCls}>
                    <option value="">Select…</option>
                    {f.options.map((o) => <option key={o}>{o}</option>)}
                  </select>
                ) : f.type === "textarea" ? (
                  <textarea rows={4} maxLength={1200} value={values[f.key] ?? ""} onChange={(e) => set(f.key, e.target.value)} className={inputCls} placeholder={f.placeholder} />
                ) : (
                  <input type={f.type} required={f.required} maxLength={160} value={values[f.key] ?? ""} onChange={(e) => set(f.key, e.target.value)} className={inputCls} placeholder={f.placeholder} />
                )}
              </label>
            ))}
            <div className="sm:col-span-2">
              <button type="submit" disabled={state === "saving"} className="inline-flex items-center rounded-full bg-panel-foreground px-8 py-4 text-panel tracking-tight transition-transform hover:scale-[1.03] disabled:opacity-60">
                {state === "saving" ? "Sending…" : submitLabel}
              </button>
              {state === "error" && <p role="alert" className="mt-4 text-sm text-destructive">{msg}</p>}
            </div>
          </form>
        )}
      </div>
    </section>
  );
};

const Flow = ({ steps }: { steps: string[] }) => (
  <ol className="flex flex-wrap items-center gap-x-3 gap-y-3">
    {steps.map((s, i) => (
      <li key={s} className="flex items-center gap-3">
        <span className="border border-panel-border px-4 py-2 mono text-[11px] uppercase tracking-[0.14em] text-panel-foreground">{s}</span>
        {i < steps.length - 1 && <span aria-hidden className="text-accent">→</span>}
      </li>
    ))}
  </ol>
);

const ProgramHero = ({ crumbs, eyebrow, h1, lines, lede, primary, secondaryHref, secondary, image, alt }: {
  crumbs: { name: string; path: string }[]; eyebrow: string; h1: string; lines: string[]; lede: string;
  primary: string; secondary: string; secondaryHref: string; image: string; alt: string;
}) => (
  <section className="border-b border-panel-border">
    <div className="mx-auto grid max-w-6xl gap-10 px-6 pb-16 pt-28 sm:pt-36 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <Crumbs items={crumbs} />
        <p className="mt-8 mono text-[11px] uppercase tracking-[0.2em] text-accent">{eyebrow}</p>
        <h1 className="mt-5 font-display text-4xl leading-[1.02] tracking-tight sm:text-6xl">{h1}</h1>
        <p className="mt-6 font-display text-2xl leading-snug text-panel-foreground">
          {lines.map((l) => <span key={l} className="block">{l}</span>)}
        </p>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-panel-muted">{lede}</p>
        <div className="mt-10 flex flex-wrap items-center gap-6">
          <a href="#intake" onClick={() => trackEvent("cta_clicked", { payload: { label: primary } })} className="inline-flex items-center rounded-full bg-panel-foreground px-8 py-4 text-panel tracking-tight transition-transform hover:scale-[1.03]">{primary}</a>
          <a href={secondaryHref} className="mono text-[11px] uppercase tracking-[0.18em] text-panel-muted hover:text-panel-foreground">{secondary}</a>
        </div>
      </div>
      <div className="lg:col-span-5">
        <img src={image} alt={alt} width={1200} height={900} fetchPriority="high" decoding="async" className="aspect-[4/3] w-full object-cover opacity-80" />
      </div>
    </div>
  </section>
);

const Cards = ({ items }: { items: { k: string; v: string }[] }) => (
  <div className="grid gap-px bg-panel-border sm:grid-cols-2">
    {items.map((i) => (
      <div key={i.k} className="bg-panel p-5">
        <h3 className="font-display text-xl tracking-tight text-panel-foreground">{i.k}</h3>
        <p className="mt-2 text-sm">{i.v}</p>
      </div>
    ))}
  </div>
);

const Evidence = () => (
  <Block title="Selected work">
    <p className="mb-6">Individual C4 projects that show the capture and modeling work a program is built from. These are single engagements, not portfolio or recurring contracts.</p>
    <LinkGrid paths={CASE_STUDIES.map((c) => c.path)} />
  </Block>
);

const useProgramLanding = (variant: string) => {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    captureAttribution({ landingVariant: variant });
    trackEvent("landing_viewed", { payload: { page: variant } });
  }, [variant]);
};

const serviceLd = (name: string, path: string, description: string, serviceType: string) => ({
  "@context": "https://schema.org", "@type": "Service", name, serviceType, description, url: `${SITE}${path}`, provider,
});

const CORE_SERVICES = [
  "/services/3d-laser-scanning", "/services/lidar-scanning", "/services/reality-capture", "/services/scan-to-bim",
  "/services/point-cloud-to-bim", "/services/point-cloud-to-cad", "/services/existing-conditions",
  "/services/as-built-documentation", "/services/matterport", "/services/drone-photogrammetry",
];

/* ------------------------------------------------------------ portfolio */

export const PortfolioCapturePage = () => {
  useProgramLanding("portfolio-capture");
  const path = "/services/portfolio-capture";
  const crumbs = [{ name: "Home", path: "/" }, { name: "Services", path: "/services" }, { name: "Portfolio Capture", path }];
  return (
    <V2Layout>
      <JsonLd data={[serviceLd("C4 Portfolio Capture", path, "Multi-site reality capture and Scan-to-BIM programs coordinated through one standardized workflow.", "Portfolio reality capture and Scan-to-BIM programs"), breadcrumb(crumbs)]} />
      <ProgramHero
        crumbs={crumbs} eyebrow="Portfolio Capture" h1="Capture your entire portfolio."
        lines={["One reality-capture partner.", "Multiple properties.", "Consistent standards."]}
        lede="From individual buildings to multi-market portfolios, C4 coordinates reality capture and digital deliverables through one standardized workflow."
        primary="Discuss Your Portfolio" secondary="Explore the workflow" secondaryHref="#workflow"
        image={IMAGES.building} alt="Commercial building documented with a measured reality-capture overlay"
      />
      <Block title="The problem with one provider per property">
        <p className="mb-6">Organizations that manage many locations often end up sourcing capture property by property. The result is usually:</p>
        <List items={["Different capture providers and equipment", "Different field standards and file structures", "Inconsistent deliverables and BIM/CAD standards", "Repeated onboarding for every project", "Fragmented project communication"]} />
        <p className="mt-6">C4 Portfolio Capture gives you one relationship that coordinates capture, documentation and digital deliverables across your portfolio.</p>
      </Block>
      <section id="workflow" className="scroll-mt-24 border-b border-panel-border">
        <div className="mx-auto max-w-6xl px-6 py-16">
          <h2 className="font-display text-3xl tracking-tight sm:text-4xl">One C4 workflow.</h2>
          <div className="mt-10"><Flow steps={["Portfolio", "Locations", "Capture", "QA", "Point cloud", "BIM / CAD / Documentation", "Delivery"]} /></div>
          <div className="mt-12"><List items={["One relationship and one point of contact", "Standardized scope and consistent capture requirements", "Centralized technical oversight and repeatable QA", "Consistent deliverable standards across locations", "Multi-location scheduling and coordination"]} /></div>
        </div>
      </section>
      <Block title="What can be standardized">
        <p className="mb-6">Standards are set to your program's requirements, then applied to every location.</p>
        <List items={["Capture requirements", "Coordinate and orientation conventions, where applicable", "File naming and folder structure", "Point-cloud delivery formats", "BIM and CAD standards", "LOD and accuracy requirements", "Documentation standards and QA expectations", "Delivery structure"]} />
      </Block>
      <Block title="Portfolio use cases">
        <Cards items={[
          { k: "Retail", v: "Store surveys, renovation programs and rollout documentation." },
          { k: "Hospitality", v: "Hotels, resorts and multi-property renovation programs." },
          { k: "Commercial real estate", v: "Portfolio documentation, renovations, acquisitions and facility records." },
          { k: "Facilities", v: "Repeatable existing-condition documentation across operating properties." },
          { k: "Architecture / engineering", v: "Multi-site survey programs that support standardized design work." },
          { k: "Construction", v: "Existing conditions, renovation programs and repeat project documentation." },
          { k: "Industrial", v: "Facilities and sites that need consistent capture standards." },
          { k: "Property management", v: "Digital documentation across managed properties." },
        ]} />
      </Block>
      <Block title="Services within a program"><LinkGrid paths={CORE_SERVICES} /></Block>
      <Block title="Already have scans?">
        <p>Portfolio Capture also works with point-cloud data you already own. Supply existing scans for centralized BIM/CAD production without recapturing every property — for C4-captured properties, client-supplied data, or a mix of both.</p>
        <p className="mt-4">Supplied data is reviewed for suitability first; not every dataset will support every deliverable.</p>
        <div className="mt-6"><LinkGrid paths={["/remote-bim", "/remote-point-cloud-to-bim"]} /></div>
      </Block>
      <Block title="Multi-market delivery">
        <p>C4 coordinates physical capture across multiple markets through its operating network, and provides remote BIM and CAD production independent of where the capture happens.</p>
        <div className="mt-6"><LinkGrid paths={["/locations"]} /></div>
      </Block>
      <Block title="Technology-enabled workflows">
        <p>Portfolio programs run on modern reality-capture technology and structured, repeatable capture, QA and delivery workflows — so project information stays centralized and consistent from the first location to the last.</p>
      </Block>
      <Block title="Multiple projects. One documentation standard.">
        <p>For organizations with several active construction or renovation projects, Portfolio Capture and Progress Capture work together: recurring capture at each location, delivered to one standard.</p>
        <div className="mt-6"><LinkGrid paths={["/services/progress-capture"]} /></div>
      </Block>
      <Evidence />
      <Intake
        interest="PORTFOLIO_CAPTURE" title="Discuss your portfolio." submitLabel="Discuss Your Portfolio"
        fields={[
          { key: "organization", label: "Organization", type: "text", required: true },
          { key: "name", label: "Name", type: "text", required: true },
          { key: "email", label: "Email", type: "email", required: true },
          { key: "locations", label: "Approximate number of properties / sites", type: "select", options: ["2–5", "6–20", "21–50", "50+", "Unknown"] },
          { key: "markets", label: "Primary markets / regions", type: "text" },
          { key: "types", label: "Property / site types", type: "text", placeholder: "e.g. retail stores, hotels, offices" },
          { key: "services", label: "Services needed", type: "text", placeholder: "e.g. scanning, Scan-to-BIM, CAD" },
          { key: "existingData", label: "Existing scan data?", type: "select", options: ["Yes", "Some properties", "No", "Not sure"] },
          { key: "timing", label: "Approximate program timing", type: "select", options: ["Within 3 months", "3–6 months", "6–12 months", "Planning / exploring"] },
          { key: "description", label: "Brief description", type: "textarea" },
        ]}
      />
    </V2Layout>
  );
};

/* ------------------------------------------------------------ progress */

export const ProgressCapturePage = () => {
  useProgramLanding("progress-capture");
  const path = "/services/progress-capture";
  const crumbs = [{ name: "Home", path: "/" }, { name: "Services", path: "/services" }, { name: "Progress Capture", path }];
  return (
    <V2Layout>
      <JsonLd data={[serviceLd("C4 Progress Capture", path, "Recurring reality capture and documentation throughout construction and renovation.", "Construction progress capture and documentation"), breadcrumb(crumbs)]} />
      <ProgramHero
        crumbs={crumbs} eyebrow="Progress Capture" h1="Capture the project as it changes."
        lines={["Baseline.", "Milestones.", "Progress.", "Closeout."]}
        lede="Create a consistent digital record of project conditions from one stage to the next."
        primary="Plan Progress Capture" secondary="See how it works" secondaryHref="#how"
        image={IMAGES.site} alt="Aerial view of an active construction site"
      />
      <section id="how" className="scroll-mt-24 border-b border-panel-border">
        <div className="mx-auto max-w-6xl px-6 py-16">
          <h2 className="font-display text-3xl tracking-tight sm:text-4xl">One capture documents a moment. Progress Capture documents many.</h2>
          <p className="mt-6 max-w-2xl text-panel-muted">C4 returns at defined intervals or milestones. Each capture becomes part of a chronological project record.</p>
          <div className="mt-10"><Flow steps={["Baseline", "Capture 01", "Capture 02", "Capture 03", "Closeout"]} /></div>
          <div className="mt-10"><Flow steps={["Project", "Baseline", "Repeat capture", "Process / QA", "Organized digital record", "Closeout"]} /></div>
          <p className="mt-10 max-w-2xl text-sm text-panel-muted">For BIM/CAD programs, each capture can feed a scoped drawing or model update:</p>
          <div className="mt-4"><Flow steps={["Capture", "Point cloud", "Model / drawing update", "Next capture"]} /></div>
          <p className="mt-4 max-w-2xl text-sm text-panel-muted">Model and drawing updates are scoped per program; they are not included automatically with every capture.</p>
        </div>
      </section>
      <Block title="When to capture">
        <p className="mb-6">The schedule is set to the project — not every project needs every interval.</p>
        <List items={["Weekly, biweekly or monthly", "At project milestones", "Before and after demolition", "Before concealment of walls and ceilings", "Before and after installation", "Before turnover and at closeout"]} />
      </Block>
      <Block title="What C4 can document">
        <List items={["Existing conditions", "Demolition and construction progress", "MEP installation and above-ceiling conditions", "Wall and ceiling conditions before concealment", "Visible structural conditions", "Equipment installation", "Facade and exterior progress", "Site conditions", "Renovation progress and closeout conditions"]} />
      </Block>
      <Block title="Deliverables">
        <p className="mb-6">Depending on the project, a program can include a combination of:</p>
        <List items={["Registered point clouds and 3D laser scan data", "Visual documentation", "Matterport navigable documentation", "Existing-condition records", "CAD and BIM, when scoped", "Aerial / drone documentation where appropriate"]} />
      </Block>
      <Block title="Why recurring capture">
        <List items={["Consistent documentation with the same methodology each visit", "A historical record of the project", "Visibility into conditions at different stages", "Documentation before work is concealed", "Better information for remote stakeholders", "Organized closeout records"]} />
      </Block>
      <Block title="Program structure">
        <Cards items={[
          { k: "Fixed interval", v: "Weekly, biweekly or monthly capture." },
          { k: "Milestone based", v: "Baseline, demolition, rough-in, pre-close, closeout." },
          { k: "Custom", v: "A schedule built around your project." },
        ]} />
      </Block>
      <Block title="Project types">
        <p>Commercial construction, renovation, tenant improvements, hospitality renovation, retail rollouts, multifamily, industrial and facility work, institutional projects, MEP-intensive projects, facade and exterior work, and site development.</p>
      </Block>
      <Block title="Capture technology">
        <p className="mb-6">You don't choose the hardware. C4 selects the method — 3D laser scanning, LiDAR, mobile mapping, Matterport, photography or drone photogrammetry — based on conditions, accuracy, frequency, access, site size and deliverables.</p>
        <LinkGrid paths={["/services/3d-laser-scanning", "/services/lidar-scanning", "/services/reality-capture", "/services/matterport", "/services/drone-photogrammetry", "/services/existing-conditions"]} />
      </Block>
      <Block title="Multiple projects. One documentation standard.">
        <p>Running several active projects? Progress Capture combines with Portfolio Capture to coordinate recurring capture across multiple locations under one standard.</p>
        <div className="mt-6"><LinkGrid paths={["/services/portfolio-capture"]} /></div>
      </Block>
      <Evidence />
      <Intake
        interest="PROGRESS_CAPTURE" title="Plan progress capture." submitLabel="Plan Progress Capture" projectLabelKey="location"
        fields={[
          { key: "organization", label: "Organization", type: "text", required: true },
          { key: "name", label: "Name", type: "text", required: true },
          { key: "email", label: "Email", type: "email", required: true },
          { key: "project", label: "Project name", type: "text" },
          { key: "location", label: "Project location", type: "text", placeholder: "City, state" },
          { key: "size", label: "Approximate project size", type: "text", placeholder: "e.g. 60,000 SF or 12 acres" },
          { key: "type", label: "Project type", type: "text", placeholder: "e.g. hotel renovation" },
          { key: "stage", label: "Current project stage", type: "select", options: ["Pre-construction", "Demolition", "Structure", "Rough-in", "Finishes", "Closeout"] },
          { key: "frequency", label: "Desired capture frequency", type: "select", options: ["Weekly", "Biweekly", "Monthly", "Milestones", "Not sure"] },
          { key: "duration", label: "Approximate project duration", type: "text", placeholder: "e.g. 14 months" },
          { key: "deliverables", label: "Desired documentation / deliverables", type: "text", placeholder: "e.g. point clouds, Matterport, BIM" },
          { key: "description", label: "Brief description", type: "textarea" },
        ]}
      />
    </V2Layout>
  );
};

export const ProgramLink = ({ to, children }: { to: string; children: React.ReactNode }) => (
  <Link to={to} className="mono text-[11px] uppercase tracking-[0.16em] text-panel-muted hover:text-panel-foreground">{children}</Link>
);
