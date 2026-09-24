/**
 * Action Package assembly (Phase 5F) and action priority (Phase 5G).
 *
 * Everything here is deterministic and re-derivable from retained evidence.
 * Pricing comes only from the authoritative C4 pricing engine and is INTERNAL —
 * it is never placed in cold outreach.
 */
import { PRICING, SQ_FT_PER_ACRE } from "@/config/businessRules";
import { classifyActionability, isRemoteServiceable, type Actionability, type ActionabilityFacts } from "@/lib/actionability";
import { buildEstimate, type EstimateResult } from "@/lib/estimate";
import { recommendCapture, type Deliverable, type ProjectInput, type ProjectType } from "@/lib/captureRecommendation";
import { matchService, coverage, contactRoleMatch, outreachLink, type OpportunityInput, type ServiceMatch } from "@/lib/opportunity";
import { renderOutreachDraft, type RenderedDraft, type TemplateFamily } from "@/lib/outreachTemplates";

export const PRICING_ENGINE_VERSION = "c4-pricing-1.0.0";
export const PACKAGE_VERSION = "5F-1.0.0";

/* ------------------------------------------------------------------- pricing */

export type PricingStatus = "PRICE_READY" | "NEEDS_INFORMATION" | "MANUAL_REVIEW";

export interface PricingReadiness {
  status: PricingStatus;
  /** Internal calculated figure — never shown to a prospect in cold outreach. */
  calculated: number | null;
  customerLow: number | null;
  customerHigh: number | null;
  basis: string | null;
  mode: string | null;
  engineVersion: string;
  territoryRule: string | null;
  known: string[];
  missing: string[];
  reviewFlags: string[];
  explanation: string | null;
}

export interface PackageContact {
  id?: string | null;
  name: string | null;
  title?: string | null;
  email?: string | null;
  phone?: string | null;
  company?: string | null;
  source?: string | null;
  sourceUrl?: string | null;
  confidence?: string | null;
}

export interface PackageContext {
  subjectType: "OPPORTUNITY" | "LEAD";
  subjectId: string;
  input: OpportunityInput;
  /** Deliverables the customer actually asked for (inbound leads only). */
  requestedDeliverables?: Deliverable[];
  projectTypeOverride?: ProjectType | null;
  hasExistingData?: "no" | "yes" | "not-sure" | null;
  existingFormats?: string[];
  inbound?: boolean;
  contacts?: PackageContact[];
  territory?: { result: string | null; tier: string | null; distanceMiles: number | null } | null;
  compound?: { types: string[]; count: number };
  /** Known project timing: SAM response deadline, lead target date, permit expiry. */
  deadline?: string | null;
  signalCount?: number;
  outreachStatus?: string | null;
  funnelStage?: string | null;
  propertyId?: string | null;
  projectId?: string | null;
  companyId?: string | null;
  marketLabel?: string | null;
}

const toProjectInput = (ctx: PackageContext, match: ServiceMatch): ProjectInput => {
  const i = ctx.input;
  const deliverables = ctx.requestedDeliverables?.length ? ctx.requestedDeliverables : match.deliverables;
  const sizeUnit = i.squareFeet ? "sf" : i.acres ? "acres" : null;
  return {
    projectType: ctx.projectTypeOverride ?? match.projectType ?? "commercial",
    deliverables: deliverables.length ? deliverables : ["existing-conditions"],
    sizeValue: i.squareFeet ?? i.acres ?? null,
    sizeUnit,
    sizeUnknown: sizeUnit == null,
    address: i.address ?? "",
    city: i.city ?? "",
    state: i.state ?? "",
    country: i.country ?? "",
    timeline: "",
    targetDate: "",
    hasExistingData: ctx.hasExistingData ?? null,
    existingFormats: ctx.existingFormats ?? [],
  };
};

/**
 * Internal pricing readiness. Missing facts are reported, never inferred.
 */
export function pricingReadiness(ctx: PackageContext, match: ServiceMatch): PricingReadiness {
  const i = ctx.input;
  const known: string[] = [];
  const missing: string[] = [];
  if (match.triggerLabel) known.push(match.triggerLabel);
  if (match.services.length) known.push(`Service match: ${match.services.slice(0, 3).join(", ")}`);
  if (ctx.territory?.result === "TERRITORY_RULE_MATCH") known.push(`Inside an active C4 territory (${ctx.territory.tier})`);
  if (i.squareFeet != null) known.push(`${Math.round(i.squareFeet).toLocaleString()} sq ft published by the source`);
  if (i.acres != null) known.push(`${i.acres.toLocaleString()} acres published by the source`);

  const base: PricingReadiness = {
    status: "NEEDS_INFORMATION",
    calculated: null,
    customerLow: null,
    customerHigh: null,
    basis: null,
    mode: null,
    engineVersion: PRICING_ENGINE_VERSION,
    territoryRule: ctx.territory?.result ?? null,
    known,
    missing,
    reviewFlags: [],
    explanation: null,
  };

  if (i.squareFeet == null && i.acres == null) {
    missing.push("Building square footage (or site acreage)");
    base.explanation = "Production pricing is per square foot or per capture day, so no size means no calculable price.";
    return base;
  }
  const deliverables = ctx.requestedDeliverables?.length ? ctx.requestedDeliverables : match.deliverables;
  if (!deliverables.length) {
    missing.push("Deliverable scope (point cloud, CAD, BIM, virtual tour)");
    base.explanation = "No deliverable scope is evidenced, so a pricing mode cannot be selected.";
    return base;
  }

  const projectInput = toProjectInput(ctx, match);
  const reco = recommendCapture(projectInput);
  const est: EstimateResult = buildEstimate(projectInput, reco);
  base.mode = est.mode;
  base.reviewFlags = est.reviewFlags;

  if (est.mode === "CUSTOM_REVIEW" || est.insufficientData || est.low == null) {
    base.status = "MANUAL_REVIEW";
    base.explanation =
      "The deterministic pricing rules do not cover this combination of scope and size — C4 review is required.";
    return base;
  }

  return {
    ...base,
    status: "PRICE_READY",
    calculated: est.calculated,
    customerLow: est.low,
    customerHigh: est.high,
    basis: `${est.modeLabel} — ${est.formula}`,
    explanation: null,
    known,
    missing,
  };
}

/* -------------------------------------------------------------- action timing */

export type ActionTiming = "OVERDUE" | "TODAY" | "NEXT_3_DAYS" | "NEXT_7_DAYS" | "NEXT_30_DAYS" | "NO_KNOWN_DEADLINE";

export function actionTiming(deadline?: string | null, now = new Date()): { timing: ActionTiming; deadline: string | null } {
  if (!deadline) return { timing: "NO_KNOWN_DEADLINE", deadline: null };
  const d = new Date(deadline);
  if (Number.isNaN(d.getTime())) return { timing: "NO_KNOWN_DEADLINE", deadline: null };
  const day = 86_400_000;
  const days = Math.floor((d.setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / day);
  const iso = new Date(d).toISOString().slice(0, 10);
  if (days < 0) return { timing: "OVERDUE", deadline: iso };
  if (days === 0) return { timing: "TODAY", deadline: iso };
  if (days <= 3) return { timing: "NEXT_3_DAYS", deadline: iso };
  if (days <= 7) return { timing: "NEXT_7_DAYS", deadline: iso };
  if (days <= 30) return { timing: "NEXT_30_DAYS", deadline: iso };
  return { timing: "NO_KNOWN_DEADLINE", deadline: iso };
}

/* ----------------------------------------------------------- next best action */

export type NextAction = "REVIEW_NOW" | "CALL" | "EMAIL" | "PRICE" | "FIND_CONTACT" | "WAIT" | "WATCH" | "NO_ACTION";

export interface NextActionResult {
  action: NextAction;
  reason: string;
}

export function nextBestAction(args: {
  actionability: Actionability;
  recipient: PackageContact | null;
  pricingStatus: PricingStatus;
  draftStatus?: string | null;
  funnelStage?: string | null;
  proposalState?: string | null;
  priority?: string | null;
  timing: ActionTiming;
}): NextActionResult {
  const { actionability, recipient, pricingStatus, draftStatus, funnelStage, proposalState, priority, timing } = args;

  if (funnelStage === "WON" || funnelStage === "LOST") return { action: "NO_ACTION", reason: `Funnel closed — ${funnelStage}.` };
  if (proposalState === "PROPOSAL_PREPARATION") {
    return pricingStatus === "PRICE_READY"
      ? { action: "PRICE", reason: "Proposal preparation — pricing is calculable and the proposal can be assembled." }
      : { action: "PRICE", reason: `Proposal preparation — pricing is ${pricingStatus.replace(/_/g, " ").toLowerCase()}; collect the missing scope.` };
  }
  if (funnelStage === "CONTACTED") return { action: "WAIT", reason: "Contacted — awaiting a reply." };
  if (funnelStage === "REPLIED") return { action: "CALL", reason: "Replied — qualify the project by phone." };
  if (actionability === "NOT_ACTIONABLE") return { action: "NO_ACTION", reason: "Not actionable on the retained evidence." };
  if (actionability === "NEEDS_REVIEW")
    return priority === "HIGH"
      ? { action: "REVIEW_NOW", reason: "High priority but the evidence is ambiguous — C4 review required." }
      : { action: "REVIEW_NOW", reason: "Ambiguous evidence — C4 review required before outreach." };
  if (!recipient || (!recipient.email && !recipient.phone))
    return { action: "FIND_CONTACT", reason: "Actionable, but no retained contact route exists yet." };
  if (draftStatus === "APPROVED" || draftStatus === "READY_TO_SEND")
    return { action: "EMAIL", reason: "Draft approved — send from C4." };
  if (!recipient.email && recipient.phone) return { action: "CALL", reason: "Phone is the only retained contact route." };
  if (timing === "OVERDUE" || timing === "TODAY")
    return { action: "REVIEW_NOW", reason: `Known deadline is ${timing.replace(/_/g, " ").toLowerCase()} — review before it passes.` };
  return { action: "EMAIL", reason: "Actionable with a retained email — review the draft and send." };
}

/* ------------------------------------------------------------- fingerprinting */

const stableString = (value: unknown): string =>
  JSON.stringify(value, (_k, v) => (v && typeof v === "object" && !Array.isArray(v)
    ? Object.keys(v as Record<string, unknown>).sort().reduce((acc, k) => { acc[k] = (v as Record<string, unknown>)[k]; return acc; }, {} as Record<string, unknown>)
    : v));

/** Small, dependency-free stable hash of the material evidence. */
export function fingerprint(material: unknown): string {
  const s = stableString(material);
  let h1 = 0x811c9dc5;
  let h2 = 0x1000193;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = (h1 ^ c) * 0x01000193 >>> 0;
    h2 = (h2 + c * 31 + (h2 << 5)) >>> 0;
  }
  return `${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`;
}

/* -------------------------------------------------------------- the package */

export interface ActionPackage {
  packageVersion: string;
  subjectType: "OPPORTUNITY" | "LEAD";
  subjectId: string;
  actionability: Actionability;
  actionabilityReasons: string[];
  whyItMatters: string;
  evidence: {
    source: string | null;
    sourceUrl: string | null;
    trigger: string | null;
    triggerDate: string | null;
    freshnessDays: number | null;
    signalCount: number;
    permitRelevance: string | null;
    permitValuation: number | null;
    compoundTypes: string[];
    compoundCount: number;
  };
  property: { id: string | null; name: string | null; address: string | null; city: string | null; state: string | null; squareFeet: number | null; acres: number | null };
  project: { id: string | null; type: string | null; category: string | null };
  companies: { id: string | null; name: string | null; organizationType: string | null }[];
  contacts: PackageContact[];
  service: { services: string[]; deliverables: Deliverable[]; captureMethod: string | null; equipment: string | null; delivery: "PHYSICAL_CAPTURE" | "REMOTE_PRODUCTION"; reasons: string[] };
  territory: { result: string | null; tier: string | null; distanceMiles: number | null; market: string | null; coverageStatus: string };
  pricing: PricingReadiness;
  recipient: (PackageContact & { reason: string }) | null;
  recipientStatus: "SELECTED" | "NONE";
  draft: RenderedDraft | null;
  draftFamily: TemplateFamily | null;
  timing: { timing: ActionTiming; deadline: string | null };
  nextAction: NextActionResult;
  fingerprint: string;
}

/** Only real retained contacts are eligible. Nothing is ever invented. */
export function selectRecipient(ctx: PackageContext): (PackageContact & { reason: string }) | null {
  const pool: PackageContact[] = [];
  if (ctx.input.contactName || ctx.input.email) {
    pool.push({
      id: null,
      name: ctx.input.contactName ?? null,
      title: ctx.input.contactTitle ?? null,
      email: ctx.input.email ?? null,
      phone: ctx.input.phone ?? null,
      company: ctx.input.company ?? null,
      source: ctx.input.source ?? null,
      sourceUrl: ctx.input.sourceUrl ?? null,
      confidence: null,
    });
  }
  for (const c of ctx.contacts ?? []) if (c.name || c.email) pool.push(c);
  if (!pool.length) return null;

  const rank = (c: PackageContact) => {
    const role = contactRoleMatch(c.title);
    let r = 0;
    if (c.email) r += 4;
    if (c.phone) r += 2;
    if (role === "PREFERRED") r += 3;
    else if (role === "ACCEPTABLE") r += 2;
    else if (role === "WEAK") r -= 1;
    if (c.name) r += 1;
    return r;
  };
  const best = [...pool].sort((a, b) => rank(b) - rank(a))[0];
  const role = contactRoleMatch(best.title);
  const reason = [
    best.email ? "retained email address" : best.phone ? "retained phone number" : "named in the source record",
    role !== "UNKNOWN" ? `role match ${role}` : null,
    best.source ? `provenance: ${best.source}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return { ...best, reason };
}

const projectCategory = (ctx: PackageContext, match: ServiceMatch) =>
  match.triggerLabel ?? ctx.input.trigger ?? null;

export function buildActionPackage(ctx: PackageContext, opts?: { draftStatus?: string | null; proposalState?: string | null; generateDraft?: boolean }): ActionPackage {
  const i = ctx.input;
  const match = matchService(i);
  const remote = isRemoteServiceable(match.services);
  const facts: ActionabilityFacts = {
    isDemo: i.isDemo,
    permitRelevance: i.permitRelevance ?? null,
    company: i.company || null,
    contactName: i.contactName ?? null,
    email: i.email ?? null,
    phone: i.phone ?? null,
    evidenceDate: i.triggerDate ?? null,
    signalCount: ctx.signalCount ?? 1,
    priority: null,
    territoryResult: ctx.territory?.result ?? null,
    remoteServiceable: remote,
    inbound: ctx.inbound,
    outreachStatus: ctx.outreachStatus ?? null,
    funnelStage: ctx.funnelStage ?? null,
  };
  const act = classifyActionability(facts, match);
  const pricing = pricingReadiness(ctx, match);
  const cov = coverage(i);
  const recipient = selectRecipient(ctx);
  const timing = actionTiming(ctx.deadline ?? null);

  const sizeSentence =
    i.squareFeet != null
      ? `${Math.round(i.squareFeet).toLocaleString()} sq ft published by the source`
      : i.acres != null
        ? `${i.acres.toLocaleString()} acres published by the source`
        : "no size published by the source";

  const whyItMatters = [
    match.triggerLabel ? `${match.triggerLabel} evidenced in ${i.source ?? "the source record"}` : `Recorded in ${i.source ?? "the source record"}`,
    i.address ? `at ${i.address}${i.city ? `, ${i.city}` : ""}` : null,
    `— ${sizeSentence}.`,
    match.services.length ? `Matches C4 ${match.services.slice(0, 3).join(", ")}.` : null,
    ctx.territory?.result === "TERRITORY_RULE_MATCH"
      ? `Inside an active C4 service territory${ctx.territory.distanceMiles != null ? ` (${ctx.territory.distanceMiles.toFixed(1)} mi from base)` : ""}.`
      : remote
        ? "Deliverable remotely — no travel required."
        : "Capture geography needs review.",
    (ctx.compound?.count ?? 0) > 0 ? `${ctx.compound!.count} compound evidence record(s): ${ctx.compound!.types.join(", ")}.` : null,
  ]
    .filter(Boolean)
    .join(" ");

  const draftStatus = opts?.draftStatus ?? null;
  const next = nextBestAction({
    actionability: act.actionability,
    recipient,
    pricingStatus: pricing.status,
    draftStatus,
    funnelStage: ctx.funnelStage ?? null,
    proposalState: opts?.proposalState ?? null,
    priority: null,
    timing: timing.timing,
  });

  const link = outreachLink(match.landing, match.landing, ctx.subjectId);
  const draft =
    opts?.generateDraft !== false && act.actionability === "ACTIONABLE" && recipient
      ? renderOutreachDraft({
          seed: ctx.subjectId,
          organizationType: i.organizationType ?? null,
          contactTitle: recipient.title ?? null,
          contactName: recipient.name,
          company: i.company ?? null,
          propertyName: i.propertyName ?? null,
          address: i.address ?? null,
          city: i.city ?? null,
          state: i.state ?? null,
          marketLabel: ctx.marketLabel ?? null,
          services: match.services,
          captureMethod: match.equipment ?? null,
          projectCategory: projectCategory(ctx, match),
          remoteOnly: remote && ctx.territory?.result !== "TERRITORY_RULE_MATCH",
          existingClient: Boolean(i.existingClient),
          inbound: Boolean(ctx.inbound),
          link: link.url,
        })
      : null;

  const material = {
    trigger: i.trigger ?? null,
    triggerDate: i.triggerDate ?? null,
    squareFeet: i.squareFeet ?? null,
    acres: i.acres ?? null,
    services: match.services,
    deliverables: match.deliverables,
    permitRelevance: i.permitRelevance ?? null,
    territory: ctx.territory ?? null,
    compound: ctx.compound ?? null,
    signalCount: ctx.signalCount ?? 1,
    contact: recipient ? { name: recipient.name, email: recipient.email, phone: recipient.phone } : null,
    pricingStatus: pricing.status,
    pricingCalculated: pricing.calculated,
    property: ctx.propertyId ?? null,
    project: ctx.projectId ?? null,
    company: ctx.companyId ?? null,
    packageVersion: PACKAGE_VERSION,
  };

  return {
    packageVersion: PACKAGE_VERSION,
    subjectType: ctx.subjectType,
    subjectId: ctx.subjectId,
    actionability: act.actionability,
    actionabilityReasons: act.reasons,
    whyItMatters,
    evidence: {
      source: i.source ?? null,
      sourceUrl: i.sourceUrl ?? null,
      trigger: i.trigger ?? null,
      triggerDate: i.triggerDate ?? null,
      freshnessDays: act.freshnessDays,
      signalCount: ctx.signalCount ?? 1,
      permitRelevance: i.permitRelevance ?? null,
      permitValuation: i.permitValuation ?? null,
      compoundTypes: ctx.compound?.types ?? [],
      compoundCount: ctx.compound?.count ?? 0,
    },
    property: {
      id: ctx.propertyId ?? null,
      name: i.propertyName ?? null,
      address: i.address ?? null,
      city: i.city ?? null,
      state: i.state ?? null,
      squareFeet: i.squareFeet ?? null,
      acres: i.acres ?? null,
    },
    project: { id: ctx.projectId ?? null, type: match.projectType, category: projectCategory(ctx, match) },
    companies: [{ id: ctx.companyId ?? null, name: i.company || null, organizationType: i.organizationType ?? null }],
    contacts: [...(ctx.contacts ?? [])],
    service: {
      services: match.services,
      deliverables: match.deliverables,
      captureMethod: match.equipment,
      equipment: match.equipment,
      delivery: remote && ctx.territory?.result !== "TERRITORY_RULE_MATCH" ? "REMOTE_PRODUCTION" : "PHYSICAL_CAPTURE",
      reasons: match.reasons,
    },
    territory: {
      result: ctx.territory?.result ?? null,
      tier: ctx.territory?.tier ?? null,
      distanceMiles: ctx.territory?.distanceMiles ?? null,
      market: cov.market,
      coverageStatus: cov.status,
    },
    pricing,
    recipient,
    recipientStatus: recipient ? "SELECTED" : "NONE",
    draft,
    draftFamily: draft?.family ?? null,
    timing,
    nextAction: next,
    fingerprint: fingerprint(material),
  };
}

/** Square feet equivalent of whatever size the source published. */
export const sizeInSquareFeet = (input: OpportunityInput) =>
  input.squareFeet ?? (input.acres != null ? input.acres * SQ_FT_PER_ACRE : null);

export const MIN_INVOICE = PRICING.minInvoice;
