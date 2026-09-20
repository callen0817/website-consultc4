/**
 * Phase 5B — federal procurement relevance classification for C4.
 *
 * Deterministic and explainable. Every outcome carries the reasons that produced
 * it, and nothing is inferred that the notice does not actually say. An AI model is
 * never required to reach a verdict here.
 *
 *   HIGH        — explicit reality-capture / BIM / CAD-conversion scope on a building
 *   MEDIUM      — a real C4 term, but the built-environment scope is not established
 *   LOW          — only ambiguous wording, kept for tuning, no active opportunity
 *   IRRELEVANT   — clearly not C4 work (software, research, opinion surveys, etc.)
 */

export type SamRelevance = "HIGH" | "MEDIUM" | "LOW" | "IRRELEVANT";
export type DeliveryType = "REMOTE_PRODUCTION" | "PHYSICAL_CAPTURE" | "HYBRID";
export type IntentStrength = "DIRECT" | "STRONG SIGNAL" | "COMPOUND SIGNAL" | "EVENT SIGNAL" | "PROSPECTING";
export type DeadlineStatus = "URGENT" | "SOON" | "ACTIVE" | "EXPIRED" | "UNKNOWN";

/** Unambiguous C4 scope wording. */
export const STRONG_TERMS = [
  "scan to bim", "scan-to-bim", "scan to cad", "laser scan", "laser scanning", "3d laser",
  "point cloud", "point-cloud", "e57", "recap", "as-built", "as built", "asbuilt",
  "existing condition", "existing conditions", "reality capture", "matterport",
  "revit", "building information model", "building information modeling", "bim",
  "photogrammetr", "lidar", "terrestrial scanning", "terrestrial laser",
  "mobile mapping", "navvis", "rtc360", "faro focus", "leica scan",
  "cad conversion", "drawing conversion", "floor plan", "floorplan",
  "facility documentation", "building documentation", "measured drawing",
];

/** Terms that alone prove nothing — they appear in thousands of unrelated notices. */
export const AMBIGUOUS_TERMS = [
  "cad", "survey", "mapping", "scanning", "scanner", "digital twin", "3d model",
  "modeling", "drone", "uas", "unmanned aircraft", "geospatial", "vdc", "imaging",
];

/** Evidence that the work concerns a real building, facility or structure. */
export const BUILT_ENVIRONMENT_TERMS = [
  "building", "buildings", "facility", "facilities", "campus", "structure", "structural",
  "architectural", "architecture", "renovation", "renovate", "alteration", "rehabilitation",
  "repair", "roof", "hangar", "barracks", "dormitory", "hospital", "clinic", "warehouse",
  "plant", "station", "terminal", "courthouse", "school", "laboratory", "office space",
  "floor plan", "floorplan", "as-built", "as built", "existing condition", "mep",
  "hvac", "plumbing", "electrical system", "site plan", "utility", "bridge", "dam",
  "tunnel", "pier", "wharf", "runway", "housing", "museum", "library", "depot",
];

/** Hard exclusions — if these describe the buy, it is not C4 work. */
export const EXCLUSION_PHRASES = [
  "software license", "software licenses", "licence renewal", "license renewal",
  "subscription", "seat license", "maintenance and support", "software maintenance",
  "training course", "certification course", "curriculum",
  "questionnaire", "opinion survey", "customer satisfaction survey", "survey of employees",
  "telephone survey", "market research survey", "polling",
  "research and development", "research study", "research services", "clinical",
  "medical", "medical device", "dental", "biological", "pharmaceutical",
  "atmospheric lidar", "weather radar", "ocean", "bathymetric", "hydrographic",
  "cybersecurity", "cyber security", "information technology services",
  "staff augmentation", "janitorial", "landscaping services", "pest control",
  "furniture", "vehicle", "ammunition", "uniform", "food service",
  "satellite imagery", "aerial imagery subscription", "wildlife", "vegetation survey",
  "land surveying services for boundary", "boundary survey", "cadastral",
];

/** NAICS codes that support (never alone prove) a C4-relevant buy. */
export const SUPPORTING_NAICS = ["541310", "541320", "541330", "541350", "541360", "541370", "541380", "541519", "541990", "236220", "238990"];

/** PSC / FSC groups that support a C4-relevant buy. */
export const SUPPORTING_PSC_PREFIXES = ["C1", "C2", "R425", "Y1", "Z1", "Z2", "B505", "B542", "AE", "AR"];

export interface SamClassifyInput {
  title?: string | null;
  description?: string | null;
  noticeType?: string | null;
  naics?: string[] | null;
  psc?: string | null;
  setAside?: string | null;
}

export interface SamClassification {
  relevance: SamRelevance;
  reasons: string[];
  matchedStrong: string[];
  matchedAmbiguous: string[];
  exclusion: string | null;
  services: string[];
  deliveryType: DeliveryType | null;
  falsePositiveTheme: string | null;
}

const norm = (v: unknown) => String(v ?? "").toLowerCase();
const hit = (hay: string, terms: string[]) => terms.filter((t) => hay.includes(t));

export function classifyNotice(input: SamClassifyInput): SamClassification {
  const hay = [input.title, input.description, input.psc].map(norm).join(" • ");
  const reasons: string[] = [];

  const strong = hit(hay, STRONG_TERMS);
  const ambiguous = hit(hay, AMBIGUOUS_TERMS);
  const built = hit(hay, BUILT_ENVIRONMENT_TERMS);
  const exclusion = EXCLUSION_PHRASES.find((p) => hay.includes(p)) ?? null;
  const naics = (input.naics ?? []).filter(Boolean);
  const naicsSupport = naics.some((c) => SUPPORTING_NAICS.includes(String(c).slice(0, 6)));
  const pscSupport = SUPPORTING_PSC_PREFIXES.some((p) => norm(input.psc).startsWith(p.toLowerCase()));

  // Exclusions win unless explicit capture/model scope on a building is also stated.
  if (exclusion && !(strong.length && built.length)) {
    return {
      relevance: "IRRELEVANT",
      reasons: [`Excluded wording "${exclusion}" describes the buy and no building capture or modelling scope is stated.`],
      matchedStrong: strong, matchedAmbiguous: ambiguous, exclusion,
      services: [], deliveryType: null,
      falsePositiveTheme: exclusion,
    };
  }

  if (!strong.length && !ambiguous.length) {
    return {
      relevance: "IRRELEVANT",
      reasons: ["No reality-capture, BIM or CAD-conversion wording in the notice."],
      matchedStrong: [], matchedAmbiguous: [], exclusion,
      services: [], deliveryType: null, falsePositiveTheme: null,
    };
  }

  if (!strong.length) {
    // Ambiguous only: never promoted on keyword presence alone.
    const relevance: SamRelevance = built.length && (naicsSupport || pscSupport) ? "LOW" : "IRRELEVANT";
    reasons.push(`Only ambiguous wording (${ambiguous.join(", ")}) — not treated as C4 demand on its own.`);
    if (built.length) reasons.push(`Building or facility context present (${built.slice(0, 3).join(", ")}).`);
    if (naicsSupport) reasons.push(`Supporting NAICS ${naics.join(", ")}.`);
    if (pscSupport) reasons.push(`Supporting product/service code ${input.psc}.`);
    return {
      relevance, reasons,
      matchedStrong: [], matchedAmbiguous: ambiguous, exclusion,
      services: [], deliveryType: null,
      falsePositiveTheme: relevance === "IRRELEVANT" ? ambiguous[0] : null,
    };
  }

  reasons.push(`Explicit C4 scope wording: ${strong.join(", ")}.`);
  let relevance: SamRelevance = "MEDIUM";
  if (built.length) {
    relevance = "HIGH";
    reasons.push(`Applies to a building, facility or structure (${built.slice(0, 3).join(", ")}).`);
  } else {
    reasons.push("No building, facility or structure context stated — held at medium for human review.");
  }
  if (naicsSupport) reasons.push(`Supporting NAICS ${naics.join(", ")}.`);
  if (pscSupport) reasons.push(`Supporting product/service code ${input.psc}.`);
  if (exclusion) reasons.push(`Note: "${exclusion}" also appears in the notice — verify the actual scope.`);

  const { services, deliveryType, reason } = matchServices(hay, strong);
  if (reason) reasons.push(reason);

  return {
    relevance, reasons,
    matchedStrong: strong, matchedAmbiguous: ambiguous, exclusion,
    services, deliveryType, falsePositiveTheme: null,
  };
}

/* ----------------------------------------------------- C4 service + delivery fit */

const GOV_SUPPLIES_CLOUD = [
  "government will provide", "government furnished", "government-furnished", "will be provided",
  "provided point cloud", "existing point cloud", "existing scan data", "from point cloud",
  "point cloud to revit", "convert point cloud", "e57", "provided scan",
];

export function matchServices(hay: string, strong: string[]): { services: string[]; deliveryType: DeliveryType | null; reason: string | null } {
  const has = (t: string) => hay.includes(t);
  const services: string[] = [];

  const wantsModel = ["revit", "bim", "building information model", "cad", "drawing", "floor plan", "as-built", "as built", "model"].some(has);
  const wantsCapture = ["laser scan", "3d laser", "lidar", "scanning", "reality capture", "matterport", "photogrammetr", "mobile mapping", "on-site", "site visit", "field"].some(has);
  const cloudSupplied = GOV_SUPPLIES_CLOUD.some(has);

  if (has("matterport") || has("virtual tour")) services.push("MATTERPORT / VIRTUAL DOCUMENTATION");
  if (has("photogrammetr") || has("drone") || has("uas") || has("unmanned aircraft")) services.push("DRONE / PHOTOGRAMMETRY");
  if (has("mobile mapping") || has("navvis")) services.push("MOBILE MAPPING");
  if (has("lidar") || has("laser scan") || has("3d laser") || has("terrestrial")) services.push("LIDAR CAPTURE");
  if (has("point cloud") || has("e57") || has("recap")) services.push("POINT CLOUD PROCESSING");
  if (has("scan to bim") || has("scan-to-bim") || (wantsCapture && (has("revit") || has("bim")))) services.push("SCAN-TO-BIM");
  if (has("revit") || has("building information model")) services.push("REMOTE BIM");
  if (has("cad conversion") || has("drawing conversion") || (has("cad") && has("convert"))) services.push("REMOTE CAD");
  if (has("existing condition") || has("as-built") || has("as built") || has("measured drawing")) services.push("EXISTING CONDITIONS");
  if (has("facility documentation") || has("building documentation") || has("floor plan") || has("floorplan")) services.push("FACILITY DOCUMENTATION");
  if (services.length === 0) services.push("OTHER / REVIEW");

  let deliveryType: DeliveryType | null = null;
  let reason: string | null = null;

  if (cloudSupplied && wantsModel && !has("on-site") && !has("site visit")) {
    deliveryType = "REMOTE_PRODUCTION";
    reason = "Notice indicates capture data already exists or is furnished — modelling can be delivered remotely, so no capture mobilisation is assumed.";
  } else if (wantsCapture && wantsModel) {
    deliveryType = "HYBRID";
    reason = "Notice asks for both field capture and modelled or drawn deliverables.";
  } else if (wantsCapture) {
    deliveryType = "PHYSICAL_CAPTURE";
    reason = "Notice asks for field capture on site.";
  } else if (wantsModel) {
    deliveryType = "REMOTE_PRODUCTION";
    reason = "Notice asks for modelling or drafting deliverables only.";
  }

  if (deliveryType === null && strong.length) deliveryType = "HYBRID";

  const ordered = [...new Set(services)];
  if (ordered.length > 1 && ordered[0] === "OTHER / REVIEW") ordered.shift();
  return { services: ordered, deliveryType, reason };
}

/* ------------------------------------------------------------------ notice types */

export interface NoticeKind {
  label: string;
  signalType: string;
  intent: IntentStrength;
  /** Whether the notice can represent an active, biddable requirement. */
  actionable: boolean;
}

export function classifyNoticeType(rawType?: string | null): NoticeKind {
  const t = norm(rawType);
  if (t.includes("combined")) return { label: "Combined Synopsis/Solicitation", signalType: "FEDERAL_SOLICITATION", intent: "DIRECT", actionable: true };
  if (t.includes("solicitation") && !t.includes("pre")) return { label: "Solicitation", signalType: "FEDERAL_SOLICITATION", intent: "DIRECT", actionable: true };
  if (t.includes("presolicitation") || t.includes("pre-solicitation")) return { label: "Presolicitation", signalType: "FEDERAL_PRESOLICITATION", intent: "STRONG SIGNAL", actionable: true };
  if (t.includes("sources sought")) return { label: "Sources Sought", signalType: "FEDERAL_SOURCES_SOUGHT", intent: "STRONG SIGNAL", actionable: true };
  if (t.includes("request for information") || t === "rfi") return { label: "Request for Information", signalType: "FEDERAL_RFI", intent: "STRONG SIGNAL", actionable: true };
  if (t.includes("award")) return { label: "Award Notice", signalType: "FEDERAL_AWARD", intent: "PROSPECTING", actionable: false };
  if (t.includes("justification")) return { label: "Justification", signalType: "FEDERAL_JUSTIFICATION", intent: "PROSPECTING", actionable: false };
  if (t.includes("intent to bundle")) return { label: "Intent to Bundle", signalType: "FEDERAL_SPECIAL_NOTICE", intent: "PROSPECTING", actionable: false };
  if (t.includes("special notice")) return { label: "Special Notice", signalType: "FEDERAL_SPECIAL_NOTICE", intent: "STRONG SIGNAL", actionable: true };
  if (t.includes("sale of surplus")) return { label: "Sale of Surplus Property", signalType: "FEDERAL_SPECIAL_NOTICE", intent: "PROSPECTING", actionable: false };
  return { label: rawType ? String(rawType) : "Unknown", signalType: "FEDERAL_NOTICE", intent: "PROSPECTING", actionable: false };
}

/* ---------------------------------------------------------------------- deadlines */

export function deadlineStatus(deadline?: string | null, now = new Date()): { status: DeadlineStatus; daysRemaining: number | null } {
  if (!deadline) return { status: "UNKNOWN", daysRemaining: null };
  const when = new Date(deadline);
  if (Number.isNaN(when.getTime())) return { status: "UNKNOWN", daysRemaining: null };
  const days = Math.ceil((when.getTime() - now.getTime()) / 86_400_000);
  if (days < 0) return { status: "EXPIRED", daysRemaining: days };
  if (days <= 3) return { status: "URGENT", daysRemaining: days };
  if (days <= 7) return { status: "SOON", daysRemaining: days };
  return { status: "ACTIVE", daysRemaining: days };
}

/** Set-asides always require a human eligibility check — never assumed. */
export function eligibilityReview(setAside?: string | null): { review: boolean; reason: string | null } {
  const s = String(setAside ?? "").trim();
  if (!s) return { review: false, reason: null };
  return { review: true, reason: `Set-aside "${s}" published by the source — C4 eligibility must be verified by a person; nothing is assumed.` };
}

/** Does a retained notice justify an active opportunity in the review queue? */
export function shouldCreateOpportunity(args: {
  relevance: SamRelevance;
  actionable: boolean;
  deadline: DeadlineStatus;
}): { create: boolean; reason: string } {
  if (args.relevance === "IRRELEVANT" || args.relevance === "LOW") {
    return { create: false, reason: "Retained as research evidence only — not added to the active queue." };
  }
  if (!args.actionable) {
    return { create: false, reason: "Notice type is historical or account intelligence, not an active requirement." };
  }
  if (args.deadline === "EXPIRED") {
    return { create: false, reason: "Response deadline has passed — retained as historical evidence, not an active bid." };
  }
  return { create: true, reason: args.relevance === "HIGH" ? "High relevance, active and actionable." : "Medium relevance and active — queued for human review." };
}

/* --------------------------------------------------- conservative org normalizing */

/** Mirrors the database's intel_norm_company so entity identity stays consistent. */
export const normCompany = (name?: string | null) =>
  String(name ?? "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/\b(llc|l l c|inc|incorporated|corp|corporation|co|company|ltd|limited|lp|llp|plc|the)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Mirrors the database's intel_norm. */
export const normText = (t?: string | null) =>
  String(t ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
