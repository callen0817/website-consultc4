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

export const OUTREACH_V3_VERSION = "C4_OUTREACH_V3@1.0.0";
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
  const direct = f.recipientContext === "DIRECT_PROJECT";
  const general = f.recipientContext === "GENERAL_COMPANY";
  const first = general || !["DIRECT_PROJECT", "COMPANY_PERSON"].includes(f.recipientContext ?? "UNKNOWN") ? null : verifiedFirstName(f.contactName);
  const greeting = first ? `Hi ${first},` : "Hello,";
  const project = place ? `the ${label} at ${place}` : `the ${label}${f.city ? ` in ${tidy(f.city)}` : ""}`;

  const openings = f.signalType === "PERMIT"
    ? [
        `The filing for ${project} caught my attention. Accurate existing-condition documentation early gives the project team a reliable baseline before design and coordination advance.`,
        `The upcoming work at ${place ?? tidy(f.city) ?? "this property"} is a strong fit for accurate existing-condition capture. Documenting the building early can eliminate repeated field verification later.`,
        `I came across ${project}. This is the stage where a measured existing-condition record can give the project team a cleaner starting point for design and coordination.`,
      ]
    : [
        `The published scope for ${place ?? tidy(f.noticeTitle) ?? "this project"} is a strong fit for C4's reality-capture and digital-delivery work.`,
        `I came across the published project information for ${place ?? tidy(f.noticeTitle) ?? "this work"}. Accurate project information early creates a stronger basis for coordination and delivery.`,
      ];

  const values: Record<string, string[]> = {
    REMOTE_BIM: [
      "If the point cloud is already available, C4 can take it through project-ready BIM or CAD without recapturing the building, keeping production moving through one accountable workflow.",
    ],
    SCAN_TO_BIM: [
      "C4 can handle the field capture and deliver project-ready BIM/CAD, giving the team measured existing conditions instead of spending design time reconstructing field information.",
      "For this scope, C4 can capture the existing conditions once and deliver a coordinated BIM/CAD baseline for the project team to work from.",
    ],
    FIELD_CONDITIONS: [
      "C4 can document the field conditions and deliver registered point clouds and as-built BIM/CAD, reducing avoidable return visits and coordination gaps.",
      "A measured record now gives the project team cleaner information for coordination, sequencing and construction decisions later.",
    ],
    MEP_CONDITIONS: [
      "C4 can laser-scan the existing MEP conditions and deliver point clouds or coordinated models for routing, coordination and documentation.",
    ],
    PROGRESS: [
      "C4 can establish a measured baseline and return at defined milestones, giving the project team a consistent record before concealment and through closeout.",
    ],
    PRE_DEMOLITION: [
      "C4 can capture the building before demolition and deliver a measured record the project team can use as work advances.",
    ],
    ENVELOPE: [
      "C4 can document the roof and facade with LiDAR and drone capture, then deliver measured plans, elevations or point clouds for the project team.",
    ],
    RESTORATION: [
      "C4 can document conditions before, during and after the work, creating a defensible measured record for scoping, coordination and closeout.",
    ],
    OWNER_RECORD: [
      "C4 can capture the property and deliver measured floor plans, point clouds or BIM models that support planning, coordination and the long-term building record.",
    ],
    RELATIONSHIP: [
      "C4 can carry the next scope from field capture through BIM/CAD using the same accountable workflow and delivery standard.",
    ],
    GENERIC: [
      "C4 can capture the existing building or site and deliver the point cloud, CAD, BIM or visual documentation the project team needs to move forward with better information.",
    ],
  };

  const credibility = pick(f.seed, "credibility", [
    "C4 does this work for architects, contractors, engineers and property teams managing similar renovation and existing-condition scopes.",
    "We handle reality capture through project-ready BIM/CAD, giving the team one accountable workflow from the field through the deliverable.",
    "C4 supports project teams that need accurate existing conditions without tying up their own staff with field measurement and documentation.",
  ]);
  const ctas = angle === "REMOTE_BIM"
    ? ["Send the scan format, approximate area and required deliverables, and I'll turn that into a clear production scope."]
    : general
      ? [
          `Please route this to the person coordinating existing-condition documentation${f.company ? ` at ${tidy(f.company)}` : ""}. I can review the scope this week and come prepared to discuss capture approach, schedule and pricing.`,
        ]
      : [
          "I can get this scoped quickly. Send me the target capture window or a time for a 10-minute project review, and we'll cover the capture approach, deliverables and pricing.",
          "Send me the target site date or a time to review the project this week, and I'll get the capture scope moving.",
          `I'm available to review the scope this week. Send me a time that works and we'll cover the capture plan, deliverables and pricing.${!direct && f.company ? ` If someone else at ${tidy(f.company)} is coordinating this work, please copy them and I'll take it from there.` : ""}`,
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
    factsUsed: { ...(place ? { place } : {}), ...(scope ? { scope: label } : {}), ...(f.company ? { company: f.company } : {}) },
    containsPricing: false as const,
  };
}

export { factsFromOpportunityRow };