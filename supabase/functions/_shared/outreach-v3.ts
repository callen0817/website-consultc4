/** C4_OUTREACH_V3 — deterministic sales-driven project outreach. Zero AI. */
import {
  classifyRole,
  classifyScope,
  displayAddress,
  factsFromOpportunityRow,
  selectAngle,
  titleCase,
  verifiedFirstName,
  type V2Facts,
} from "./outreach-v2.ts";

export const OUTREACH_V3_VERSION = "C4_OUTREACH_V3@1.1.1";
const PROHIBITED_PRICE = /\$\s?\d|\bUSD\b|\bestimate of\b|\bper square foot\b|\/sf\b|\bvaluation\b|\bmillion\b/i;

export interface V3Facts extends V2Facts {
  recipientContext?: "DIRECT_PROJECT" | "COMPANY_PERSON" | "GENERAL_COMPANY" | "UNKNOWN";
}

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h;
};
const pick = <T>(seed: string, block: string, values: T[]) => values[hash(`${seed}:${block}`) % values.length];
const tidy = (s?: string | null) => {
  const v = (s ?? "").replace(/\s+/g, " ").trim();
  return v && v === v.toUpperCase() ? titleCase(v) : v || null;
};
const displayCompany = (s?: string | null) => {
  const value = tidy(s);
  if (!value) return null;
  if (/^(n\/?a|not applicable|none|unknown|owner|homeowner)$/i.test(value)) return null;
  const normalized = value.replace(/[,.]?\s+(L\.L\.C\.|LLC|LTD\.?|INC\.?|CORP\.?|CORPORATION|LP|LLP|PLLC|PC|PA)$/i, "").trim();
  return normalized && !/^\d+\s/.test(normalized) ? normalized : null;
};

const scopeLabel = (scope: ReturnType<typeof classifyScope>) => ({
  DEMOLITION: "demolition", NEW_CONSTRUCTION: "new construction", ADDITION: "addition",
  RECERTIFICATION: "recertification", FACADE: "facade work", ROOF: "roof work",
  RESTORATION: "restoration", MEP: "MEP work", INTERIOR: "interior renovation",
  ALTERATION: "alteration", RENOVATION: "renovation",
}[scope ?? ""] ?? "upcoming work");

export function renderOutreachV3(f: V3Facts) {
  const scope = classifyScope(f.scopeText);
  const role = classifyRole(f);
  const { angle, rule } = selectAngle(f, scope, role);
  const address = displayAddress(f.address, f.city);
  const property = tidy(f.propertyName);
  const place = property && !/\d/.test(property) ? property : address;
  const label = scopeLabel(scope);
  const company = displayCompany(f.company);
  const general = f.recipientContext === "GENERAL_COMPANY";
  const first = general || !["DIRECT_PROJECT", "COMPANY_PERSON"].includes(f.recipientContext ?? "UNKNOWN") ? null : verifiedFirstName(f.contactName);
  const greeting = first ? `Hi ${first},` : "Hello,";
  const project = place ? `the ${label} at ${place}` : `the ${label}${f.city ? ` in ${tidy(f.city)}` : ""}`;

  // Keep the scope, offer and next step factual; avoid repeated sales claims.
  const openings = f.signalType === "PERMIT"
    ? [`I saw the permit filing for ${project}.`, `I found the filing for ${project}.`]
    : [place || f.noticeTitle ? `I saw the project notice for ${place ?? tidy(f.noticeTitle)}.` : "I saw the project notice."];

  const values: Record<string, string> = {
    REMOTE_BIM: "If you already have a point cloud, we can turn it into CAD drawings or a Revit model.",
    SCAN_TO_BIM: "We can scan the existing space and deliver measured CAD drawings or a Revit model.",
    FIELD_CONDITIONS: "We can capture the existing layout with LiDAR and deliver a point cloud or measured drawings.",
    MEP_CONDITIONS: "We can scan the existing MEP systems and provide a point cloud or Revit model for coordination.",
    PROGRESS: "We can scan the site at key stages, including before work is covered up.",
    PRE_DEMOLITION: "We can scan the areas in scope before demolition and deliver a point cloud or measured drawings.",
    ENVELOPE: "We can document the roof or facade and provide elevations or a point cloud.",
    RESTORATION: "We can scan the affected areas before work begins so the team has a record of what was there.",
    OWNER_RECORD: "We can scan the property and provide measured plans or a Revit model for your records.",
    RELATIONSHIP: "We can handle the field scan and turn it into CAD drawings or a Revit model.",
    GENERIC: "We can scan the areas in scope and provide a point cloud, CAD drawings, or a Revit model.",
  };
  const question = general
    ? `Who handles existing-conditions documentation${company ? ` at ${company}` : ""}?`
    : angle === "REMOTE_BIM"
      ? "Do you already have scan data for this project?"
      : "Has the team already documented the existing conditions?";
  const subjectBase = place ? ` for ${place}` : "";
  const subjects = angle === "REMOTE_BIM"
    ? [`Point cloud to CAD or BIM${subjectBase}`]
    : angle === "SCAN_TO_BIM"
      ? [`Scan-to-BIM${subjectBase}`, `Existing conditions${subjectBase}`]
      : [`Existing conditions${subjectBase}`];
  const body = [greeting, "", pick(f.seed, "opening-v3", openings), values[angle] ?? values.GENERIC, "", question, ...(f.link ? ["", f.link] : []), "", "Christopher", "C4 Consulting"].join("\n");
  const subject = pick(f.seed, "subject-v3", subjects);
  if (PROHIBITED_PRICE.test(body) || PROHIBITED_PRICE.test(subject)) throw new Error("C4_OUTREACH_V3 refused pricing amounts");
  return {
    generator: OUTREACH_V3_VERSION,
    subject, body, angle, scope, role,
    greeting: first ? "FIRST_NAME" as const : "HELLO" as const,
    rules: [`scope: ${scope ?? "unclassified"}`, `role: ${role}`, `angle: ${rule}`, `recipient: ${f.recipientContext ?? "UNKNOWN"}`],
    factsUsed: { ...(place ? { place } : {}), ...(scope ? { scope: label } : {}), ...(company ? { company } : {}) },
    containsPricing: false as const,
  };
}

export { factsFromOpportunityRow };