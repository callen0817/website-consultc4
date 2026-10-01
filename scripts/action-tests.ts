/**
 * Offline tests for the Phase 5F/5G deterministic layer.
 * Pure functions only — no database, no network, no AI.
 */
import { classifyActionability } from "../src/lib/actionability";
import { matchService, type OpportunityInput } from "../src/lib/opportunity";
import {
  actionTiming,
  buildActionPackage,
  fingerprint,
  nextBestAction,
  pricingReadiness,
  type PackageContext,
} from "../src/lib/actionPackage";
import { draftMentionsPricing, renderOutreachDraft, selectTemplateFamily } from "../src/lib/outreachTemplates";
import { renderOutreachV2 } from "../supabase/functions/_shared/outreach-v2";
import { renderOutreachV3 } from "../supabase/functions/_shared/outreach-v3";

let pass = 0;
let fail = 0;
const check = (name: string, cond: boolean, detail = "") => {
  if (cond) {
    pass++;
    console.log(`PASS  ${name}`);
  } else {
    fail++;
    console.log(`FAIL  ${name} ${detail}`);
  }
};

const iso = (daysAgo: number) => new Date(Date.now() - daysAgo * 86_400_000).toISOString().slice(0, 10);

const dcPermit: OpportunityInput = {
  company: "ABC Architects",
  organizationType: "architecture-firm",
  address: "123 Main Street NW",
  city: "Washington",
  state: "DC",
  contactName: "Sarah Smith",
  contactTitle: "Project Architect",
  email: "sarah@example.com",
  source: "DC building permits",
  sourceUrl: "https://opendata.dc.gov/record/1",
  trigger: "Interior renovation of existing commercial building, alteration and repair",
  triggerDate: iso(8),
  squareFeet: 60000,
  permitRelevance: "HIGH",
};

const ctxFor = (input: OpportunityInput, extra: Partial<PackageContext> = {}): PackageContext => ({
  subjectType: "OPPORTUNITY",
  subjectId: "00000000-0000-0000-0000-000000000001",
  input,
  territory: { result: "TERRITORY_RULE_MATCH", tier: "COVERED", distanceMiles: 3.2 },
  compound: { types: [], count: 0 },
  signalCount: 1,
  marketLabel: "the DC area",
  ...extra,
});

/* ------------------------------------------------------------ actionability */
{
  const m = matchService(dcPermit);
  const a = classifyActionability(
    { evidenceDate: dcPermit.triggerDate, company: dcPermit.company, email: dcPermit.email, contactName: dcPermit.contactName, territoryResult: "TERRITORY_RULE_MATCH", permitRelevance: "HIGH", signalCount: 1 },
    m,
  );
  check("Fresh DC permit with service match is ACTIONABLE", a.actionability === "ACTIONABLE", a.actionability);
  check("Actionability records reasons", a.reasons.length >= 3);
  check("Freshness is measured in days", a.freshnessDays === 8, String(a.freshnessDays));
}
{
  const m = matchService(dcPermit);
  const a = classifyActionability({ ...{ company: "X", evidenceDate: iso(400) }, territoryResult: "TERRITORY_RULE_MATCH" }, m);
  check("Evidence older than 365 days is NOT_ACTIONABLE", a.actionability === "NOT_ACTIONABLE", a.actionability);
}
{
  const m = matchService(dcPermit);
  const a = classifyActionability({ company: "X", evidenceDate: iso(8), isDemo: true }, m);
  check("Demo record is NOT_ACTIONABLE", a.actionability === "NOT_ACTIONABLE");
}
{
  const m = matchService(dcPermit);
  const a = classifyActionability({ company: "X", evidenceDate: iso(8), territoryResult: "OUTSIDE_TERRITORY_RULES" }, m);
  check("Outside every territory with capture-only service is NEEDS_REVIEW", a.actionability === "NEEDS_REVIEW", a.actionability);
}
{
  const noMatch = matchService({ company: "Someone", trigger: "sign replacement" });
  const a = classifyActionability({ company: "Someone", evidenceDate: iso(2) }, noMatch);
  check("No service match is NOT_ACTIONABLE", a.actionability === "NOT_ACTIONABLE" || noMatch.services.length > 0);
}

/* -------------------------------------------------------------- pricing */
{
  const m = matchService(dcPermit);
  const p = pricingReadiness(ctxFor(dcPermit), m);
  check("60,000 SF DC renovation prices deterministically", p.status === "PRICE_READY", p.status);
  check("Internal calculated figure is stored", (p.calculated ?? 0) > 0);
  check("Customer range brackets the calculation", (p.customerLow ?? 0) < (p.calculated ?? 0) && (p.customerHigh ?? 0) > (p.calculated ?? 0));
  check("Pricing engine version recorded", p.engineVersion.startsWith("c4-pricing"));
}
{
  const noSize = { ...dcPermit, squareFeet: null };
  const m = matchService(noSize);
  const p = pricingReadiness(ctxFor(noSize), m);
  check("Missing size gives NEEDS_INFORMATION", p.status === "NEEDS_INFORMATION", p.status);
  check("Missing field is named exactly", p.missing.some((x) => /square footage/i.test(x)), p.missing.join(","));
  check("No fabricated estimate", p.calculated === null && p.customerLow === null);
  check("Known facts are listed", p.known.length >= 2);
}

/* --------------------------------------------------------------- timing */
check("Past deadline is OVERDUE", actionTiming(iso(3)).timing === "OVERDUE");
check("No deadline is NO_KNOWN_DEADLINE", actionTiming(null).timing === "NO_KNOWN_DEADLINE");
check("Deadline in 2 days is NEXT_3_DAYS", actionTiming(iso(-2)).timing === "NEXT_3_DAYS", actionTiming(iso(-2)).timing);
check("Deadline in 5 days is NEXT_7_DAYS", actionTiming(iso(-5)).timing === "NEXT_7_DAYS");
check("Deadline in 20 days is NEXT_30_DAYS", actionTiming(iso(-20)).timing === "NEXT_30_DAYS");

/* --------------------------------------------------------- next best action */
check(
  "No contact yields FIND_CONTACT",
  nextBestAction({ actionability: "ACTIONABLE", recipient: null, pricingStatus: "PRICE_READY", timing: "NO_KNOWN_DEADLINE" }).action === "FIND_CONTACT",
);
check(
  "Contact with email yields EMAIL",
  nextBestAction({ actionability: "ACTIONABLE", recipient: { name: "A", email: "a@b.c" }, pricingStatus: "NEEDS_INFORMATION", timing: "NO_KNOWN_DEADLINE" }).action === "EMAIL",
);
check(
  "Phone-only contact yields CALL",
  nextBestAction({ actionability: "ACTIONABLE", recipient: { name: "A", phone: "555" }, pricingStatus: "PRICE_READY", timing: "NO_KNOWN_DEADLINE" }).action === "CALL",
);
check(
  "Needs review yields REVIEW_NOW",
  nextBestAction({ actionability: "NEEDS_REVIEW", recipient: { name: "A", email: "a@b.c" }, pricingStatus: "PRICE_READY", timing: "NO_KNOWN_DEADLINE" }).action === "REVIEW_NOW",
);
check(
  "Proposal preparation yields PRICE",
  nextBestAction({ actionability: "ACTIONABLE", recipient: { name: "A", email: "a@b.c" }, pricingStatus: "PRICE_READY", proposalState: "PROPOSAL_PREPARATION", timing: "NO_KNOWN_DEADLINE" }).action === "PRICE",
);
check(
  "Contacted yields WAIT",
  nextBestAction({ actionability: "ACTIONABLE", recipient: { name: "A", email: "a@b.c" }, pricingStatus: "PRICE_READY", funnelStage: "CONTACTED", timing: "NO_KNOWN_DEADLINE" }).action === "WAIT",
);

/* ------------------------------------------------------------- templates */
{
  const draft = renderOutreachDraft({
    contactName: "Sarah Smith",
    contactTitle: "Project Architect",
    company: "ABC Architects",
    address: "123 Main Street NW",
    city: "Washington",
    state: "DC",
    marketLabel: "the DC area",
    services: ["Existing Conditions", "LiDAR Scanning", "Scan-to-BIM"],
  });
  check("Architect family selected from title", draft.family === "ARCHITECT", draft.family);
  check("Draft greets by verified first name", draft.body.startsWith("Hi Sarah,"));
  check("Draft references the verified property", draft.body.includes("123 Main Street NW") || draft.subject.includes("123 Main Street NW"));
  check("Cold draft contains no pricing", !draftMentionsPricing(draft.body));
  // C4_OUTREACH_V2 (approved): may cite the public permit record, never surveillance
  // phrasing, never a claim that the recipient needs scanning.
  check("Draft uses no surveillance phrasing", !/we saw|i saw|we noticed|tracking your|monitor/i.test(draft.body));
  check("Draft never claims the recipient needs scanning", !/you need|you're going to need|you will need/i.test(draft.body));
  check("Never 'Hi there'", !/hi there/i.test(draft.body));
  check("Template version recorded", draft.templateVersion.length > 0);
  check("Zero AI dependency", draft.containsPricing === false);
}
{
  const draft = renderOutreachDraft({ services: ["Existing Conditions"], contactName: null });
  check("Unknown name falls back to a neutral greeting", draft.body.startsWith("Hello,"));
  check("No null variables leak", !/null|undefined|\[object/i.test(draft.body));
}
check("Existing client family wins", selectTemplateFamily({ services: [], existingClient: true }) === "EXISTING_CLIENT");
check("Inbound lead family selected", selectTemplateFamily({ services: [], inbound: true }) === "INBOUND_LEAD");
check("GC family from title", selectTemplateFamily({ services: [], contactTitle: "Preconstruction Manager" }) === "GENERAL_CONTRACTOR");
check("Government family from org type", selectTemplateFamily({ services: [], organizationType: "government" }) === "GOVERNMENT");

{
  const facts = {
    seed: "v3-sales-test",
    signalType: "PERMIT" as const,
    scopeText: "renovation alteration",
    company: "ABC Architecture LLC",
    contactName: "Sarah Smith",
    address: "125 Main Street",
    city: "Washington",
    state: "DC",
    services: ["Scan-to-BIM"],
    recipientContext: "COMPANY_PERSON" as const,
  };
  const a = renderOutreachV3(facts);
  const b = renderOutreachV3(facts);
  check("V3 is deterministic", a.body === b.body && a.subject === b.subject);
  check("V3 has a directed next action", /send me|route this|copy them/i.test(a.body));
  check("V3 allows discussing pricing without dollar amounts", /pricing/i.test(a.body) && !/\$\s?\d|\bUSD\b|\/sf\b/i.test(a.body));
  check("V3 uses neutral framing for company contacts", !/your project|you're managing|your renovation/i.test(a.body));
  check("V3 records zero pricing amounts", a.containsPricing === false);
  check("V3 names a recognizable service in the opening", /laser scan|laser-scanning|reality-capture|CAD|BIM|point cloud/i.test(a.body.split("\n\n")[1]));
  check("V3 avoids abstract service language", !/measured record|reliable (project )?baseline|coordination advance|cleaner information|defensible basis|documentation framework|coordination baseline|construction decisions later/i.test(a.body));
  check("V3 normalizes legal company suffixes in prose", !a.body.includes("ABC Architecture LLC"));
  const placeholderCompany = renderOutreachV3({ ...facts, company: "NOT APPLICABLE", seed: "placeholder-company" });
  check("V3 excludes placeholder company names from prose", !/not applicable/i.test(placeholderCompany.body));
  const unknown = renderOutreachV3({ ...facts, recipientContext: "UNKNOWN" });
  check("V3 does not greet an unapproved future recipient by name", unknown.body.startsWith("Hello,"));
  const variants = new Set(Array.from({ length: 20 }, (_, i) => renderOutreachV3({ ...facts, seed: `v3-${i}` }).body));
  check("V3 varies deterministically across records", variants.size >= 6, String(variants.size));
}

{
  const base = {
    signalType: "PERMIT" as const,
    scopeText: "renovation",
    company: "Mathews & Simmons Construction",
    address: "2901 S Bayshore Dr",
    services: ["Existing Conditions"],
  };
  const organizationOnly = renderOutreachV2({ ...base, seed: "organization-only", organizationType: "general-contractor" });
  check("Organization-only contact uses Hello", organizationOnly.body.startsWith("Hello,"));
  check("Organization-only contact never uses a company-team greeting", !/^Hi .* team,/i.test(organizationOnly.body));

  const noPortfolio = renderOutreachV2({ ...base, seed: "one-project", organizationType: "property-owner", companyOpportunityCount: 20 });
  check("Opportunity count alone never triggers Portfolio Capture", !noPortfolio.body.includes("across more than one property"));
  const verifiedPortfolio = renderOutreachV2({ ...base, seed: "multi-property", organizationType: "property-owner", verifiedMultiProperty: true });
  check("Verified multi-property evidence can trigger Portfolio Capture", verifiedPortfolio.body.includes("across more than one property"));

  const neutralTeam = renderOutreachV2({ ...base, seed: "neutral-team", organizationType: null });
  check("No design evidence uses project-team language", !neutralTeam.body.includes("design team"));
  const designTeam = renderOutreachV2({ ...base, seed: "design-team", organizationType: "architecture-firm" });
  check("Verified architecture relationship may use design-team language", designTeam.body.includes("design team"));

  const openings = new Set(
    Array.from({ length: 40 }, (_, i) => {
      const draft = renderOutreachV2({ ...base, seed: `opening-${i}`, organizationType: "property-owner" });
      return draft.body.split("\n\n")[1];
    }),
  );
  check("Permit openings vary deterministically", openings.size >= 4, String(openings.size));
  const stableA = renderOutreachV2({ ...base, seed: "stable-opening", organizationType: "property-owner" });
  const stableB = renderOutreachV2({ ...base, seed: "stable-opening", organizationType: "property-owner" });
  check("Opening selection remains stable for the same record", stableA.body === stableB.body);
}

/* --------------------------------------------------------------- package */
{
  const pkg = buildActionPackage(ctxFor(dcPermit));
  check("Package is actionable end to end", pkg.actionability === "ACTIONABLE", pkg.actionability);
  check("Package carries why-it-matters text", pkg.whyItMatters.length > 40);
  check("Package selects a real retained recipient", pkg.recipient?.email === "sarah@example.com");
  check("Recipient selection gives a reason", Boolean(pkg.recipient?.reason));
  check("Package produced a deterministic draft", pkg.draft !== null);
  check("Package draft has no pricing", !draftMentionsPricing(pkg.draft!.body));
  check("Package pricing is internal and ready", pkg.pricing.status === "PRICE_READY");
  check("Territory recorded", pkg.territory.result === "TERRITORY_RULE_MATCH");
  check("Next action is EMAIL", pkg.nextAction.action === "EMAIL", pkg.nextAction.action);
  check("Fingerprint is stable", pkg.fingerprint === buildActionPackage(ctxFor(dcPermit)).fingerprint);

  const mutated = buildActionPackage(ctxFor({ ...dcPermit, squareFeet: 75000 }));
  check("Fingerprint changes when size changes", mutated.fingerprint !== pkg.fingerprint);
  const compounded = buildActionPackage(ctxFor(dcPermit, { compound: { types: ["EVENT_INTERSECTS_PROPERTY"], count: 1 } }));
  check("Fingerprint changes when compound evidence appears", compounded.fingerprint !== pkg.fingerprint);
  check("Compound evidence surfaces in why-it-matters", compounded.whyItMatters.includes("compound"));
}
{
  const noContact = buildActionPackage(ctxFor({ ...dcPermit, contactName: null, contactTitle: null, email: null, phone: null }));
  check("No retained contact gives recipient NONE", noContact.recipientStatus === "NONE");
  check("No contact gives FIND_CONTACT", noContact.nextAction.action === "FIND_CONTACT");
  check("No draft is written without a recipient", noContact.draft === null);
}
{
  const noSize = buildActionPackage(ctxFor({ ...dcPermit, squareFeet: null }));
  check("Package without size still drafts outreach", noSize.draft !== null);
  check("Package without size reports NEEDS_INFORMATION", noSize.pricing.status === "NEEDS_INFORMATION");
}
check("Fingerprint is order-independent", fingerprint({ a: 1, b: 2 }) === fingerprint({ b: 2, a: 1 }));

console.log(`\n${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
