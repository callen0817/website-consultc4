/**
 * Permit relevance classification for C4.
 *
 * Nothing here invents facts. It only reads the text and numbers a public record
 * actually provides, and decides how likely the work is to need reality capture.
 *
 * Relevance:
 *   HIGH         — high-value work type AND a real size / valuation signal
 *   MEDIUM       — high-value work type, size unknown
 *   LOW          — plausibly commercial but the record is too thin to judge
 *   NOT_RELEVANT — clearly a micro-permit or non-construction permit
 *
 * LOW records are still ingested (never silently discarded); NOT_RELEVANT records
 * are counted in the run report but not turned into opportunities.
 */

export type Relevance = "HIGH" | "MEDIUM" | "LOW" | "NOT_RELEVANT";

export interface PermitCategory {
  slug: string;
  label: string;
  keywords: string[];
  /** Internal service suggestion shown to C4 — editable, never promised to a client. */
  services: string[];
  equipmentHint?: string;
}

/** High-value work types, strongest first. */
export const PERMIT_CATEGORIES: PermitCategory[] = [
  { slug: "hotel-renovation", label: "Hotel / hospitality renovation", keywords: ["hotel", "motel", "resort", "guestroom", "guest room", "hospitality"], services: ["LiDAR Scanning", "Scan-to-BIM", "Matterport"], equipmentHint: "NavVis VLX / Leica RTC360" },
  { slug: "hospital-renovation", label: "Hospital / medical renovation", keywords: ["hospital", "medical center", "medical office", "clinic", "surgery center", "patient tower", "healthcare"], services: ["Existing Conditions", "LiDAR Scanning", "Scan-to-BIM"], equipmentHint: "Leica RTC360" },
  { slug: "data-center", label: "Data-center work", keywords: ["data center", "data centre", "colocation", "server room", "server hall"], services: ["LiDAR Scanning", "Scan-to-BIM"], equipmentHint: "Leica RTC360" },
  { slug: "adaptive-reuse", label: "Adaptive reuse / change of use", keywords: ["adaptive reuse", "change of use", "conversion", "convert existing", "redevelopment"], services: ["Existing Conditions", "LiDAR Scanning", "Scan-to-BIM"] },
  { slug: "interior-renovation", label: "Interior renovation / alteration", keywords: ["interior renovation", "interior alteration", "interior remodel", "alteration", "alt-1", "alt 1", "alt-2", "remodel", "renovation", "renovate", "refurbish", "interior build"], services: ["Existing Conditions", "LiDAR Scanning", "Scan-to-CAD", "Scan-to-BIM"] },
  { slug: "tenant-improvement", label: "Tenant improvement / fit-out", keywords: ["tenant improvement", "tenant build", "tenant space", "fit-out", "fit out", "buildout", "build-out", "white box", "shell and core"], services: ["Existing Conditions", "Scan-to-CAD", "Floor Plans"] },
  { slug: "office-renovation", label: "Office renovation", keywords: ["office renovation", "office remodel", "office alteration", "office build"], services: ["Existing Conditions", "Scan-to-CAD", "Scan-to-BIM"] },
  { slug: "retail-renovation", label: "Retail renovation", keywords: ["retail", "restaurant", "store remodel", "storefront", "mercantile"], services: ["Existing Conditions", "Floor Plans", "Scan-to-CAD"] },
  { slug: "school-renovation", label: "School / university renovation", keywords: ["school", "university", "college", "campus", "classroom", "educational"], services: ["Existing Conditions", "LiDAR Scanning", "Scan-to-BIM"] },
  { slug: "multifamily-renovation", label: "Multifamily renovation", keywords: ["multifamily", "multi-family", "apartment building", "apartment renovation", "condominium", "dormitory"], services: ["Existing Conditions", "Floor Plans", "Matterport"] },
  { slug: "industrial-renovation", label: "Industrial / warehouse renovation", keywords: ["industrial", "warehouse", "manufacturing", "distribution center", "plant"], services: ["Existing Conditions", "LiDAR Scanning", "Scan-to-BIM"] },
  { slug: "facade-envelope", label: "Facade / building envelope", keywords: ["facade", "façade", "curtain wall", "cladding", "envelope", "exterior wall", "stucco", "waterproofing", "local law 11", "fisp", "40 year recertification", "40-year recertification", "restoration of exterior"], services: ["Terrestrial LiDAR", "Existing Conditions", "Scan-to-BIM"], equipmentHint: "Leica RTC360" },
  { slug: "roof", label: "Roof replacement / roofing", keywords: ["roof", "reroof", "re-roof", "roofing"], services: ["Drone Capture", "Photogrammetry"], equipmentHint: "Drone photogrammetry platform" },
  { slug: "historic-renovation", label: "Historic renovation", keywords: ["historic", "landmark", "preservation", "certificate of appropriateness"], services: ["Existing Conditions", "Terrestrial LiDAR", "Scan-to-BIM"], equipmentHint: "Leica RTC360" },
  { slug: "structural-renovation", label: "Structural renovation", keywords: ["structural", "shoring", "foundation repair", "seismic retrofit", "soft story", "reinforcement"], services: ["Existing Conditions", "LiDAR Scanning", "Scan-to-BIM"] },
  { slug: "mep-renovation", label: "Major MEP renovation", keywords: ["mechanical upgrade", "hvac replacement", "chiller", "air handler", "electrical service upgrade", "riser replacement", "mep upgrade", "central plant", "sprinkler system"], services: ["Existing Conditions", "LiDAR Scanning", "Scan-to-BIM"] },
  { slug: "major-addition", label: "Major addition", keywords: ["addition", "expansion", "new floor", "vertical extension", "enlargement"], services: ["Existing Conditions", "LiDAR Scanning", "Scan-to-BIM"] },
  { slug: "facility-modernization", label: "Facility modernization / capital upgrade", keywords: ["modernization", "capital improvement", "facility upgrade", "infrastructure upgrade", "renovation program"], services: ["Existing Conditions", "LiDAR Scanning"] },
  { slug: "demolition-redevelopment", label: "Demolition tied to redevelopment", keywords: ["interior demolition", "partial demolition", "demolition of interior", "selective demolition", "demo permit"], services: ["Existing Conditions", "LiDAR Scanning"] },
];

/** Clearly irrelevant micro-permits. */
export const EXCLUSION_KEYWORDS = [
  "water heater", "fixture replacement", "plumbing repair", "sewer lateral", "backflow",
  "electrical repair", "outlet", "light fixture replace", "ev charger", "generator residential",
  "fence", "gate manual", "driveway", "sidewalk repair", "shed", "carport", "awning residential",
  "pool", "spa", "hot tub", "deck residential", "window replacement residential",
  "sign permit", "signage face change", "banner", "temporary sign", "canopy sign",
  "smoke detector", "water softener", "irrigation", "landscape residential", "tree removal",
  "mechanical replacement residential", "a/c changeout", "ac changeout", "furnace replacement",
  "re-roof residential single family", "solar panel residential", "garage door", "burglar alarm",
  "food truck", "special event", "parking permit", "right of way", "row notification",
  "underground fiber", "utility connection", "gas test", "elevator inspection",
];

/** Permit descriptions that read as small residential work. */
const RESIDENTIAL_HINTS = ["single family", "single-family", "sfr", "duplex", "townhome interior", "residence", "residential"];

const norm = (s: unknown) => String(s ?? "").toLowerCase();

export interface Classification {
  relevance: Relevance;
  category: PermitCategory | null;
  services: string[];
  equipmentHint: string | null;
  reasons: string[];
  exclusion?: ScopeExclusion;
}

export interface ClassifyInput {
  description?: string | null;
  permitType?: string | null;
  propertyType?: string | null;
  squareFeet?: number | null;
  valuation?: number | null;
}

/* ---------------- explicit scope exclusions (Christopher's instruction) ---------------- */
// Learned from opportunities Christopher marks Not Interested: narrow single-trade
// or minor-work permits are never C4 work unless a larger building/site scope is stated.
const SCOPE_RULES: { code: string; label: string; re: RegExp }[] = [
  { code: "EXCLUDED_SCOPE_SEE_COMMENTS", label: "no description (\"see comments\")", re: /^\W*(see|refer to)\s+(comments?|notes?|remarks?|attached|plans?)\W*$/ },
  // Administrative / non-construction records — excluded even with a large building attached.
  { code: "EXCLUDED_SCOPE_RENEWAL", label: "renewal", re: /\b(renewals?|renew\w*|re-?issue\w*|extension of permit|permit extension)\b/ },
  { code: "EXCLUDED_SCOPE_INSPECTION", label: "inspection", re: /\b(inspections?|inspect\w*)\b/ },
  { code: "EXCLUDED_SCOPE_RECERT", label: "recertification", re: /\b(re-?certif\w*|recert|40[- ]year|fisp|local law 11|ll ?11)\b/ },
  { code: "EXCLUDED_SCOPE_SCAFFOLD", label: "scaffolding", re: /\b(scaffold\w*|sidewalk sheds?|pipe scaffold|suspended scaffold|swing stage)\b/ },
  { code: "EXCLUDED_SCOPE_STORMWATER", label: "stormwater", re: /\b(storm ?water|storm drains?|storm sewers?|drainage|retention pond|detention pond|erosion control|sediment control|swppp|catch basins?)\b/ },
  { code: "EXCLUDED_SCOPE_FENCE", label: "fence", re: /\b(fenc\w*)\b/ },
  { code: "EXCLUDED_SCOPE_SOLAR", label: "solar-only", re: /\b(solar|photovoltaic|photo-voltaic|pv (system|array|panels?|modules?)|pv\b|inverters?|battery storage|ess)\b/ },
  { code: "EXCLUDED_SCOPE_SIDEWALK", label: "sidewalk/curb-only", re: /\b(sidewalks?|side walks?|sidewalk flags?|pedestrian paving|curbs?( and gutter)?|curb cuts?|curbing|driveway apron)\b/ },
  { code: "EXCLUDED_SCOPE_TEMPORARY", label: "temporary work", re: /\b(temporary|temp\.? (structure|power|fence|stage|tent)|tents?|scaffold\w*|construction fence|sidewalk shed|construction trailer|bleachers?)\b/ },
  { code: "EXCLUDED_SCOPE_SHED", label: "shed-only", re: /\b(sheds?|storage shed|accessory shed)\b/ },
  { code: "EXCLUDED_SCOPE_SIGN", label: "sign-only", re: /\b(signs?|signage|illuminated|channel letters?|billboards?|awning sign)\b/ },
  { code: "EXCLUDED_SCOPE_DEMOLITION", label: "demolition-only", re: /\b(demoli\w*|demo\b|wrecking|teardown|tear down|abatement)\b/ },
  { code: "EXCLUDED_SCOPE_EXCAVATION", label: "excavation-only", re: /\b(excavat\w*|earthwork|earth work|grading|backfill\w*|trench\w*|digging|soil removal|site clearing|shoring)\b/ },
  { code: "EXCLUDED_SCOPE_FOUNDATION", label: "foundation-only", re: /\b(foundations?( only| repair)?|footings?|underpinning|piles?|piling)\b/ },
  { code: "EXCLUDED_SCOPE_FIRE", label: "fire protection-only", re: /\b(sprinklers?|fire (pipe|piping|line|suppression|protection|alarm|standpipe|pump|door|doors?|damper|dampers?|proofing|stopping|alarm)|standpipes?|fire pump|fireproofing|firestopping|fire alarm)\b/ },
  { code: "EXCLUDED_SCOPE_HVAC", label: "HVAC/AC-only", re: /\b(hvac|a\/?c|air condition\w*|rtus?|rooftop units?|mini[- ]?splits?|condensers?|ductwork|ducts?|heat pumps?|boilers?|furnaces?|chillers?)\b/ },
  { code: "EXCLUDED_SCOPE_MECHANICAL", label: "mechanical-only", re: /\b(mechanical|mech\b)/ },
  { code: "EXCLUDED_SCOPE_ELECTRICAL", label: "electrical-only", re: /\b(electrical|electric|wiring|rewir\w*|service upgrade|panel (upgrade|change|replacement)|meters?|generators?|ev chargers?|lighting)\b/ },
  { code: "EXCLUDED_SCOPE_PLUMBING", label: "plumbing-only", re: /\b(plumbing|water heaters?|gas (line|piping|pipe)|sewer|backflow|fixtures?|water (line|service))\b/ },
  { code: "EXCLUDED_SCOPE_MEP", label: "MEP-only", re: /\b(mep|m\/e\/p|m e p)\b/ },
  { code: "EXCLUDED_SCOPE_ROOFING", label: "roofing-only", re: /\b(roof\w*|reroof\w*|shingles?|roofing|gutters?|downspouts?|roof membrane)\b/ },
  { code: "EXCLUDED_SCOPE_WINDOWS", label: "windows-only", re: /\b(windows?|glazing|sashes?|window (replacement|installation|repair|frames?))\b/ },
  { code: "EXCLUDED_SCOPE_DOORS", label: "doors-only", re: /\b(doors?|door (replacement|installation|hardware|frames?)|doorways?)\b/ },
  { code: "EXCLUDED_SCOPE_TRUSSES", label: "trusses-only", re: /\btruss\w*\b/ },
  { code: "EXCLUDED_SCOPE_ELEVATOR", label: "elevator-only", re: /\b(elevator\w*|escalator\w*|dumbwaiters?|chair ?lifts?|platform lifts?|wheelchair lifts?|lift (installation|modernization|repair))\b/ },
];
/** Wording that shows a larger C4-relevant project, not a minor single-trade job. */
const LARGER_SCOPE = /\b(renovat\w*|partitions?|finishes|framing|ceilings?|millwork|general construction|construct\w*|rebuild\w*|built|remodel\w*|layout|new (walls?|floors?|kitchen|bath\w*|offices?|stor(e|y))|alteration\w*|new (building|construction|structure)|addition|interior|fit[- ]?out|facade|façade|change of use|adaptive reuse|campus|site improvements?|site work|streetscape|reconstruction|mixed[- ]use|multi[- ]?family|build[- ]out|gut|conversion|expansion)\b/;
export type ScopeExclusion = string;

/** Narrow-scope work → excluded. A mention inside a larger relevant project is retained. */
const ALWAYS_EXCLUDE = new Set(["EXCLUDED_SCOPE_RENEWAL", "EXCLUDED_SCOPE_INSPECTION", "EXCLUDED_SCOPE_RECERT", "EXCLUDED_SCOPE_SCAFFOLD"]);
const SITE_TRADE_ONLY = new Set(["EXCLUDED_SCOPE_DEMOLITION", "EXCLUDED_SCOPE_EXCAVATION", "EXCLUDED_SCOPE_FOUNDATION", "EXCLUDED_SCOPE_SIDEWALK",
  "EXCLUDED_SCOPE_FIRE", "EXCLUDED_SCOPE_HVAC", "EXCLUDED_SCOPE_MECHANICAL", "EXCLUDED_SCOPE_ELECTRICAL", "EXCLUDED_SCOPE_PLUMBING", "EXCLUDED_SCOPE_MEP",
  "EXCLUDED_SCOPE_ROOFING", "EXCLUDED_SCOPE_WINDOWS", "EXCLUDED_SCOPE_DOORS", "EXCLUDED_SCOPE_TRUSSES", "EXCLUDED_SCOPE_ELEVATOR"]);
export function scopeExclusion(text: string, squareFeet?: number | null, valuation?: number | null): ScopeExclusion | null {
  const hay = norm(text);
  if (!hay || SCOPE_RULES[0].re.test(hay)) return "EXCLUDED_SCOPE_SEE_COMMENTS";
  const hard = SCOPE_RULES.find((r) => ALWAYS_EXCLUDE.has(r.code) && r.re.test(hay));
  if (hard) return hard.code;
  // Demolition wording ("interior demolition") is not itself a larger build scope.
  const buildText = hay
    .replace(/\b(interior|selective|partial|full|total|complete)?\s*(demoli\w*|demo)\b( of (the )?(interior|existing)?)?/g, " ")
    .replace(/\binterior\s+(doors?|windows?|glazing)\b/g, " ");
  if (LARGER_SCOPE.test(buildText)) return null;
  const hit = SCOPE_RULES.slice(1).find((r) => r.re.test(hay))?.code ?? null;
  // Site-prep / single-trade work (demolition, excavation, foundation, curb, wiring, fixtures, any MEP, or
  // combinations of them) is excluded even on large jobs unless real building work is described.
  if (hit && SITE_TRADE_ONLY.has(hit)) return hit;
  const larger = (squareFeet ?? 0) >= 5000 || (valuation ?? 0) >= 500_000;
  return larger ? null : hit;
}
export const scopeLabel = (code: string) => SCOPE_RULES.find((r) => r.code === code)?.label ?? "excluded scope";

/** NYC DOB minor / administrative filing types — always excluded (A3 minor alteration, PA place of assembly,
 *  SI/SC subdivision filings, SG sign, plus single-trade work types and "No Work"). NB, A1, A2 are kept; DM (demolition) is excluded. */
export const MINOR_NYC_FILING_TYPES = new Set(["a3", "pa", "si", "sc", "sg", "fa", "sp", "sd", "pl", "mh", "eq", "cc", "fo", "dm", "no work"]);

/** Deterministic relevance + service fit from the record's own text and numbers. */
export function classifyPermit(input: ClassifyInput): Classification {
  const hay = [input.description, input.permitType, input.propertyType].map(norm).join(" ");
  const reasons: string[] = [];

  // Explicit survey deliverables take precedence over trade words in the site name.
  // Do not discard a request for scanning a mechanical room or a glass facade.
  if (/\b(matterport|li ?dar|laser scan(s|ning)?|3d scan(s|ning)?|reality capture|scan[- ]to[- ](bim|cad|revit)|point clouds?|as[- ]built (surveys?|plans?|drawings?|models?|documentation)|existing conditions (surveys?|documentation|models?|drawings?))\b/i.test(input.description ?? "")) {
    const category: PermitCategory = {
      slug: "existing-conditions-survey", label: "Existing conditions survey",
      keywords: [], services: ["LiDAR Scanning", "Scan-to-BIM", "Matterport"],
    };
    return { relevance: "HIGH", category, services: category.services, equipmentHint: null,
      reasons: ["The description explicitly requests existing conditions or capture work."] };
  }
  const code = norm(input.permitType).trim();
  if (MINOR_NYC_FILING_TYPES.has(code)) {
    return { relevance: "NOT_RELEVANT", category: null, services: [], equipmentHint: null, exclusion: "EXCLUDED_NYC_FILING_TYPE",
      reasons: [`EXCLUDED_NYC_FILING_TYPE: minor/administrative NYC filing type (${code.toUpperCase()}).`] };
  }
  const scope = scopeExclusion(input.description?.trim() ? input.description : hay, input.squareFeet, input.valuation);
  if (scope) {
    return { relevance: "NOT_RELEVANT", category: null, services: [], equipmentHint: null, exclusion: scope,
      reasons: [`${scope}: ${scopeLabel(scope)} work with no larger building/site scope.`] };
  }

  const category = PERMIT_CATEGORIES.find((c) => c.keywords.some((k) => hay.includes(k))) ?? null;
  const excluded = EXCLUSION_KEYWORDS.find((k) => hay.includes(k)) ?? null;
  const residential =
    RESIDENTIAL_HINTS.some((k) => hay.includes(k)) &&
    (input.squareFeet == null || input.squareFeet < 6000) &&
    (input.valuation == null || input.valuation < 500_000);

  if (excluded && !category) {
    return { relevance: "NOT_RELEVANT", category: null, services: [], equipmentHint: null, reasons: [`Micro-permit signal ("${excluded}") and no high-value work type.`] };
  }
  if (residential && !category) {
    return { relevance: "NOT_RELEVANT", category: null, services: [], equipmentHint: null, reasons: ["Small residential work with no commercial work type."] };
  }
  if (!category) {
    return {
      relevance: "LOW",
      category: null,
      services: [],
      equipmentHint: null,
      reasons: ["No high-value work type detected in the record text — kept for review, not discarded."],
    };
  }

  reasons.push(`${category.label} detected in the permit record.`);
  let relevance: Relevance = "MEDIUM";

  if (input.squareFeet != null && input.squareFeet >= 5000) {
    relevance = "HIGH";
    reasons.push(`Square footage reported by the source (${Math.round(input.squareFeet).toLocaleString()} sq ft).`);
  } else if (input.valuation != null && input.valuation >= 500_000) {
    relevance = "HIGH";
    reasons.push(`Reported construction valuation ${formatUsd(input.valuation)}.`);
  } else if (input.squareFeet != null || input.valuation != null) {
    reasons.push("Size or valuation present but below the high-relevance threshold.");
  } else {
    reasons.push("No square footage or valuation in the record — size unknown.");
  }

  if (residential) {
    relevance = relevance === "HIGH" ? "MEDIUM" : "LOW";
    reasons.push("Residential property type — down-ranked.");
  }
  if (excluded) {
    relevance = relevance === "HIGH" ? "MEDIUM" : "LOW";
    reasons.push(`Minor-work wording also present ("${excluded}") — down-ranked.`);
  }

  return { relevance, category, services: category.services, equipmentHint: category.equipmentHint ?? null, reasons };
}

export const formatUsd = (n: number) =>
  `$${Math.round(n).toLocaleString("en-US")}`;

/* ------------------------------------------------- organization normalization */

const ORG_NOISE =
  /\b(llc|l\.l\.c|inc|incorporated|corp|corporation|co|company|ltd|limited|lp|llp|pllc|plc|group|holdings|associates|architects|architecture|architect|engineering|engineers|construction|builders|contracting|contractors|development|developers|properties|property|management|the|and)\b/g;

export const normalizeOrg = (name?: string | null) =>
  String(name ?? "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(ORG_NOISE, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, "-");

/**
 * Conservative organization matching. Identical normalized stems are treated as a
 * likely match (HIGH); a stem that merely contains the other is a possible match
 * (LOW) and is never merged automatically.
 */
export function orgMatchConfidence(a?: string | null, b?: string | null): "HIGH" | "LOW" | "NONE" {
  const na = normalizeOrg(a);
  const nb = normalizeOrg(b);
  if (!na || !nb) return "NONE";
  if (na === nb) return "HIGH";
  if (na.length >= 4 && nb.length >= 4 && (na.startsWith(nb) || nb.startsWith(na))) return "LOW";
  return "NONE";
}

export type ParticipantRole =
  | "owner" | "applicant" | "architect" | "engineer" | "contractor" | "expeditor" | "developer" | "other";

export interface Participant {
  role: ParticipantRole;
  name: string;
  sourceField: string;
  confidence: "HIGH" | "MEDIUM" | "LOW";
}

/** Organization type inferred only from an explicit role, never guessed from a name. */
export function orgTypeForRole(role: ParticipantRole): string | null {
  switch (role) {
    case "architect": return "architecture-firm";
    case "contractor": return "general-contractor";
    case "developer": return "developer";
    case "owner": return "property-owner";
    default: return null;
  }
}
