import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowLeft, ArrowRight, Check, Loader2, Plus } from "lucide-react";
import logoWhite from "@/assets/logo.png";
import { supabase } from "@/integrations/supabase/client";
import { captureAttribution, isPaid, sessionId, trackEvent } from "@/lib/funnel";
import { acres, recommendCapture, squareFeet, type Deliverable, type ProjectInput, type ProjectType } from "@/lib/captureRecommendation";
import { buildEstimate, money } from "@/lib/estimate";
import { crossSell } from "@/lib/crossSell";
import { scoreLead } from "@/lib/leadScore";
import { schedulingHref, useScheduling } from "@/lib/scheduling";
import { COMMERCIAL } from "@/config/businessRules";
import type { Campaign, ConfiguratorStep } from "@/config/campaigns";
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
  { id: "3d-model", label: "BIM / 3D Model" },
  { id: "cad-floor-plans", label: "CAD / Floor Plans" },
  { id: "virtual-tour", label: "Virtual Tour" },
  { id: "progress-documentation", label: "Site Progress Photography" },
  { id: "insurance-record", label: "Insurance / Record Documentation" },
  { id: "point-cloud", label: "LiDAR Scan" },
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

const Question = ({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) => (
  <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
    <h2 className="font-display text-3xl leading-tight tracking-tight sm:text-5xl">{title}</h2>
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

interface Props {
  campaign?: Campaign | null;
  /** Rendered inside a campaign landing page rather than as its own screen. */
  embedded?: boolean;
}

const Configurator = ({ campaign = null, embedded = false }: Props) => {
  const [step, setStep] = useState(0);
  const [honeypot, setHoneypot] = useState("");
  const [input, setInput] = useState<ProjectInput>({
    ...emptyInput,
    ...(campaign?.prefill ?? {}),
    deliverables: campaign?.prefill.deliverables ?? [],
  });
  const [existingClient, setExistingClient] = useState<boolean | null>(null);
  const [contact, setContact] = useState({ name: "", company: "", email: "", phone: "", notes: "" });
  const [saving, setSaving] = useState(false);
  const [savedRef, setSavedRef] = useState<string | null>(null);
  const [added, setAdded] = useState<Deliverable[]>([]);
  const scheduling = useScheduling();

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed.campaign === (campaign?.slug ?? null)) {
          setInput({ ...emptyInput, ...parsed.input });
          setContact((c) => ({ ...c, ...parsed.contact }));
          if (typeof parsed.existingClient === "boolean") setExistingClient(parsed.existingClient);
        }
      } catch { /* ignore */ }
    }
    captureAttribution({
      landingVariant: campaign?.slug ?? "home",
      campaignSlug: campaign?.slug,
      campaignId: campaign?.campaignId,
    });
    trackEvent("configurator_started", { payload: { campaign: campaign?.slug ?? null } });
  }, [campaign]);

  useEffect(() => {
    localStorage.setItem(
      STORAGE,
      JSON.stringify({ input, contact, existingClient, campaign: campaign?.slug ?? null }),
    );
  }, [input, contact, existingClient, campaign]);

  const suggestions = useMemo(() => crossSell(input), [input]);

  const skip = campaign?.skip ?? [];
  const steps: ConfiguratorStep[] = useMemo(() => {
    const all: ConfiguratorStep[] = ["returning", "type", "needs", "crosssell", "size", "location", "timeline", "existing", "formats", "contact", "plan"];
    return all.filter((s) => {
      if (skip.includes(s)) return false;
      if (s === "formats") return input.hasExistingData === "yes";
      if (s === "existing") return existingClient !== true; // returning clients reconcile data with C4 directly
      if (s === "crosssell") return suggestions.length > 0;
      return true;
    });
  }, [skip, input.hasExistingData, existingClient, suggestions.length]);

  const current = steps[Math.min(step, steps.length - 1)];
  const needsModelChoice =
    input.deliverables.includes("existing-conditions") &&
    !input.deliverables.includes("3d-model") &&
    !input.deliverables.includes("cad-floor-plans");
  const progress = ((step + 1) / steps.length) * 100;

  const reco = useMemo(() => recommendCapture(input), [input]);
  const estimate = useMemo(() => buildEstimate(input, reco), [input, reco]);

  const go = (n: number) => {
    setStep(n);
    if (!embedded) window.scrollTo({ top: 0 });
  };
  const next = () => go(step + 1);
  const back = step > 0 ? () => go(step - 1) : undefined;

  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  const submit = async () => {
    setSaving(true);
    const attribution = captureAttribution({
      landingVariant: campaign?.slug ?? "home",
      campaignSlug: campaign?.slug,
      campaignId: campaign?.campaignId,
    });
    const priority = scoreLead({
      input,
      estimate,
      contact,
      existingClient: existingClient === true,
      paidCampaign: isPaid(attribution),
    });
    const now = new Date().toISOString();
    const reference = `C4-${now.slice(2, 4)}${now.slice(5, 7)}-${crypto
      .randomUUID()
      .replace(/-/g, "")
      .slice(0, 5)
      .toUpperCase()}`;

    // The lead is written by a protected server function. The browser never
    // receives or sends internal cost / margin data.
    const { data, error } = await supabase.functions.invoke("submit-lead", {
      body: {
        honeypot,
        pricingContext: {
          mode: estimate.mode,
          market: estimate.market,
          techPresent: estimate.techPresent,
          sf: squareFeet(input),
          acres: acres(input),
          sizeUnit: input.sizeUnit,
        },
        lead: {
          client_name: contact.name,
          company_name: contact.company || null,
          email: contact.email,
          phone: contact.phone || null,
          notes: contact.notes || null,
          existing_client: existingClient === true,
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
          answers: input,
          recommended_method: reco.method,
          recommended_equipment: reco.equipment,
          recommendation_reasons: reco.reasons,
          recommended_deliverables: reco.deliverables,
          cross_sell: added,
          estimate_low: estimate.low,
          estimate_high: estimate.high,
          estimate_breakdown: estimate.lines,
          location_review_required: estimate.locationReviewRequired,
          pricing_mode: estimate.mode,
          pricing_geo_minimum: estimate.geoMinimum,
          pricing_production: estimate.production,
          pricing_processing: estimate.processing,
          pricing_calculated: estimate.calculated,
          pricing_formula: estimate.formula,
          pricing_review_flags: estimate.reviewFlags,
          priority: priority.priority,
          priority_score: priority.score,
          priority_reasons: priority.reasons,
          session_id: sessionId(),
          lead_source: attribution.lead_source,
          campaign: attribution.campaign,
          campaign_slug: attribution.campaign_slug,
          campaign_id: attribution.campaign_id,
          landing_variant: attribution.landing_variant,
          landing_page: attribution.landing_page,
          utm_source: attribution.utm_source,
          utm_medium: attribution.utm_medium,
          utm_campaign: attribution.utm_campaign,
          utm_content: attribution.utm_content,
          utm_term: attribution.utm_term,
          referrer: attribution.referrer,
        },
      },
    });

    setSaving(false);

    const result = (data ?? null) as { ok?: boolean; reference?: string | null; error?: string } | null;
    if (error || !result?.ok) {
      toast({
        title: "We couldn't save your project",
        description:
          result?.error ??
          "Your answers are still here — please try again, or email chris@consultc4.com.",
        variant: "destructive",
      });
      return;
    }

    const saved = result.reference ?? reference;
    setSavedRef(saved);
    trackEvent("contact_captured", { reference: saved });
    trackEvent("estimate_generated", { reference: saved, payload: { low: estimate.low, high: estimate.high } });
    next();
  };

  const planSummary = `Project: ${input.projectType ?? "—"}\nLocation: ${[input.city, input.state, input.country].filter(Boolean).join(", ")}\nRecommended: ${reco.method} (${reco.equipment})\nEstimated investment: ${money(estimate.low)} – ${money(estimate.high)}`;

  const body = (
    <>
      {current === "returning" && (
        <Question title="Worked with C4 before?" hint="Returning clients get a shorter intake.">
          <div className="grid gap-3 sm:grid-cols-2">
            {([["yes", true], ["no", false]] as const).map(([label, val]) => (
              <Choice
                key={label}
                label={label === "yes" ? "Yes" : "No"}
                selected={existingClient === val}
                onClick={() => {
                  setExistingClient(val);
                  setTimeout(next, 180);
                }}
              />
            ))}
          </div>
        </Question>
      )}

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
                  trackEvent("project_type_selected", { payload: { type: t.id } });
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
          {needsModelChoice && (
            <p role="alert" className="mt-5 text-sm text-accent">
              Existing Conditions needs a deliverable: choose BIM / 3D Model, CAD / Floor Plans, or both.
            </p>
          )}
          <NextButton
            disabled={input.deliverables.length === 0 || needsModelChoice}
            onClick={() => {
              trackEvent("service_selected", { payload: { deliverables: input.deliverables } });
              next();
            }}
          />
        </Question>
      )}

      {current === "crosssell" && (
        <Question title="Also useful for this project" hint="Optional. Add anything that would help — nothing is required.">
          <div className="space-y-3">
            {suggestions.map((s) => {
              const on = input.deliverables.includes(s.id);
              return (
                <button
                  key={s.id}
                  onClick={() => {
                    setInput({ ...input, deliverables: toggle(input.deliverables, s.id) });
                    if (!on) {
                      setAdded((a) => [...new Set([...a, s.id])]);
                      trackEvent("cross_sell_added", { payload: { item: s.id } });
                    }
                  }}
                  className={`flex w-full items-start justify-between gap-6 rounded-xl border px-5 py-5 text-left transition-colors ${
                    on ? "border-accent text-accent" : "border-panel-border hover:border-panel-foreground"
                  }`}
                >
                  <span>
                    <span className="block text-lg tracking-tight">{s.label}</span>
                    <span className="mt-1 block text-sm text-panel-muted">{s.why}</span>
                  </span>
                  {on ? <Check className="mt-1 h-5 w-5 shrink-0" /> : <Plus className="mt-1 h-5 w-5 shrink-0 text-panel-muted" />}
                </button>
              );
            })}
          </div>
          <NextButton onClick={next} />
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
          <NextButton
            disabled={!input.sizeUnknown && !input.sizeValue}
            onClick={() => {
              trackEvent("size_entered", { payload: { value: input.sizeValue, unit: input.sizeUnit, unknown: input.sizeUnknown } });
              next();
            }}
          />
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
          <NextButton
            disabled={!input.city}
            onClick={() => {
              trackEvent("location_entered", { payload: { city: input.city, state: input.state, country: input.country } });
              next();
            }}
          />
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
          <NextButton
            disabled={!input.timeline}
            onClick={() => {
              trackEvent("timeline_entered", { payload: { timeline: input.timeline } });
              next();
            }}
          />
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
                  trackEvent("existing_data_answered", { payload: { answer: id } });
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
        <Question title="Where should we send your capture plan?" hint="Your plan and estimate appear on the next screen.">
          <div className="space-y-5">
            <input aria-label="Your name" value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} placeholder="Name"
              className="w-full border-b border-panel-border bg-transparent pb-3 text-xl outline-none placeholder:text-panel-muted/60 focus:border-accent" />
            <input aria-label="Company" value={contact.company} onChange={(e) => setContact({ ...contact, company: e.target.value })} placeholder="Company (optional)"
              className="w-full border-b border-panel-border bg-transparent pb-3 text-xl outline-none placeholder:text-panel-muted/60 focus:border-accent" />
            <input aria-label="Email" type="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} placeholder="Email"
              className="w-full border-b border-panel-border bg-transparent pb-3 text-xl outline-none placeholder:text-panel-muted/60 focus:border-accent" />
            <input aria-label="Phone" type="tel" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} placeholder="Phone (optional)"
              className="w-full border-b border-panel-border bg-transparent pb-3 text-xl outline-none placeholder:text-panel-muted/60 focus:border-accent" />
            {/* Spam honeypot — hidden from people, irresistible to bots. */}
            <input
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              name="company_website"
              className="absolute left-[-9999px] h-0 w-0 opacity-0"
            />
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
          <p className="mono text-[11px] uppercase tracking-[0.22em] text-accent">Your capture plan is ready</p>

          <div className="mt-8">
            <p className="label text-panel-muted">Estimated investment</p>
            {estimate.insufficientData ? (
              <p className="mt-2 font-display text-3xl tracking-tight">Provided after a short review call</p>
            ) : (
              <p className="mt-2 font-display text-4xl tracking-tight sm:text-6xl">
                {money(estimate.low)} – {money(estimate.high)}
              </p>
            )}
          </div>

          <div className="mt-8">
            <p className="label text-panel-muted">Recommended capture</p>
            <p className="mt-2 font-display text-2xl tracking-tight sm:text-3xl">{reco.method}</p>
            <p className="mt-1 text-sm text-panel-muted">{reco.equipment}</p>
          </div>

          {savedRef && <p className="mt-6 mono text-[11px] tracking-[0.16em] text-panel-muted">Reference {savedRef}</p>}

          <dl className="mt-12 divide-y divide-panel-border border-y border-panel-border">
            {reco.secondary && (
              <div className="grid gap-1 py-5 sm:grid-cols-3">
                <dt className="label text-panel-muted">Also considered</dt>
                <dd className="sm:col-span-2 text-lg">{reco.secondary}</dd>
              </div>
            )}
            <div className="grid gap-1 py-5 sm:grid-cols-3">
              <dt className="label text-panel-muted">Deliverables</dt>
              <dd className="sm:col-span-2 space-y-1 text-lg">
                {reco.deliverables.map((x) => <p key={x}>{x}</p>)}
              </dd>
            </div>
            <div className="grid gap-1 py-5 sm:grid-cols-3">
              <dt className="label text-panel-muted">Typical accuracy</dt>
              <dd className="sm:col-span-2 text-sm leading-relaxed text-panel-muted">{reco.accuracyNote}</dd>
            </div>
            <div className="grid gap-1 py-5 sm:grid-cols-3">
              <dt className="label text-panel-muted">Terms</dt>
              <dd className="sm:col-span-2 text-sm leading-relaxed text-panel-muted">
                {estimate.minimumApplied && <>Reflects C4's $750 project minimum. </>}
                Standard retainer {COMMERCIAL.retainerPercent}%. Preliminary estimate and recommended capture
                approach — not a binding proposal.
              </dd>
            </div>
          </dl>

          <div className="mt-10 rounded-xl border border-panel-border p-6">
            <p className="label text-accent">Why this approach</p>
            <ul className="mt-4 space-y-2 text-sm leading-relaxed text-panel-muted">
              {reco.reasons.map((r) => <li key={r}>{r}</li>)}
              {estimate.locationReviewRequired && <li>Your location falls outside C4's established coverage — it will be reviewed before a proposal is issued.</li>}
              {reco.needsReview.map((r) => <li key={r}>{r}</li>)}
            </ul>
          </div>

          {suggestions.length > 0 && (
            <div className="mt-8 rounded-xl border border-panel-border p-6">
              <p className="label text-panel-muted">Also useful for this project</p>
              <ul className="mt-4 space-y-2 text-sm text-panel-muted">
                {suggestions.map((s) => (
                  <li key={s.id}>
                    <span className="text-panel-foreground">{s.label}</span> — {s.why}
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-panel-muted">Mention these on the review call if they're useful.</p>
            </div>
          )}

          <p className="mt-12 text-lg">Next: review the project with C4.</p>
          <div className="mt-6 flex flex-col gap-4 sm:flex-row">
            <a
              href={schedulingHref(scheduling, { reference: savedRef, name: contact.name, email: contact.email, summary: planSummary })}
              target={scheduling.connected ? "_blank" : undefined}
              rel={scheduling.connected ? "noreferrer" : undefined}
              onClick={() => trackEvent("call_clicked", { reference: savedRef })}
              className="inline-flex items-center justify-center gap-3 rounded-full bg-panel-foreground px-8 py-4 text-panel"
            >
              Schedule Project Review
            </a>
            <a
              href={`mailto:${contact.email}?subject=${encodeURIComponent("My C4 Capture Plan")}&body=${encodeURIComponent(
                `${planSummary}\nDeliverables: ${reco.deliverables.join(", ")}\n\nPreliminary estimate only. Reference ${savedRef ?? "—"}.`,
              )}`}
              onClick={() => trackEvent("plan_emailed", { reference: savedRef })}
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
    </>
  );

  if (embedded) {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <div className="h-px w-full bg-panel-border">
          <div className="h-px bg-accent transition-all duration-500" style={{ width: `${progress}%` }} />
        </div>
        <div className="flex h-14 items-center justify-between">
          {back ? (
            <button onClick={back} aria-label="Go back" className="flex items-center gap-2 label text-panel-muted hover:text-panel-foreground">
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
          ) : (
            <span className="label text-panel-muted">{campaign?.eyebrow}</span>
          )}
          {campaign && current !== "plan" && (
            <span className="label text-panel-muted">Preselected: {campaign.prefillNote}</span>
          )}
        </div>
        <div className="pb-8 pt-6">{body}</div>
      </div>
    );
  }

  return (
    <>
      <Helmet>
        <title>Build My Capture Plan — C4 Consulting</title>
        <meta name="description" content="Answer a few questions and C4 will suggest the capture plan, deliverables and a preliminary estimate range." />
        <meta name="robots" content="noindex" />
      </Helmet>

      <div className="flex min-h-[100svh] flex-col bg-panel text-panel-foreground">
        <header className="sticky top-0 z-40 border-b border-panel-border bg-panel/85 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-5">
            {back ? (
              <button onClick={back} aria-label="Go back" className="flex items-center gap-2 mono text-[11px] uppercase tracking-[0.16em] text-panel-muted hover:text-panel-foreground">
                <ArrowLeft className="h-4 w-4" /> Back
              </button>
            ) : (
              <Link to="/" className="flex items-center gap-2">
                <img src={logoWhite} alt="C4 Consulting" className="h-5 w-auto" />
              </Link>
            )}
            <Link to="/" className="mono text-[11px] uppercase tracking-[0.16em] text-panel-muted hover:text-panel-foreground">
              Close
            </Link>
          </div>
          <div className="h-px w-full bg-panel-border">
            <div className="h-px bg-accent transition-all duration-500" style={{ width: `${progress}%` }} />
          </div>
        </header>
        <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-10 sm:py-16">{body}</main>
      </div>
    </>
  );
};

export default Configurator;
