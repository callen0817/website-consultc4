/**
 * Zero-credit deterministic outreach generator (Phase 5F).
 *
 * No AI call. Messages are assembled from verified retained facts only.
 * Hard rules:
 *  - cold outreach NEVER contains pricing
 *  - never states or implies C4 knows the recipient is bidding, needs scanning,
 *    filed a permit, or anything about building condition or scope
 *  - no surveillance phrasing ("we saw your permit…")
 *  - a variable that is missing is simply omitted, never guessed
 */

import { renderOutreachV2, OUTREACH_V2_VERSION } from "../../supabase/functions/_shared/outreach-v2";

export const TEMPLATE_VERSION = OUTREACH_V2_VERSION;

export type TemplateFamily =
  | "ARCHITECT"
  | "GENERAL_CONTRACTOR"
  | "OWNER_DEVELOPER"
  | "PROPERTY_MANAGER"
  | "RESTORATION"
  | "ENGINEER"
  | "GOVERNMENT"
  | "EXISTING_CLIENT"
  | "INBOUND_LEAD"
  | "GENERIC";

export interface TemplateInput {
  organizationType?: string | null;
  contactTitle?: string | null;
  contactName?: string | null;
  company?: string | null;
  propertyName?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  /** Market or territory label, e.g. "the DC area". */
  marketLabel?: string | null;
  /** C4 service names already matched by the recommendation engine. */
  services: string[];
  /** Capture method recommendation, when one was derived. */
  captureMethod?: string | null;
  projectCategory?: string | null;
  remoteOnly?: boolean;
  existingClient?: boolean;
  inbound?: boolean;
  /** Attributed campaign link. */
  link?: string | null;
  signature?: { name: string; company: string };
}

export interface RenderedDraft {
  family: TemplateFamily;
  templateVersion: string;
  subject: string;
  body: string;
  containsPricing: false;
  variablesUsed: string[];
}

const SIGNATURE = { name: "Christopher", company: "C4 Consulting" };

const TITLE_RULES: Array<[TemplateFamily, RegExp]> = [
  ["ARCHITECT", /architect|design director|design manager|designer/i],
  ["ENGINEER", /engineer|structural|mep|consultant/i],
  ["GENERAL_CONTRACTOR", /superintendent|construction manager|project manager|preconstruction|estimator/i],
  ["PROPERTY_MANAGER", /facilit|property manager|building manager|asset manager/i],
  ["OWNER_DEVELOPER", /owner|developer|principal|president|founder/i],
];

const ORG_RULES: Partial<Record<string, TemplateFamily>> = {
  "architecture-firm": "ARCHITECT",
  "general-contractor": "GENERAL_CONTRACTOR",
  developer: "OWNER_DEVELOPER",
  "property-owner": "OWNER_DEVELOPER",
  "property-manager": "PROPERTY_MANAGER",
  "facility-operator": "PROPERTY_MANAGER",
  multifamily: "PROPERTY_MANAGER",
  "hotel-group": "PROPERTY_MANAGER",
  "retail-brand": "PROPERTY_MANAGER",
  school: "GOVERNMENT",
  hospital: "PROPERTY_MANAGER",
  government: "GOVERNMENT",
  industrial: "OWNER_DEVELOPER",
  "data-center": "OWNER_DEVELOPER",
  surveyor: "ENGINEER",
  "reality-capture-company": "ENGINEER",
};

/** Deterministic family selection: relationship → inbound → title → org type → generic. */
export function selectTemplateFamily(input: TemplateInput): TemplateFamily {
  if (input.existingClient) return "EXISTING_CLIENT";
  if (input.inbound) return "INBOUND_LEAD";
  if (/roof|restoration|remediation|abatement/i.test(`${input.company ?? ""} ${input.projectCategory ?? ""}`))
    return "RESTORATION";
  for (const [family, re] of TITLE_RULES) if (re.test(input.contactTitle ?? "")) return family;
  const org = ORG_RULES[input.organizationType ?? ""];
  if (org) return org;
  return "GENERIC";
}

const firstName = (name?: string | null) => {
  const n = (name ?? "").trim().split(/\s+/)[0];
  return n && /^[A-Za-z'’-]+$/.test(n) ? n : null;
};

const placeLabel = (i: TemplateInput) => i.propertyName || i.address || null;

const marketPhrase = (i: TemplateInput) => {
  if (i.marketLabel) return i.marketLabel;
  if (i.city && i.state) return `the ${i.city}, ${i.state} area`;
  if (i.city) return `the ${i.city} area`;
  if (i.state) return i.state;
  return null;
};

const serviceSentenceFor = (i: TemplateInput) => {
  const s = i.services.map((x) => x.toLowerCase());
  const bim = s.some((x) => x.includes("bim"));
  const cad = s.some((x) => x.includes("cad"));
  const tour = s.some((x) => x.includes("matterport") || x.includes("virtual"));
  const aerial = s.some((x) => x.includes("drone") || x.includes("aerial"));
  const parts = ["reality capture"];
  if (bim) parts.push("Scan-to-BIM");
  if (cad && !bim) parts.push("Scan-to-CAD");
  if (tour) parts.push("virtual documentation");
  if (aerial) parts.push("aerial capture");
  return parts.join(", ");
};

const FAMILY_COPY: Record<TemplateFamily, { subject: (i: TemplateInput) => string; lead: (i: TemplateInput) => string; value: (i: TemplateInput) => string; cta: (i: TemplateInput) => string }> = {
  ARCHITECT: {
    subject: (i) => `Existing-conditions documentation${marketPhrase(i) ? ` in ${marketPhrase(i)}` : ""}`,
    lead: (i) =>
      `C4 Consulting supports architecture and design teams with ${serviceSentenceFor(i)} for renovation and existing-condition work${marketPhrase(i) ? ` throughout ${marketPhrase(i)}` : ""}.`,
    value: () =>
      "We handle site capture through delivery of coordinated existing-condition models, so your team works from measured conditions instead of legacy drawings.",
    cta: (i) =>
      `If that's relevant to upcoming work${placeLabel(i) ? ` at ${placeLabel(i)}` : ""}, I'd be glad to walk through capture requirements and turnaround.`,
  },
  GENERAL_CONTRACTOR: {
    subject: (i) => `As-built and existing-condition capture${marketPhrase(i) ? ` in ${marketPhrase(i)}` : ""}`,
    lead: (i) =>
      `C4 Consulting provides ${serviceSentenceFor(i)} for construction teams working in existing buildings${marketPhrase(i) ? ` throughout ${marketPhrase(i)}` : ""}.`,
    value: () =>
      "We capture field conditions and deliver registered point clouds, CAD and coordinated models your team can build from and coordinate against.",
    cta: (i) =>
      `If you have work${placeLabel(i) ? ` at ${placeLabel(i)}` : ""} where measured existing conditions would help, I can outline how a capture runs.`,
  },
  OWNER_DEVELOPER: {
    subject: (i) => `Building documentation${placeLabel(i) ? ` for ${placeLabel(i)}` : ""}`,
    lead: (i) =>
      `C4 Consulting documents existing buildings and sites with ${serviceSentenceFor(i)}${marketPhrase(i) ? ` in ${marketPhrase(i)}` : ""}.`,
    value: () =>
      "Owners use the resulting measured record for planning, design coordination, leasing and long-term facility documentation.",
    cta: (i) =>
      `If documentation would be useful${placeLabel(i) ? ` at ${placeLabel(i)}` : ""}, I'm happy to review what the capture would involve.`,
  },
  PROPERTY_MANAGER: {
    subject: (i) => `Facility documentation${marketPhrase(i) ? ` in ${marketPhrase(i)}` : ""}`,
    lead: (i) =>
      `C4 Consulting documents occupied buildings with ${serviceSentenceFor(i)}, working around tenants and operations${marketPhrase(i) ? ` throughout ${marketPhrase(i)}` : ""}.`,
    value: () =>
      "The output is an accurate record of the building your team can use for maintenance, fit-outs, insurance documentation and vendor coordination.",
    cta: (i) =>
      `If a documented record of${placeLabel(i) ? ` ${placeLabel(i)}` : " your portfolio"} would help, I can explain the process and scheduling.`,
  },
  RESTORATION: {
    subject: () => "Condition documentation for restoration work",
    lead: (i) =>
      `C4 Consulting provides ${serviceSentenceFor(i)} for teams documenting buildings before, during and after restoration work${marketPhrase(i) ? ` in ${marketPhrase(i)}` : ""}.`,
    value: () =>
      "Measured capture gives a defensible record of conditions and quantities, which supports scoping, documentation and closeout.",
    cta: () => "If that fits how your projects run, I can share what a typical capture and delivery looks like.",
  },
  ENGINEER: {
    subject: (i) => `Point cloud and modeling support${marketPhrase(i) ? ` in ${marketPhrase(i)}` : ""}`,
    lead: (i) =>
      `C4 Consulting provides ${serviceSentenceFor(i)} for engineering and survey teams, including modeling from point-cloud data you already hold.`,
    value: () =>
      "We take E57, RCP or LAS data through to coordinated BIM or CAD deliverables, or perform the capture ourselves where that's easier.",
    cta: () => "If you have data waiting to be modeled or capture you'd rather subcontract, I'd be glad to discuss it.",
  },
  GOVERNMENT: {
    subject: (i) => `Existing-conditions capture for public facilities${marketPhrase(i) ? ` in ${marketPhrase(i)}` : ""}`,
    lead: (i) =>
      `C4 Consulting provides ${serviceSentenceFor(i)} for public agencies documenting existing facilities and infrastructure.`,
    value: () =>
      "Deliverables include registered point clouds, measured drawings and coordinated existing-condition models suitable for design and record use.",
    cta: () => "If documentation work is planned, I'm happy to provide capability information for your team's files.",
  },
  EXISTING_CLIENT: {
    subject: (i) => (placeLabel(i) ? `C4 on ${placeLabel(i)}` : "Next project with C4"),
    lead: () => "Checking in — happy to pick up the next project the same way as your previous ones.",
    value: (i) => `We can cover ${serviceSentenceFor(i)} with the same workflow and delivery format you already have.`,
    cta: () => "If scope is taking shape, send it over and I'll put a capture plan together.",
  },
  INBOUND_LEAD: {
    subject: (i) => (placeLabel(i) ? `Your C4 request — ${placeLabel(i)}` : "Your C4 request"),
    lead: () => "Thanks for reaching out to C4 Consulting — I've reviewed the details you submitted.",
    value: (i) => `Based on what you described, ${serviceSentenceFor(i)} is the closest fit${i.captureMethod ? `, most likely using ${i.captureMethod}` : ""}.`,
    cta: () =>
      "I have a couple of quick questions to confirm scope, and then I can prepare a detailed proposal. When is a good time to talk?",
  },
  GENERIC: {
    subject: (i) => `Existing-conditions capture${marketPhrase(i) ? ` in ${marketPhrase(i)}` : ""}`,
    lead: (i) => `C4 Consulting provides ${serviceSentenceFor(i)} for teams working in existing buildings and sites.`,
    value: () =>
      "We capture the building and deliver the resulting point cloud, CAD, BIM or virtual documentation, depending on what the project needs.",
    cta: () => "If that's relevant to work you have coming up, I'd be glad to walk through how it runs.",
  },
};

/**
 * Assembles the draft via C4_OUTREACH_V2 (deterministic, zero AI). The family
 * is still reported for existing filters/analytics.
 */
export function renderOutreachDraft(input: TemplateInput & { seed?: string }): RenderedDraft {
  const family = selectTemplateFamily(input);
  const d = renderOutreachV2({
    seed: input.seed ?? `${input.company ?? ""}|${input.address ?? ""}|${input.propertyName ?? ""}`,
    signalType: input.inbound ? "INBOUND" : input.address || input.projectCategory ? "PERMIT" : "ACCOUNT",
    scopeText: input.projectCategory ?? "",
    organizationType: input.organizationType ?? null,
    contactName: input.contactName ?? null,
    contactTitle: input.contactTitle ?? null,
    company: input.company ?? null,
    propertyName: input.propertyName ?? null,
    address: input.address ?? null,
    city: input.city ?? null,
    state: input.state ?? null,
    marketLabel: input.marketLabel ?? null,
    services: input.services,
    existingClient: Boolean(input.existingClient),
    link: input.link ?? null,
  });
  return {
    family,
    templateVersion: OUTREACH_V2_VERSION,
    subject: d.subject,
    body: d.body,
    containsPricing: false,
    variablesUsed: Object.keys(d.factsUsed),
  };
}

/** Guard used by tests and by the admin surface: no price may appear in cold outreach. */
export const draftMentionsPricing = (text: string) =>
  /\$\s?\d|\bprice\b|\bpricing\b|\bquote\b|\bestimate of\b|\bper square foot\b|\/sf\b/i.test(text);
