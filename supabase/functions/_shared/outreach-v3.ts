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
  const direct = f.recipientContext === "DIRECT_PROJECT";
  const general = f.recipientContext === "GENERAL_COMPANY";
  const first = general || !["DIRECT_PROJECT", "COMPANY_PERSON"].includes(f.recipientContext ?? "UNKNOWN") ? null : verifiedFirstName(f.contactName);
  const greeting = first ? `Hi ${first},` : "Hello,";
  const project = place ? `the ${label} at ${place}` : `the ${label}${f.city ? ` in ${tidy(f.city)}` : ""}`;

  const openings = f.signalType === "PERMIT"
    ? [
        `The filing for ${project} caught my attention. C4 can laser scan the existing building and provide accurate existing-condition drawings, CAD or BIM for the project team.`,
        `I came across ${project}. C4 can use 3D laser scanning to capture the existing conditions and deliver CAD drawings, a BIM model or a point cloud for the project team.`,
        `The upcoming work at ${place ?? tidy(f.city) ?? "this property"} is a strong fit for existing-condition scanning. C4 can scan the building once and provide accurate CAD, BIM or point-cloud deliverables.`
      ]
    : [
        `The published scope for ${place ?? tidy(f.noticeTitle) ?? "this project"} is a strong fit for C4's laser-scanning and reality-capture services.`,
        `I came across the published project information for ${place ?? tidy(f.noticeTitle) ?? "this work"}. C4 can capture the existing conditions and provide the CAD, BIM or point-cloud deliverables the project team needs.`,
      ];

  const values: Record<string, string[]> = {
    REMOTE_BIM: [
      "If the point cloud is already available, C4 can turn it into accurate CAD drawings or a BIM model without scanning the building again.",
    ],
    SCAN_TO_BIM: [
      "C4 can handle the laser scanning and Scan-to-BIM work, giving the design team accurate existing conditions without repeated field measuring.",
      "For this scope, C4 can scan the existing conditions once and deliver accurate CAD drawings or a BIM model for the project team.",
    ],
    FIELD_CONDITIONS: [
      "Accurate scans upfront can reduce field measuring, return site visits and coordination issues later.",
      "Laser scanning gives the project team accurate existing conditions to work from and can reduce rework caused by incomplete field measurements.",
    ],
    MEP_CONDITIONS: [
      "C4 can laser scan the existing MEP systems and deliver a point cloud or BIM model for routing, coordination and documentation.",
    ],
    PROGRESS: [
      "C4 can scan the site at defined milestones, giving the project team clear visual documentation before concealment and through closeout.",
    ],
    PRE_DEMOLITION: [
      "C4 can laser scan the building before demolition and deliver a point cloud, CAD drawings or BIM model for the project team.",
    ],
    ENVELOPE: [
      "C4 can document the roof or facade with drone capture and LiDAR scanning, then deliver accurate plans, elevations or point clouds.",
    ],
    RESTORATION: [
      "C4 can use laser scanning, photos or a virtual tour to document conditions before, during and after the work for scoping and closeout.",
    ],
    OWNER_RECORD: [
      "C4 can scan the property and deliver accurate floor plans, point clouds, BIM models or a virtual tour for planning and facility documentation.",
    ],
    RELATIONSHIP: [
      "C4 can carry the next scope from field capture through BIM/CAD using the same accountable workflow and delivery standard.",
    ],
    GENERIC: [
      "C4 can laser scan the existing building or site and deliver accurate CAD drawings, a BIM model or a point cloud for the project team.",
    ],
  };

  const credibility = pick(f.seed, "credibility", [
    "C4 provides laser scanning and Scan-to-BIM services for architects, contractors, engineers and property teams on similar projects.",
    "We handle the site scanning and the CAD/BIM deliverables, so the project team has one company responsible from field capture through delivery.",
    "C4 gives project teams accurate existing conditions without tying up their own staff with field measuring and repeat site visits.",
  ]);
  const ctas = angle === "REMOTE_BIM"
    ? ["Send the scan format, approximate area and required deliverables, and I'll turn that into a clear production scope."]
    : general
      ? [
          `Please route this to the person handling laser scanning or existing-condition documentation${company ? ` at ${company}` : ""}. I can review the scope this week and discuss the site visit, deliverables and pricing.`,
        ]
      : [
          "I can get the site visit and deliverables scoped quickly. Send me your target schedule or a time to connect this week, and we'll go over the scanning, deliverables and pricing.",
          "Send me the target site date and required deliverables, and I'll get the scanning scope moving.",
          `I'm available to review the scope this week. Send me a time that works and we'll cover the scanning, deliverables and pricing.${!direct && company ? ` If someone else at ${company} is handling the existing-condition work, please copy them and I'll take it from there.` : ""}`,
        ];

  const subjectBase = place ?? "Existing Conditions";
  const subjects = angle === "REMOTE_BIM"
    ? [`BIM/CAD Documentation — ${subjectBase}`, `Point Cloud to BIM/CAD — ${subjectBase}`]
    : angle === "SCAN_TO_BIM"
      ? [`Scan-to-BIM — ${subjectBase}`, `Existing Conditions — ${subjectBase}`]
      : [`Reality Capture — ${subjectBase}`, `Existing Conditions — ${subjectBase}`, `${subjectBase} — Existing Conditions`];
  const body = [greeting, "", pick(f.seed, "opening-v3", openings), "", pick(f.seed, "value-v3", values[angle]), "", credibility, "", pick(f.seed, "cta-v3", ctas), ...(f.link ? ["", f.link] : []), "", "Christopher", "C4 Consulting"].join("\n");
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