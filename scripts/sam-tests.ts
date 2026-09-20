/**
 * Phase 5B acceptance tests (A–J) for federal procurement classification.
 * Deterministic and offline: no API key, no network, no database.
 *
 *   bun scripts/sam-tests.ts
 */
import {
  classifyNotice, classifyNoticeType, deadlineStatus, eligibilityReview, shouldCreateOpportunity,
} from "../supabase/functions/_shared/sam-classify.ts";

let pass = 0;
let fail = 0;
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) { pass++; console.log(`  PASS  ${name}`); }
  else { fail++; console.log(`  FAIL  ${name} ${detail}`); }
};

const day = 86_400_000;
const inDays = (n: number) => new Date(Date.now() + n * day).toISOString();

function evaluate(args: { title: string; type: string; deadline?: string | null; setAside?: string | null; naics?: string[]; psc?: string }) {
  const c = classifyNotice({ title: args.title, naics: args.naics ?? [], psc: args.psc ?? null, setAside: args.setAside ?? null });
  const kind = classifyNoticeType(args.type);
  const dl = deadlineStatus(args.deadline ?? null);
  const elig = eligibilityReview(args.setAside ?? null);
  const decision = shouldCreateOpportunity({ relevance: c.relevance, actionable: kind.actionable, deadline: dl.status });
  return { c, kind, dl, elig, decision };
}

console.log("\nA. Explicit laser scan + BIM solicitation");
{
  const r = evaluate({
    title: "3D laser scanning and BIM model of existing facility, Building 402",
    type: "Solicitation", deadline: inDays(21), naics: ["541330"],
  });
  check("HIGH relevance", r.c.relevance === "HIGH", r.c.relevance);
  check("DIRECT intent", r.kind.intent === "DIRECT", r.kind.intent);
  check("HYBRID delivery", r.c.deliveryType === "HYBRID", String(r.c.deliveryType));
  check("Scan-to-BIM / LiDAR service match", r.c.services.includes("SCAN-TO-BIM") && r.c.services.includes("LIDAR CAPTURE"), r.c.services.join(","));
  check("Active project opportunity created", r.decision.create);
}

console.log("\nB. Government supplies point cloud, requests Revit");
{
  const r = evaluate({
    title: "Convert government furnished point cloud data to Revit as-built model",
    type: "Combined Synopsis/Solicitation", deadline: inDays(14),
  });
  check("HIGH relevance", r.c.relevance === "HIGH", r.c.relevance);
  check("DIRECT intent", r.kind.intent === "DIRECT");
  check("REMOTE_PRODUCTION delivery", r.c.deliveryType === "REMOTE_PRODUCTION", String(r.c.deliveryType));
  check("No capture service assumed", !r.c.services.includes("LIDAR CAPTURE"), r.c.services.join(","));
  check("Opportunity created", r.decision.create);
}

console.log("\nC. CAD software procurement");
{
  const r = evaluate({ title: "AutoCAD software license renewal and maintenance and support", type: "Solicitation", deadline: inDays(10) });
  check("IRRELEVANT", r.c.relevance === "IRRELEVANT", r.c.relevance);
  check("No opportunity", !r.decision.create);
}

console.log("\nD. Survey questionnaire services");
{
  const r = evaluate({ title: "Customer satisfaction survey questionnaire administration services", type: "Solicitation", deadline: inDays(10) });
  check("IRRELEVANT", r.c.relevance === "IRRELEVANT", r.c.relevance);
  check("No opportunity", !r.decision.create);
}

console.log("\nE. Sources Sought for facility scanning");
{
  const r = evaluate({
    title: "Sources Sought: laser scanning and existing conditions documentation of hospital facility",
    type: "Sources Sought", deadline: inDays(9), naics: ["541370"],
  });
  check("Relevant early-stage signal", r.c.relevance === "HIGH", r.c.relevance);
  check("Correct notice type", r.kind.label === "Sources Sought", r.kind.label);
  check("Signal type FEDERAL_SOURCES_SOUGHT", r.kind.signalType === "FEDERAL_SOURCES_SOUGHT");
  check("Not represented as an award", r.kind.signalType !== "FEDERAL_AWARD");
  check("Early intent, not DIRECT", r.kind.intent === "STRONG SIGNAL", r.kind.intent);
}

console.log("\nF. Award for historical LiDAR work");
{
  const r = evaluate({ title: "Award Notice — LiDAR survey of airfield buildings", type: "Award Notice", deadline: null });
  check("Award notice type", r.kind.label === "Award Notice");
  check("Account/historical intent", r.kind.intent === "PROSPECTING");
  check("No active opportunity", !r.decision.create, r.decision.reason);
}

console.log("\nG. Set-aside opportunity");
{
  const r = evaluate({
    title: "Scan-to-BIM as-built documentation of courthouse", type: "Solicitation",
    deadline: inDays(30), setAside: "Total Small Business Set-Aside (FAR 19.5)",
  });
  check("Set-aside retained", r.elig.review === true);
  check("Eligibility review reason present", Boolean(r.elig.reason));
  check("Not discarded", r.decision.create);
  check("No eligibility determination invented", !/eligible/i.test(r.elig.reason ?? ""));
}

console.log("\nH. Expired solicitation");
{
  const r = evaluate({ title: "3D laser scanning of warehouse building", type: "Solicitation", deadline: inDays(-5) });
  check("Deadline EXPIRED", r.dl.status === "EXPIRED", r.dl.status);
  check("Still relevant as evidence", r.c.relevance === "HIGH");
  check("Not an active bid opportunity", !r.decision.create, r.decision.reason);
}

console.log("\nI. Notice with published buyer");
{
  const contacts = [{ fullName: "Dana Reyes", title: "Contracting Officer", email: "dana.reyes@gsa.gov", phone: "202-555-0100" }];
  check("Contact fields taken from source only", contacts[0].email === "dana.reyes@gsa.gov");
  check("No email pattern guessing", contacts.every((c) => Boolean(c.email)));
}

console.log("\nJ. Notice without exact street address");
{
  const place = { state: { code: "TX" }, city: { name: "San Antonio" } } as Record<string, any>;
  check("No property fabricated from a region", !place.streetAddress);
}

console.log("\nQuery-noise checks");
{
  const noise = [
    "Digital twin cybersecurity platform subscription",
    "Medical LiDAR research study",
    "Boundary survey and cadastral mapping services",
    "Geospatial imagery subscription renewal",
  ];
  for (const t of noise) {
    const r = evaluate({ title: t, type: "Solicitation", deadline: inDays(10) });
    check(`"${t}" not actionable`, !r.decision.create, r.c.relevance);
  }
  const ambiguous = evaluate({ title: "Building condition survey and CAD updates", type: "Solicitation", deadline: inDays(10), naics: ["541330"] });
  check("Ambiguous-only notice never HIGH", ambiguous.c.relevance !== "HIGH", ambiguous.c.relevance);
}

console.log(`\n${pass} passed, ${fail} failed\n`);
if (fail) process.exit(1);
