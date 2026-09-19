import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import logoWhite from "@/assets/logo.png";
import { supabase } from "@/integrations/supabase/client";
import { captureAttribution, trackEvent } from "@/lib/funnel";
import { recommendCapture, type Deliverable, type ProjectInput, type ProjectType } from "@/lib/captureRecommendation";
import { buildEstimate, money } from "@/lib/estimate";
import { COMMERCIAL } from "@/config/businessRules";
import { toast } from "@/hooks/use-toast";

const STORAGE = "c4_configurator_state";

const projectTypes: { id: ProjectType; label: string }[] = [
  { id: "home", label: "Home" },
  { id: "commercial", label: "Commercial Building" },
  { id: "interior", label: "Interior Space" },
  { id: "facade", label: "Exterior / Facade" },
  { id: "site", label: "Site / Land" },
  { id: "roof", label: "Roof" },
  { id: "infrastructure", label: "Infrastructure" },
  { id: "other", label: "Other" },
];

const deliverableOptions: { id: Deliverable; label: string }[] = [
  { id: "existing-conditions", label: "Existing Conditions" },
  { id: "3d-model", label: "3D Model" },
  { id: "cad-floor-plans", label: "CAD / Floor Plans" },
  { id: "virtual-tour", label: "Virtual Tour" },
  { id: "progress-documentation", label: "Progress Documentation" },
  { id: "insurance-record", label: "Insurance / Record Documentation" },
  { id: "point-cloud", label: "Point Cloud" },
  { id: "drone-mapping", label: "Drone Mapping" },
  { id: "not-sure", label: "Not Sure" },
];

const timelines = ["As Soon As Possible", "Within 2 Weeks", "Within 30 Days", "Planning Ahead", "Specific Date"];
const formats = ["E57", "RCS", "LAS", "Matterport", "Point Cloud", "Drone Imagery", "Photos", "CAD", "PDF", "RVT", "IFC", "Other"];

const emptyInput: ProjectInput = {
  projectType: null,
  deliverables: [],
  sizeValue: null,
  sizeUnit: "sf",
  sizeUnknown: false,
  address: "",
  city: "",
  state: "",
  country: "",
  timeline: "",
  targetDate: "",
  hasExistingData: null,
  existingFormats: [],
};

const Shell = ({ children, progress, onBack }: { children: React.ReactNode; progress: number; onBack?: () => void }) => (
  <div className="flex min-h-[100svh] flex-col bg-panel text-panel-foreground">
    <header className="sticky top-0 z-40 border-b border-panel-border bg-panel/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-5">
        {onBack ? (
          <button onClick={onBack} aria-label="Go back" className="flex items-center gap-2 mono text-[11px] uppercase tracking-[0.16em] text-panel-muted hover:text-panel-foreground">
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
        ) : (
          <Link to="/v2" className="flex items-center gap-2">
            <img src={logoWhite} alt="C4 Consulting" className="h-5 w-auto" />
          </Link>
        )}
        <Link to="/v2" className="mono text-[11px] uppercase tracking-[0.16em] text-panel-muted hover:text-panel-foreground">
          Close
        </Link>
      </div>
      <div className="h-px w-full bg-panel-border">
        <div className="h-px bg-accent transition-all duration-500" style={{ width: `${progress}%` }} />
      </div>
    </header>
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-10 sm:py-16">{children}</main>
  </div>
);

const Question = ({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) => (
  <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
    <h1 className="font-display text-3xl leading-tight tracking-tight sm:text-5xl">{title}</h1>
    {hint && <p className="mt-3 text-sm text-panel-muted">{hint}</p>}
    <div className="mt-10">{children}</div>
  </div>
);

const Choice = ({ label, selected, onClick }: { label: string; selected?: boolean; onClick: () => void }) => (
  <button
    onClick={onClick}
    className={`flex min-h-[64px] w-full items-center justify-between rounded-xl border px-5 py-4 text-left text-lg tracking-tight transition-all duration-200 ${
      selected ? "border-accent bg-panel-elevated text-accent" : "border-panel-border hover:border-panel-foreground"
    }`}
  >
    {label}
    {selected && <Check className="h-5 w-5" />}
  </button>
);

const NextButton = ({ disabled, onClick, label = "Continue" }: { disabled?: boolean; onClick: () => void; label?: string }) => (
  <button
    disabled={disabled}
    onClick={onClick}
    className="mt-10 inline-flex w-full items-center justify-center gap-3 rounded-full bg-panel-foreground px-8 py-4 text-panel text-base transition-opacity disabled:opacity-35 sm:w-auto"
  >
    {label} <ArrowRight className="h-4 w-4" />
  </button>
);

const Configurator = () => {
  const [step, setStep] = useState(0);
  const [input, setInput] = useState<ProjectInput>(emptyInput);
  const [contact, setContact] = useState({ name: "", company: "", email: "", phone: "", notes: "" });
  const [saving, setSaving] = useState(false);
  const [savedRef, setSavedRef] = useState<string | null>(null);

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        setInput({ ...emptyInput, ...parsed.input });
        setContact((c) => ({ ...c, ...parsed.contact }));
      } catch { /* ignore */ }
    }
    captureAttribution();
    trackEvent("configurator_started");
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE, JSON.stringify({ input, contact }));
  }, [input, contact]);

  const askExisting = input.hasExistingData === "yes";
  const steps = ["type", "needs", "size", "location", "timeline", "existing", ...(askExisting ? ["formats"] : []), "contact", "plan"];
  const current = steps[Math.min(step, steps.length - 1)];
  const progress = ((step + 1) / steps.length) * 100;

  const reco = useMemo(() => recommendCapture(input), [input]);
  const estimate = useMemo(() => buildEstimate(input, reco), [input, reco]);

  const go = (n: number) => {
    setStep(n);
    trackEvent("configurator_step", { step: steps[Math.min(n, steps.length - 1)] });
    window.scrollTo({ top: 0 });
  };
  const next = () => go(step + 1);
  const back = step > 0 ? () => go(step - 1) : undefined;

  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  const submit = async () => {
    setSaving(true);
    const attribution = captureAttribution();
    // Reference is generated client-side: public visitors can create a request but
    // cannot read the leads table back.
    const reference = `C4-${new Date().toISOString().slice(2, 4)}${new Date().toISOString().slice(5, 7)}-${crypto
      .randomUUID()
      .replace(/-/g, "")
      .slice(0, 5)
      .toUpperCase()}`;
    const { error } = await supabase
      .from("leads")
      .insert({
        reference,
        status: "NEW",
        client_name: contact.name,
        company_name: contact.company || null,
        email: contact.email,
        phone: contact.phone || null,
        notes: contact.notes || null,
        project_type: input.projectType,
        deliverables: input.deliverables,
        size_value: input.sizeValue,
        size_unit: input.sizeUnit,
        size_unknown: input.sizeUnknown,
        address: input.address || null,
        city: input.city || null,
        state: input.state || null,
        country: input.country || null,
        timeline: input.timeline || null,
        target_date: input.targetDate || null,
        has_existing_data: input.hasExistingData,
        existing_formats: input.existingFormats,
        answers: input as never,
        recommended_method: reco.method,
        recommended_equipment: reco.equipment,
        recommendation_reasons: reco.reasons,
        recommended_deliverables: reco.deliverables,
        estimate_low: estimate.low,
        estimate_high: estimate.high,
        estimate_breakdown: estimate.lines as never,
        location_review_required: estimate.locationReviewRequired,
        internal_travel_cost: estimate.internal.travelCost,
        internal_bim_cost: estimate.internal.bimCost,
        internal_processing_hours: estimate.internal.processingHours,
        internal_gross_margin: estimate.internal.grossMargin,
        lead_source: attribution.lead_source,
        campaign: attribution.campaign,
        landing_variant: attribution.landing_variant,
        utm_source: attribution.utm_source,
        utm_medium: attribution.utm_medium,
        utm_campaign: attribution.utm_campaign,
        utm_content: attribution.utm_content,
        utm_term: attribution.utm_term,
        referrer: attribution.referrer,
      })
      .select("reference")
      .single();

    setSaving(false);
    if (error) {
      toast({ title: "We couldn't save your project", description: error.message, variant: "destructive" });
      return;
    }
    setSavedRef(data.reference);
    trackEvent("contact_captured");
    trackEvent("estimate_generated", { payload: { low: estimate.low, high: estimate.high } });
    next();
  };

  return (
    <>
      <Helmet>
        <title>Build My Capture Plan — C4 Consulting</title>
        <meta name="description" content="Answer a few questions and C4 will suggest the capture plan, deliverables and a preliminary estimate range." />
        <meta name="robots" content="noindex" />
      </Helmet>

      <Shell progress={progress} onBack={back}>
        {current === "type" && (
          <Question title="What are you working on?">
            <div className="grid gap-3 sm:grid-cols-2">
              {projectTypes.map((t) => (
                <Choice
                  key={t.id}
                  label={t.label}
                  selected={input.projectType === t.id}
                  onClick={() => {
                    setInput({ ...input, projectType: t.id });
                    setTimeout(next, 180);
                  }}
                />
              ))}
            </div>
          </Question>
        )}

        {current === "needs" && (
          <Question title="What do you need?" hint="Select everything that applies.">
            <div className="grid gap-3 sm:grid-cols-2">
              {deliverableOptions.map((o) => (
                <Choice
                  key={o.id}
                  label={o.label}
                  selected={input.deliverables.includes(o.id)}
                  onClick={() => setInput({ ...input, deliverables: toggle(input.deliverables, o.id) })}
                />
              ))}
            </div>
            <NextButton disabled={input.deliverables.length === 0} onClick={next} />
          </Question>
        )}

        {current === "size" && (
          <Question title="How large is it?">
            <div className="flex gap-3">
              {(["sf", "acres"] as const).map((u) => (
                <button
                  key={u}
                  onClick={() => setInput({ ...input, sizeUnit: u, sizeUnknown: false })}
                  className={`rounded-full border px-5 py-2 mono text-[11px] uppercase tracking-[0.16em] ${
                    input.sizeUnit === u && !input.sizeUnknown ? "border-accent text-accent" : "border-panel-border text-panel-muted"
                  }`}
                >
                  {u === "sf" ? "Square Feet" : "Acres"}
                </button>
              ))}
            </div>
            <label htmlFor="size" className="sr-only">Project size</label>
            <input
              id="size"
              type="number"
              inputMode="decimal"
              disabled={input.sizeUnknown}
              value={input.sizeValue ?? ""}
              onChange={(e) => setInput({ ...input, sizeValue: e.target.value === "" ? null : Number(e.target.value) })}
              placeholder={input.sizeUnit === "acres" ? "e.g. 12" : "e.g. 18,000"}
              className="mt-6 w-full border-b border-panel-border bg-transparent pb-4 font-display text-4xl tracking-tight outline-none placeholder:text-panel-muted/50 focus:border-accent disabled:opacity-30 sm:text-6xl"
            />
            <button
              onClick={() => setInput({ ...input, sizeUnknown: !input.sizeUnknown, sizeValue: null })}
              className={`mt-6 rounded-full border px-5 py-3 text-sm ${input.sizeUnknown ? "border-accent text-accent" : "border-panel-border text-panel-muted"}`}
            >
              I don't know
            </button>
            <NextButton disabled={!input.sizeUnknown && !input.sizeValue} onClick={next} />
          </Question>
        )}

        {current === "location" && (
          <Question title="Where is the project?" hint="C4 works worldwide.">
            <div className="space-y-4">
              <input
                aria-label="Street address"
                value={input.address}
                onChange={(e) => setInput({ ...input, address: e.target.value })}
                placeholder="Address"
                className="w-full border-b border-panel-border bg-transparent pb-3 text-xl outline-none placeholder:text-panel-muted/60 focus:border-accent"
              />
              <div className="grid gap-4 sm:grid-cols-3">
                <input aria-label="City" value={input.city} onChange={(e) => setInput({ ...input, city: e.target.value })} placeholder="City"
                  className="w-full border-b border-panel-border bg-transparent pb-3 text-lg outline-none placeholder:text-panel-muted/60 focus:border-accent" />
                <input aria-label="State or region" value={input.state} onChange={(e) => setInput({ ...input, state: e.target.value })} placeholder="State / Region"
                  className="w-full border-b border-panel-border bg-transparent pb-3 text-lg outline-none placeholder:text-panel-muted/60 focus:border-accent" />
                <input aria-label="Country" value={input.country} onChange={(e) => setInput({ ...input, country: e.target.value })} placeholder="Country"
                  className="w-full border-b border-panel-border bg-transparent pb-3 text-lg outline-none placeholder:text-panel-muted/60 focus:border-accent" />
              </div>
            </div>
            <NextButton disabled={!input.city} onClick={next} />
          </Question>
        )}

        {current === "timeline" && (
          <Question title="When do you need it?">
            <div className="grid gap-3 sm:grid-cols-2">
              {timelines.map((t) => (
                <Choice key={t} label={t} selected={input.timeline === t} onClick={() => setInput({ ...input, timeline: t })} />
              ))}
            </div>
            {input.timeline === "Specific Date" && (
              <input
                aria-label="Target date"
                type="date"
                value={input.targetDate}
                onChange={(e) => setInput({ ...input, targetDate: e.target.value })}
                className="mt-6 w-full border-b border-panel-border bg-transparent pb-3 text-lg outline-none focus:border-accent"
              />
            )}
            <NextButton disabled={!input.timeline} onClick={next} />
          </Question>
        )}

        {current === "existing" && (
          <Question title="Do you already have capture data?">
            <div className="grid gap-3 sm:grid-cols-3">
              {([["no", "No"], ["yes", "Yes"], ["not-sure", "Not Sure"]] as const).map(([id, label]) => (
                <Choice
                  key={id}
                  label={label}
                  selected={input.hasExistingData === id}
                  onClick={() => {
                    setInput({ ...input, hasExistingData: id, existingFormats: id === "yes" ? input.existingFormats : [] });
                    setTimeout(next, 180);
                  }}
                />
              ))}
            </div>
          </Question>
        )}

        {current === "formats" && (
          <Question title="What do you have?" hint="Select everything you can share. Files can be sent after the review call.">
            <div className="flex flex-wrap gap-3">
              {formats.map((f) => (
                <button
                  key={f}
                  onClick={() => setInput({ ...input, existingFormats: toggle(input.existingFormats, f) })}
                  className={`rounded-full border px-5 py-3 text-sm ${
                    input.existingFormats.includes(f) ? "border-accent text-accent" : "border-panel-border text-panel-muted"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
            <NextButton onClick={next} />
          </Question>
        )}

        {current === "contact" && (
          <Question title="Where should C4 send the plan?">
            <div className="space-y-5">
              <input aria-label="Your name" value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} placeholder="Name"
                className="w-full border-b border-panel-border bg-transparent pb-3 text-xl outline-none placeholder:text-panel-muted/60 focus:border-accent" />
              <input aria-label="Company" value={contact.company} onChange={(e) => setContact({ ...contact, company: e.target.value })} placeholder="Company (optional)"
                className="w-full border-b border-panel-border bg-transparent pb-3 text-xl outline-none placeholder:text-panel-muted/60 focus:border-accent" />
              <input aria-label="Email" type="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} placeholder="Email"
                className="w-full border-b border-panel-border bg-transparent pb-3 text-xl outline-none placeholder:text-panel-muted/60 focus:border-accent" />
              <input aria-label="Phone" type="tel" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} placeholder="Phone (optional)"
                className="w-full border-b border-panel-border bg-transparent pb-3 text-xl outline-none placeholder:text-panel-muted/60 focus:border-accent" />
              <textarea aria-label="Anything else" value={contact.notes} onChange={(e) => setContact({ ...contact, notes: e.target.value })} placeholder="Anything else we should know? (optional)" rows={3}
                className="w-full border-b border-panel-border bg-transparent pb-3 text-base outline-none placeholder:text-panel-muted/60 focus:border-accent" />
            </div>
            <button
              disabled={!contact.name || !contact.email || saving}
              onClick={submit}
              className="mt-10 inline-flex w-full items-center justify-center gap-3 rounded-full bg-panel-foreground px-8 py-4 text-panel text-base transition-opacity disabled:opacity-35 sm:w-auto"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Show my capture plan
            </button>
          </Question>
        )}

        {current === "plan" && (
          <div className="animate-in fade-in duration-700">
            <p className="mono text-[11px] uppercase tracking-[0.22em] text-accent">Your capture plan</p>
            <h1 className="mt-5 font-display text-3xl leading-tight tracking-tight sm:text-5xl">{reco.method}</h1>
            {savedRef && <p className="mt-3 mono text-[11px] tracking-[0.16em] text-panel-muted">Reference {savedRef}</p>}

            <dl className="mt-12 divide-y divide-panel-border border-y border-panel-border">
              <div className="grid gap-1 py-5 sm:grid-cols-3">
                <dt className="mono text-[11px] uppercase tracking-[0.16em] text-panel-muted">Suggested platform</dt>
                <dd className="sm:col-span-2 text-lg">{reco.equipment}</dd>
              </div>
              {reco.secondary && (
                <div className="grid gap-1 py-5 sm:grid-cols-3">
                  <dt className="mono text-[11px] uppercase tracking-[0.16em] text-panel-muted">Also considered</dt>
                  <dd className="sm:col-span-2 text-lg">{reco.secondary}</dd>
                </div>
              )}
              <div className="grid gap-1 py-5 sm:grid-cols-3">
                <dt className="mono text-[11px] uppercase tracking-[0.16em] text-panel-muted">Deliverables</dt>
                <dd className="sm:col-span-2 space-y-1 text-lg">
                  {reco.deliverables.map((x) => <p key={x}>{x}</p>)}
                </dd>
              </div>
              <div className="grid gap-1 py-5 sm:grid-cols-3">
                <dt className="mono text-[11px] uppercase tracking-[0.16em] text-panel-muted">Typical accuracy</dt>
                <dd className="sm:col-span-2 text-sm leading-relaxed text-panel-muted">{reco.accuracyNote}</dd>
              </div>
              <div className="grid gap-1 py-5 sm:grid-cols-3">
                <dt className="mono text-[11px] uppercase tracking-[0.16em] text-panel-muted">Estimated investment</dt>
                <dd className="sm:col-span-2">
                  {estimate.insufficientData ? (
                    <p className="text-lg">Provided after a short review call</p>
                  ) : (
                    <p className="font-display text-3xl tracking-tight sm:text-4xl">
                      {money(estimate.low)} – {money(estimate.high)}
                    </p>
                  )}
                  {estimate.minimumApplied && (
                    <p className="mt-2 text-xs text-panel-muted">Reflects C4's $750 project minimum.</p>
                  )}
                  <p className="mt-2 text-xs text-panel-muted">
                    Standard retainer {COMMERCIAL.retainerPercent}%. Preliminary estimate and recommended
                    capture approach — not a binding proposal.
                  </p>
                </dd>
              </div>
            </dl>

            <div className="mt-10 rounded-xl border border-panel-border p-6">
              <p className="mono text-[11px] uppercase tracking-[0.16em] text-accent">Why this approach</p>
              <ul className="mt-4 space-y-2 text-sm leading-relaxed text-panel-muted">
                {reco.reasons.map((r) => <li key={r}>{r}</li>)}
                {estimate.locationReviewRequired && <li>Your location falls outside C4's established coverage — it will be reviewed before a proposal is issued.</li>}
                {reco.needsReview.map((r) => <li key={r}>{r}</li>)}
              </ul>
            </div>

            <div className="mt-10 flex flex-col gap-4 sm:flex-row">
              <a
                href={`mailto:chris@consultc4.com?subject=${encodeURIComponent(`Project review — ${savedRef ?? "C4"}`)}&body=${encodeURIComponent(
                  `Reference: ${savedRef ?? "—"}\nName: ${contact.name}\nProject: ${input.projectType}\nLocation: ${input.city}\nRecommended: ${reco.method} (${reco.equipment})`,
                )}`}
                onClick={() => trackEvent("call_requested")}
                className="inline-flex items-center justify-center gap-3 rounded-full bg-panel-foreground px-8 py-4 text-panel"
              >
                Schedule Project Review
              </a>
              <a
                href={`mailto:${contact.email}?subject=${encodeURIComponent("My C4 Capture Plan")}&body=${encodeURIComponent(
                  `Recommended: ${reco.method}\nPlatform: ${reco.equipment}\nDeliverables: ${reco.deliverables.join(", ")}\nEstimated investment: ${money(estimate.low)} – ${money(estimate.high)}\n\nPreliminary estimate only. Reference ${savedRef ?? "—"}.`,
                )}`}
                onClick={() => trackEvent("plan_emailed")}
                className="inline-flex items-center justify-center gap-3 rounded-full border border-panel-border px-8 py-4"
              >
                Email My Capture Plan
              </a>
            </div>
            <p className="mt-6 text-xs leading-relaxed text-panel-muted">
              Every project is reviewed and approved by C4 before a binding proposal is issued.
            </p>
          </div>
        )}
      </Shell>
    </>
  );
};

export default Configurator;
