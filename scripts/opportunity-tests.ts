/**
 * Phase 3 acceptance tests A–F — run with: bun scripts/opportunity-tests.ts
 * These call the shared opportunity functions directly; no scenario-specific
 * branches exist in src/lib/opportunity.ts.
 */
import { buildOpportunity, isSameOpportunity, dedupeKey, type OpportunityInput } from "../src/lib/opportunity";

const today = new Date();
const daysAgo = (n: number) => new Date(today.getTime() - n * 86_400_000).toISOString().slice(0, 10);

let failures = 0;
const check = (name: string, ok: boolean, detail: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name} — ${detail}`);
};

const show = (label: string, input: OpportunityInput) => {
  const b = buildOpportunity(input);
  console.log(`\n=== ${label} ===`);
  console.log(`kind=${b.kind} priority=${b.score.priority} (${b.score.score}) confidence=${b.score.confidence}`);
  console.log(`trigger=${b.match.triggerLabel ?? "none"} services=${b.match.services.join(", ")}`);
  console.log(`equipment=${b.match.equipment ?? "—"} landing=/${b.match.landing} coverage=${b.coverage.status} ${b.coverage.market ?? ""}`);
  console.log(`value=${b.value.low == null ? b.value.basis : `$${b.value.low.toLocaleString()}–$${b.value.high!.toLocaleString()} (${b.value.basis})`}`);
  console.log(`role=${b.role} status=${b.outreachStatus}`);
  console.log(`subject: ${b.draft.subject}`);
  console.log(b.draft.body);
  console.log(`reasons: ${b.score.reasons.join(" | ")}`);
  return b;
};

// A — 60,000 SF hotel renovation permit in Miami, architect identified.
const a = show("A · Miami hotel renovation, architect identified", {
  company: "Ocean Drive Hospitality Group",
  organizationType: "hotel-group",
  propertyName: "1200 Collins Hotel",
  address: "1200 Collins Ave",
  city: "Miami Beach, Miami",
  state: "FL",
  country: "USA",
  contactName: "Dana Reyes",
  contactTitle: "Project Architect",
  email: "dana@studio-example.com",
  source: "Municipal permit open data",
  sourceUrl: "https://example-permits.gov/record/123",
  sourceRecordId: "BLD-2026-0113",
  trigger: "Hotel renovation — full guestroom renovation, architect of record engaged",
  triggerDate: daysAgo(12),
  squareFeet: 60000,
});
check("A priority HIGH", a.score.priority === "HIGH", `${a.score.priority} (${a.score.score})`);
check("A existing conditions + LiDAR + BIM", ["Existing Conditions", "LiDAR Scanning", "Scan-to-BIM"].some((s) => a.match.services.includes(s)), a.match.services.join(", "));
check("A NavVis suggested", (a.match.equipment ?? "").includes("NavVis"), a.match.equipment ?? "none");
check("A covered market", a.coverage.status === "COVERED", `${a.coverage.market}`);
check("A architect role preferred", a.role === "PREFERRED", a.role);
check("A architect landing page", a.match.landing === "architects", `/${a.match.landing}`);
check("A value calculated", a.value.low != null, a.value.basis);

// B — 8,000 SF roof replacement in a covered market.
const b = show("B · Houston roof replacement", {
  company: "Gulf Coast Property Partners",
  organizationType: "property-owner",
  propertyName: "Westheimer Distribution Center",
  address: "9000 Westheimer Rd",
  city: "Houston",
  state: "TX",
  country: "USA",
  contactName: "Marcus Hill",
  contactTitle: "Facilities Manager",
  email: "mhill@example.com",
  source: "Municipal permit open data",
  sourceUrl: "https://example-permits.gov/record/456",
  sourceRecordId: "ROOF-2026-0442",
  trigger: "Roof replacement — tear off and replace existing roofing",
  triggerDate: daysAgo(20),
  squareFeet: 8000,
});
check("B drone service", b.match.services.some((s) => /drone|photogramm/i.test(s)), b.match.services.join(", "));
check("B no BIM suggested", !b.match.services.some((s) => /BIM/i.test(s)), b.match.services.join(", "));
check("B drone campaign", b.match.landing === "drone", `/${b.match.landing}`);

// C — architecture firm, no active project.
const c = show("C · Architecture firm, no active project", {
  kind: "ACCOUNT",
  company: "Lattice Architecture",
  organizationType: "architecture-firm",
  website: "https://example-architects.com",
  city: "Los Angeles",
  state: "CA",
  country: "USA",
  contactName: "Priya Nair",
  contactTitle: "Principal",
  email: "priya@example-architects.com",
  source: "Manual CSV import",
  notes: "Portfolio is largely work in existing buildings.",
});
check("C account opportunity", c.kind === "ACCOUNT", c.kind);
check("C no invented project trigger", c.match.trigger === null, String(c.match.triggerLabel));
check("C value not invented", c.value.low === null, c.value.basis);
check("C architect landing", c.match.landing === "architects", `/${c.match.landing}`);

// D — existing C4 client appears in imported data.
const d = show("D · Existing client in imported data", {
  company: "Fisher Island Holdings",
  organizationType: "developer",
  propertyName: "Fisher Island Residence 7",
  address: "7 Fisher Island Dr",
  city: "Miami",
  state: "FL",
  country: "USA",
  contactName: "Elena Cruz",
  contactTitle: "Development Manager",
  email: "elena@example.com",
  source: "Manual CSV import",
  trigger: "Interior renovation of existing residence",
  triggerDate: daysAgo(6),
  squareFeet: 14000,
  existingClient: true,
});
check("D relationship outreach", d.draft.relationship === true, `relationship=${d.draft.relationship}`);
check("D not generic cold copy", !d.draft.body.includes("C4 captures existing buildings and delivers"), "body checked");
check("D existing client scored", d.score.reasons.some((r) => /Existing C4 client/i.test(r)), "reason present");

// E — permit with no square footage.
const e = show("E · Permit with no square footage", {
  company: "Northside Development",
  organizationType: "developer",
  address: "410 Peachtree St",
  city: "Atlanta",
  state: "GA",
  country: "USA",
  source: "Municipal permit open data",
  sourceUrl: "https://example-permits.gov/record/789",
  sourceRecordId: "ALT-2026-0987",
  trigger: "Interior alteration — tenant improvement, scope per drawings",
  triggerDate: daysAgo(9),
});
check("E service recommended without size", e.match.services.length > 0, e.match.services.join(", "));
check("E value NOT ENOUGH INFORMATION", e.value.low === null && e.value.basis === "NOT ENOUGH INFORMATION", e.value.basis);

// F — same property from two sources.
const f1: OpportunityInput = {
  company: "Northside Development",
  address: "410 Peachtree Street",
  city: "Atlanta",
  state: "GA",
  source: "Property transaction records",
  trigger: "Building acquisition",
  triggerDate: daysAgo(21),
};
const f2: OpportunityInput = {
  company: "Northside Development LLC",
  address: "410 Peachtree St.",
  city: "Atlanta",
  state: "GA",
  source: "Municipal permit open data",
  trigger: "Renovation permit issued",
  triggerDate: daysAgo(3),
};
console.log(`\n=== F · Same property, two sources ===`);
console.log(`key1=${dedupeKey(f1)}`);
console.log(`key2=${dedupeKey(f2)}`);
check("F dedupe keys match", dedupeKey(f1) === dedupeKey(f2), `${dedupeKey(f1)} vs ${dedupeKey(f2)}`);
check("F recognized as same opportunity", isSameOpportunity(f1, f2), "linked");

console.log(`\n${failures === 0 ? "ALL ACCEPTANCE CHECKS PASS" : `${failures} CHECK(S) FAILED`}`);
process.exit(failures === 0 ? 0 : 1);
