/**
 * Opportunity intelligence: classification, service matching, priority, potential
 * value, dedupe identity and outreach drafting.
 *
 * Hard rule: this module never invents facts. No fabricated square footage,
 * contacts, emails, values, permits or source URLs. Missing input stays missing.
 */
import { ESTABLISHED_MARKETS, SQ_FT_PER_ACRE } from "@/config/businessRules";
import {
  CONTACT_ROLES,
  LANDING_BY_ORGANIZATION,
  OPPORTUNITY_SCORING,
  RECURRING_DEMAND_ORGS,
  TRIGGERS,
  type LandingSlug,
  type OpportunityKind,
  type OrganizationType,
  type TriggerRule,
} from "@/config/opportunityRules";
import { recommendCapture, type Deliverable, type ProjectInput, type ProjectType } from "@/lib/captureRecommendation";
import { buildEstimate } from "@/lib/estimate";

export interface OpportunityInput {
  kind?: OpportunityKind;
  company: string;
  organizationType?: OrganizationType | null;
  website?: string | null;
  propertyName?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  contactName?: string | null;
  contactTitle?: string | null;
  email?: string | null;
  phone?: string | null;
  source?: string | null;
  sourceUrl?: string | null;
  sourceRecordId?: string | null;
  /** Free text from the source: permit description, transaction note, imported row. */
  trigger?: string | null;
  triggerDate?: string | null;
  squareFeet?: number | null;
  /** Public-permit classification, when the record came from a permit feed. */
  permitRelevance?: "HIGH" | "MEDIUM" | "LOW" | null;
  /** The permit's published construction value — a project signal, never C4 revenue. */
  permitValuation?: number | null;
  acres?: number | null;
  notes?: string | null;
  existingClient?: boolean;
  alreadyUnderway?: boolean;
  isDemo?: boolean;
}

/* ------------------------------------------------------------------ identity */

export const normalizeCompany = (name?: string | null) =>
  (name ?? "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/\b(llc|l\.l\.c|inc|incorporated|corp|corporation|co|company|ltd|limited|lp|llp|plc|group|holdings|the)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, "-");

const STREET_WORDS: Record<string, string> = {
  street: "st", str: "st", avenue: "ave", av: "ave", boulevard: "blvd", road: "rd", drive: "dr",
  lane: "ln", court: "ct", place: "pl", terrace: "ter", parkway: "pkwy", highway: "hwy",
  north: "n", south: "s", east: "e", west: "w", suite: "", ste: "", unit: "", floor: "", fl: "",
};

export const normalizeAddress = (address?: string | null, city?: string | null, state?: string | null) => {
  const raw = `${address ?? ""} ${city ?? ""} ${state ?? ""}`.toLowerCase();
  const tokens = raw
    .replace(/[^a-z0-9\s]+/g, " ")
    .split(/\s+/)
    .map((t) => (t in STREET_WORDS ? STREET_WORDS[t] : t))
    .filter(Boolean);
  return tokens.join("-");
};

/**
 * Stable identity for deduplication. A permit / source record id is the strongest
 * key; then property address; then company (account-level).
 */
export function dedupeKey(input: OpportunityInput): string {
  if (input.sourceRecordId && input.source) {
    return `rec:${normalizeCompany(input.source)}:${input.sourceRecordId.toLowerCase().replace(/[^a-z0-9]+/g, "")}`;
  }
  const addr = normalizeAddress(input.address, input.city, input.state);
  if (addr && input.address) return `prop:${addr}`;
  const company = normalizeCompany(input.company);
  if (company) return `acct:${company}`;
  return `unk:${normalizeCompany(input.propertyName) || Date.now().toString(36)}`;
}

/** Two inputs plausibly describe the same opportunity. */
export function isSameOpportunity(a: OpportunityInput, b: OpportunityInput) {
  if (dedupeKey(a) === dedupeKey(b)) return true;
  const addrA = normalizeAddress(a.address, a.city, a.state);
  const addrB = normalizeAddress(b.address, b.city, b.state);
  if (a.address && b.address && addrA === addrB) return true;
  const cA = normalizeCompany(a.company);
  const cB = normalizeCompany(b.company);
  return Boolean(cA && cA === cB && !a.address && !b.address);
}

/* ---------------------------------------------------------- classification */

/** Matches trigger rules against source text. Returns strongest first. */
export function classifyTriggers(...text: (string | null | undefined)[]): TriggerRule[] {
  const hay = text.filter(Boolean).join(" ").toLowerCase();
  if (!hay.trim()) return [];
  const hits = TRIGGERS.filter((t) => t.keywords.some((k) => hay.includes(k)));
  return hits.sort((a, b) => b.strength - a.strength);
}

export interface ServiceMatch {
  trigger: TriggerRule | null;
  triggerLabel: string | null;
  services: string[];
  deliverables: Deliverable[];
  projectType: ProjectType | null;
  equipment: string | null;
  landing: LandingSlug;
  strong: boolean;
  reasons: string[];
}

const titleSays = (title: string | null | undefined, ...needles: string[]) => {
  const t = (title ?? "").toLowerCase();
  return needles.some((n) => t.includes(n));
};

/** Internal, editable service suggestion for an opportunity. */
export function matchService(input: OpportunityInput): ServiceMatch {
  const triggers = classifyTriggers(input.trigger, input.notes, input.propertyName);
  const primary = triggers[0] ?? null;
  const reasons: string[] = [];

  const services = new Set<string>();
  const deliverables = new Set<Deliverable>();
  for (const t of triggers.slice(0, 2)) {
    t.services.forEach((s) => services.add(s));
    t.deliverables.forEach((d) => deliverables.add(d));
  }
  if (primary) reasons.push(`${primary.label} detected in the source record.`);

  const kind: OpportunityKind = input.kind ?? (primary ? "PROJECT" : "ACCOUNT");

  // Account-level interest with no project trigger: recurring-demand services only.
  if (kind === "ACCOUNT" && !primary) {
    const org = input.organizationType;
    if (org === "reality-capture-company" || org === "surveyor") {
      ["BIM Production", "Existing Point Cloud to BIM", "Existing Point Cloud to CAD"].forEach((s) => services.add(s));
      reasons.push("Capture firm — most plausible fit is BIM/CAD production support.");
    } else if (org === "architecture-firm") {
      ["Existing Conditions", "Scan-to-CAD", "Scan-to-BIM"].forEach((s) => services.add(s));
      reasons.push("Architecture firm — recurring existing-conditions demand.");
    } else if (org === "general-contractor") {
      ["Existing Conditions", "Progress Documentation", "LiDAR Scanning"].forEach((s) => services.add(s));
      reasons.push("Contractor — recurring as-built and progress demand.");
    } else {
      ["Existing Conditions", "LiDAR Scanning"].forEach((s) => services.add(s));
      reasons.push("No confirmed project — general existing-conditions fit.");
    }
  }

  const projectType: ProjectType | null =
    primary?.projectType ??
    (input.acres && !input.squareFeet ? "site" : input.squareFeet ? "commercial" : null);

  // Equipment suggestion: trigger hint first, otherwise the approved capture engine.
  let equipment: string | null = primary?.equipmentHint ?? null;
  if (!equipment && (input.squareFeet || input.acres) && deliverables.size) {
    equipment = recommendCapture(toProjectInput(input, projectType, [...deliverables])).equipment;
  }

  // Landing experience: an architect audience always gets the architect page;
  // aerial/roof work always gets the drone page.
  let landing: LandingSlug = primary?.landing ?? LANDING_BY_ORGANIZATION[input.organizationType ?? "other"] ?? "existing-conditions";
  const architectAudience =
    input.organizationType === "architecture-firm" ||
    titleSays(input.contactTitle, "architect", "design director", "design manager");
  if (primary?.landing === "drone") landing = "drone";
  else if (architectAudience) landing = "architects";

  return {
    trigger: primary,
    triggerLabel: primary?.label ?? null,
    services: [...services],
    deliverables: [...deliverables],
    projectType,
    equipment,
    landing,
    strong: (primary?.strength ?? 0) >= 3 || (kind === "ACCOUNT" && services.size > 0 && (input.organizationType != null)),
    reasons,
  };
}

/* -------------------------------------------------------------- contact role */

export type RoleMatch = "PREFERRED" | "ACCEPTABLE" | "WEAK" | "UNKNOWN";

export function contactRoleMatch(title?: string | null): RoleMatch {
  const t = (title ?? "").toLowerCase().trim();
  if (!t) return "UNKNOWN";
  if (CONTACT_ROLES.preferred.some((r) => t.includes(r))) return "PREFERRED";
  if (CONTACT_ROLES.weak.some((r) => t.includes(r))) return "WEAK";
  if (CONTACT_ROLES.acceptable.some((r) => t.includes(r))) return "ACCEPTABLE";
  return "UNKNOWN";
}

/* ----------------------------------------------------------------- coverage */

export function coverage(input: OpportunityInput): { market: string | null; status: "COVERED" | "REVIEW_REQUIRED" } {
  const hay = `${input.city ?? ""} ${input.state ?? ""} ${input.address ?? ""}`.toLowerCase();
  const market = ESTABLISHED_MARKETS.find((m) => hay.includes(m.toLowerCase())) ?? null;
  return { market, status: market ? "COVERED" : "REVIEW_REQUIRED" };
}

/* ---------------------------------------------------------- potential value */

function toProjectInput(input: OpportunityInput, projectType: ProjectType | null, deliverables: Deliverable[]): ProjectInput {
  const sizeUnit = input.squareFeet ? "sf" : input.acres ? "acres" : null;
  return {
    projectType: projectType ?? "commercial",
    deliverables: deliverables.length ? deliverables : ["existing-conditions"],
    sizeValue: input.squareFeet ?? input.acres ?? null,
    sizeUnit,
    sizeUnknown: sizeUnit == null,
    address: input.address ?? "",
    city: input.city ?? "",
    state: input.state ?? "",
    country: input.country ?? "",
    timeline: "",
    targetDate: "",
    hasExistingData: null,
    existingFormats: [],
  };
}

export interface PotentialValue {
  low: number | null;
  high: number | null;
  basis: string;
  pricingMode: string | null;
}

export const NOT_ENOUGH_INFORMATION = "NOT ENOUGH INFORMATION";

/**
 * Potential value is only calculated from facts present in the record. No size or
 * no service match means no number — never an invented one.
 */
export function potentialValue(input: OpportunityInput, match: ServiceMatch): PotentialValue {
  if (input.squareFeet == null && input.acres == null) {
    return { low: null, high: null, basis: NOT_ENOUGH_INFORMATION, pricingMode: null };
  }
  if (match.deliverables.length === 0) {
    return { low: null, high: null, basis: NOT_ENOUGH_INFORMATION, pricingMode: null };
  }
  const projectInput = toProjectInput(input, match.projectType, match.deliverables);
  const reco = recommendCapture(projectInput);
  const est = buildEstimate(projectInput, reco);
  if (est.insufficientData || est.low == null) {
    return { low: null, high: null, basis: NOT_ENOUGH_INFORMATION, pricingMode: est.mode };
  }
  return {
    low: est.low,
    high: est.high,
    basis: `${est.modeLabel} — ${est.formula}`,
    pricingMode: est.mode,
  };
}

/* ----------------------------------------------------------------- priority */

export interface OpportunityScore {
  priority: "HIGH" | "MEDIUM" | "LOW";
  score: number;
  reasons: string[];
  confidence: "HIGH" | "MEDIUM" | "LOW";
}

export function scoreOpportunity(
  input: OpportunityInput,
  match: ServiceMatch,
  value: PotentialValue,
  cov = coverage(input),
): OpportunityScore {
  const S = OPPORTUNITY_SCORING;
  const reasons: string[] = [];
  let score = 0;
  const add = (points: number, reason: string) => {
    score += points;
    reasons.push(`${points >= 0 ? "+" : ""}${points} · ${reason}`);
  };

  const kind: OpportunityKind = input.kind ?? (match.trigger ? "PROJECT" : "ACCOUNT");

  if (match.trigger) {
    const band = S.triggerStrength[match.trigger.strength];
    add(band.points, `${band.reason} (${match.trigger.label})`);
  }
  if (kind === "ACCOUNT") add(S.accountOpportunity.points, S.accountOpportunity.reason);

  if (input.triggerDate) {
    const days = (Date.now() - new Date(input.triggerDate).getTime()) / 86_400_000;
    const band = S.recency.find((b) => days <= b.withinDays)!;
    add(band.points, band.reason);
  } else if (kind === "PROJECT") {
    add(S.noTriggerDate.points, S.noTriggerDate.reason);
  }

  const sf = input.squareFeet ?? (input.acres != null ? input.acres * SQ_FT_PER_ACRE : null);
  if (sf != null) {
    const band = S.size.find((b) => sf >= b.atLeastSf)!;
    add(band.points, `${band.reason} (${Math.round(sf).toLocaleString()} sq ft)`);
  } else if (kind === "PROJECT") {
    add(S.sizeUnknown.points, S.sizeUnknown.reason);
  }

  const org = input.organizationType;
  const smallResidential = match.projectType === "home" && (sf == null || sf < 6000);
  if (smallResidential) add(S.segment.smallResidential.points, S.segment.smallResidential.reason);
  else if (org && org !== "other") add(S.segment.commercial.points, S.segment.commercial.reason);

  if (value.low != null) {
    const mid = (value.low + (value.high ?? value.low)) / 2;
    const band = S.value.find((b) => mid >= b.atLeast)!;
    add(band.points, `${band.reason}`);
  }

  const role = contactRoleMatch(input.contactTitle);
  if (!input.contactName) add(S.contact.noContact.points, S.contact.noContact.reason);
  else if (role === "PREFERRED") add(S.contact.preferredRole.points, `${S.contact.preferredRole.reason} (${input.contactTitle})`);
  else if (role === "ACCEPTABLE") add(S.contact.acceptableRole.points, S.contact.acceptableRole.reason);
  else if (role === "WEAK") add(S.contact.weakRole.points, `${S.contact.weakRole.reason} (${input.contactTitle})`);
  if (input.email) add(S.contact.emailPresent.points, S.contact.emailPresent.reason);

  if (cov.status === "COVERED") add(S.coverage.covered.points, `${S.coverage.covered.reason} (${cov.market})`);
  else add(S.coverage.reviewRequired.points, S.coverage.reviewRequired.reason);

  if (match.strong) add(S.serviceMatch.strong.points, `${S.serviceMatch.strong.reason} (${match.services.slice(0, 3).join(", ")})`);

  if (input.existingClient) add(S.existingClient.points, S.existingClient.reason);
  if (org && RECURRING_DEMAND_ORGS.includes(org)) add(S.recurringDemand.points, S.recurringDemand.reason);
  if (input.alreadyUnderway) add(S.alreadyUnderway.points, S.alreadyUnderway.reason);

  if (input.permitRelevance) {
    const band = S.permitRelevance[input.permitRelevance];
    add(band.points, band.reason);
  }
  if (input.permitValuation != null) {
    const band = S.permitValuation.find((b) => input.permitValuation! >= b.atLeast)!;
    if (band.points) add(band.points, `${band.reason}`);
  }

  let priority = score >= S.thresholds.high ? "HIGH" : score >= S.thresholds.medium ? "MEDIUM" : "LOW";
  // A permit describing minor work never reaches HIGH on market and service fit alone.
  if (input.permitRelevance === "LOW" && priority === "HIGH") {
    priority = "MEDIUM";
    reasons.push("Capped at medium — permit scope reads as minor work");
  }

  // Confidence reflects how much of the record is factually known, not enthusiasm.
  const known = [match.trigger != null, sf != null, input.contactName != null, input.email != null, input.sourceUrl != null].filter(Boolean).length;
  const confidence = known >= 4 ? "HIGH" : known >= 2 ? "MEDIUM" : "LOW";

  return { priority: priority as OpportunityScore["priority"], score, reasons, confidence };
}

/* --------------------------------------------------------------- attribution */

export interface OutreachLink {
  landing: LandingSlug;
  path: string;
  url: string;
  utm: Record<string, string>;
}

/** Campaign link builder — routes come from the campaign config, never hard-coded. */
export function outreachLink(landing: LandingSlug, campaign: string, identifier: string): OutreachLink {
  const utm = {
    utm_source: "outbound",
    utm_medium: "email",
    utm_campaign: campaign,
    utm_content: identifier,
  };
  const qs = new URLSearchParams(utm).toString();
  const path = `/${landing}?${qs}`;
  // Links that go to a person must always point at the public production site,
  // never at a preview or local origin.
  const PUBLIC_SITE = "https://consultc4.com";
  const origin =
    typeof window !== "undefined" && /(^|\.)consultc4\.com$/.test(window.location.hostname)
      ? window.location.origin
      : PUBLIC_SITE;
  return { landing, path, url: `${origin}${path}`, utm };
}

/* ----------------------------------------------------------------- outreach */

export interface OutreachDraft {
  subject: string;
  body: string;
  landing: LandingSlug;
  url: string;
  relationship: boolean;
}

const firstName = (name?: string | null) => (name ?? "").trim().split(/\s+/)[0] || "there";

/**
 * Short, specific outreach built only from facts in the record. Claims nothing
 * about invitations, relationships or knowledge C4 does not have.
 */
export function draftOutreach(
  input: OpportunityInput,
  match: ServiceMatch,
  opts: { campaign?: string; identifier: string } = { identifier: "opportunity" },
): OutreachDraft {
  const campaign = opts.campaign ?? match.landing;
  const link = outreachLink(match.landing, campaign, opts.identifier);
  const place = input.propertyName || input.address || input.city || null;
  const kind: OpportunityKind = input.kind ?? (match.trigger ? "PROJECT" : "ACCOUNT");
  const services = match.services.slice(0, 3).join(", ").toLowerCase();

  if (input.existingClient) {
    const subject = place ? `C4 on ${place}` : `Next project with C4`;
    const body = [
      `Hi ${firstName(input.contactName)},`,
      "",
      place && match.triggerLabel
        ? `Saw ${match.triggerLabel.toLowerCase()} activity at ${place}.`
        : place
          ? `Checking in on ${place}.`
          : "Checking in.",
      "",
      `Happy to pick this up the same way as your previous projects — ${services || "capture and documentation"}.`,
      "",
      "If the scope is defined, send it over and I'll put a capture plan together.",
      "",
      link.url,
      "",
      "Christopher",
      "C4 Consulting",
    ]
      .filter((l) => l !== null)
      .join("\n");
    return { subject, body, landing: match.landing, url: link.url, relationship: true };
  }

  if (kind === "ACCOUNT" || !match.trigger) {
    const subject = `Existing conditions support for ${input.company}`;
    const body = [
      `Hi ${firstName(input.contactName)},`,
      "",
      `C4 captures existing buildings and delivers the resulting point cloud, CAD, BIM or virtual documentation.`,
      "",
      `If ${input.company} has projects in existing buildings, we can support ${services || "existing-conditions documentation"} as needed.`,
      "",
      "If that would be useful, I can walk through how a typical project runs.",
      "",
      link.url,
      "",
      "Christopher",
      "C4 Consulting",
    ].join("\n");
    return { subject, body, landing: match.landing, url: link.url, relationship: false };
  }

  const topic =
    match.landing === "drone"
      ? "Aerial capture"
      : match.landing === "matterport"
        ? "Property documentation"
        : "Existing conditions";
  const subject = place ? `${topic} for ${place}` : `${topic} for your ${match.trigger.label.toLowerCase()}`;
  const body = [
    `Hi ${firstName(input.contactName)},`,
    "",
    place
      ? `I saw the ${match.trigger.label.toLowerCase()} at ${place}.`
      : `I saw the ${match.trigger.label.toLowerCase()}.`,
    "",
    match.landing === "drone"
      ? "C4 captures roofs and sites from the air and delivers the resulting orthomosaic, site model or measured documentation."
      : "C4 captures existing buildings and delivers the resulting point cloud, CAD, BIM or virtual documentation for design teams.",
    "",
    `If your team still needs ${services || "existing conditions"} for the project, I can put together a capture plan from the project information.`,
    "",
    link.url,
    "",
    "Christopher",
    "C4 Consulting",
  ].join("\n");

  return { subject, body, landing: match.landing, url: link.url, relationship: false };
}

/* ------------------------------------------------------- full record builder */

export interface BuiltOpportunity {
  kind: OpportunityKind;
  match: ServiceMatch;
  value: PotentialValue;
  score: OpportunityScore;
  coverage: { market: string | null; status: "COVERED" | "REVIEW_REQUIRED" };
  role: RoleMatch;
  draft: OutreachDraft;
  dedupeKey: string;
  outreachStatus: string;
}

/** One pass: classify → match → value → priority → draft. */
export function buildOpportunity(input: OpportunityInput, identifier?: string): BuiltOpportunity {
  const match = matchService(input);
  const cov = coverage(input);
  const value = potentialValue(input, match);
  const score = scoreOpportunity(input, match, value, cov);
  const key = dedupeKey(input);
  const draft = draftOutreach(input, match, { identifier: identifier ?? key });
  const role = contactRoleMatch(input.contactTitle);
  const kind: OpportunityKind = input.kind ?? (match.trigger ? "PROJECT" : "ACCOUNT");
  const outreachStatus = input.email ? "DRAFT_READY" : input.contactName ? "CONTACT_FOUND" : "RESEARCHED";
  return { kind, match, value, score, coverage: cov, role, draft, dedupeKey: key, outreachStatus };
}
