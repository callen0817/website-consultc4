/**
 * C4 opportunity intelligence rules — configurable in one place.
 *
 * Nothing in here invents data. Rules only interpret facts supplied by a source
 * (permit text, transaction record, imported row). Unknown stays unknown.
 */
import type { Deliverable, ProjectType } from "@/lib/captureRecommendation";

export type OpportunityKind = "PROJECT" | "ACCOUNT";

export const OUTREACH_STATUSES = [
  "NOT_RESEARCHED",
  "RESEARCHED",
  "CONTACT_FOUND",
  "DRAFT_READY",
  "APPROVED",
  "READY_TO_SEND",
  "SENT",
  "REPLIED",
  "INTERESTED",
  "NOT_INTERESTED",
  "FOLLOW_UP",
  "CONVERTED",
] as const;
export type OutreachStatus = (typeof OUTREACH_STATUSES)[number];

export const ORGANIZATION_TYPES = [
  "architecture-firm",
  "general-contractor",
  "developer",
  "property-owner",
  "property-manager",
  "facility-operator",
  "hotel-group",
  "retail-brand",
  "school",
  "hospital",
  "government",
  "industrial",
  "data-center",
  "multifamily",
  "surveyor",
  "reality-capture-company",
  "other",
] as const;
export type OrganizationType = (typeof ORGANIZATION_TYPES)[number];

/** Campaign landing experiences already routed in the app. */
export type LandingSlug =
  | "scan-to-bim"
  | "lidar"
  | "matterport"
  | "drone"
  | "existing-conditions"
  | "architects"
  | "contractors"
  | "property";

export interface TriggerRule {
  slug: string;
  label: string;
  /** 3 = strongly implies a C4 need, 1 = weak / ambient signal. */
  strength: 1 | 2 | 3;
  keywords: string[];
  projectType?: ProjectType;
  /** Internal, editable service suggestion. */
  services: string[];
  deliverables: Deliverable[];
  equipmentHint?: string;
  landing: LandingSlug;
}

export const TRIGGERS: TriggerRule[] = [
  {
    slug: "renovation-permit",
    label: "Renovation permit",
    strength: 3,
    keywords: ["renovation", "renovate", "remodel", "refurbish", "modernization", "modernisation"],
    services: ["Existing Conditions", "LiDAR Scanning", "Scan-to-BIM"],
    deliverables: ["existing-conditions", "3d-model"],
    landing: "scan-to-bim",
  },
  {
    slug: "alteration-permit",
    label: "Alteration permit",
    strength: 3,
    keywords: ["alteration", "alt-1", "alt 1", "alt2", "interior alteration"],
    projectType: "interior",
    services: ["Existing Conditions", "LiDAR Scanning", "Scan-to-CAD"],
    deliverables: ["existing-conditions", "cad-floor-plans"],
    landing: "existing-conditions",
  },
  {
    slug: "tenant-improvement",
    label: "Tenant improvement",
    strength: 3,
    keywords: ["tenant improvement", "tenant build", "ti build", "fit-out", "fit out", "buildout", "build-out"],
    projectType: "interior",
    services: ["Existing Conditions", "Scan-to-CAD", "Floor Plans"],
    deliverables: ["existing-conditions", "cad-floor-plans"],
    landing: "existing-conditions",
  },
  {
    slug: "adaptive-reuse",
    label: "Adaptive reuse / redevelopment",
    strength: 3,
    keywords: ["adaptive reuse", "change of use", "redevelopment", "conversion"],
    services: ["Existing Conditions", "LiDAR Scanning", "Scan-to-BIM"],
    deliverables: ["existing-conditions", "3d-model"],
    landing: "scan-to-bim",
  },
  {
    slug: "hotel-renovation",
    label: "Hotel renovation",
    strength: 3,
    keywords: ["hotel renovation", "hotel remodel", "guestroom", "hospitality renovation", "resort renovation"],
    projectType: "commercial",
    services: ["LiDAR Scanning", "Scan-to-BIM", "Matterport"],
    deliverables: ["existing-conditions", "3d-model", "virtual-tour"],
    landing: "scan-to-bim",
  },
  {
    slug: "retail-rollout",
    label: "Retail rollout / program",
    strength: 2,
    keywords: ["retail rollout", "store rollout", "prototype rollout", "store remodel", "multi-site program"],
    projectType: "interior",
    services: ["Existing Conditions", "Floor Plans", "Scan-to-CAD"],
    deliverables: ["existing-conditions", "cad-floor-plans"],
    landing: "existing-conditions",
  },
  {
    slug: "architect-selected",
    label: "Architect engaged on an existing building",
    strength: 3,
    keywords: ["architect selected", "architect engaged", "design team selected", "design contract awarded"],
    services: ["Existing Conditions", "Scan-to-BIM", "Scan-to-CAD"],
    deliverables: ["existing-conditions", "3d-model", "cad-floor-plans"],
    landing: "architects",
  },
  {
    slug: "facade-work",
    label: "Facade work",
    strength: 3,
    keywords: ["facade", "façade", "curtain wall", "cladding", "envelope", "local law 11", "fisp"],
    projectType: "facade",
    services: ["Terrestrial LiDAR", "Existing Conditions", "Scan-to-BIM"],
    deliverables: ["existing-conditions", "3d-model"],
    equipmentHint: "Leica RTC360",
    landing: "lidar",
  },
  {
    slug: "roof-replacement",
    label: "Roof replacement / roof project",
    strength: 3,
    keywords: ["roof", "reroof", "re-roof", "roofing", "roof replacement"],
    projectType: "roof",
    services: ["Drone Capture", "Photogrammetry"],
    deliverables: ["drone-mapping"],
    equipmentHint: "Drone photogrammetry platform",
    landing: "drone",
  },
  {
    slug: "property-transaction",
    label: "Property acquisition / transaction",
    strength: 2,
    keywords: ["acquisition", "acquired", "property sale", "sold", "transaction", "purchase"],
    services: ["Existing Conditions", "Matterport", "Scan-to-BIM"],
    deliverables: ["existing-conditions", "virtual-tour"],
    landing: "property",
  },
  {
    slug: "multifamily-acquisition",
    label: "Multifamily acquisition",
    strength: 2,
    keywords: ["multifamily", "apartment acquisition", "portfolio acquisition"],
    services: ["Existing Conditions", "Matterport", "Floor Plans"],
    deliverables: ["existing-conditions", "virtual-tour", "cad-floor-plans"],
    landing: "property",
  },
  {
    slug: "scan-to-bim-request",
    label: "Scan-to-BIM request",
    strength: 3,
    keywords: ["scan to bim", "scan-to-bim", "bim request", "bim production", "revit model of existing"],
    services: ["Scan-to-BIM", "BIM Production"],
    deliverables: ["existing-conditions", "3d-model"],
    landing: "scan-to-bim",
  },
  {
    slug: "lidar-request",
    label: "LiDAR / laser scanning request",
    strength: 3,
    keywords: ["lidar", "laser scan", "laser scanning", "point cloud", "3d scanning"],
    services: ["LiDAR Scanning", "Point Cloud Registration"],
    deliverables: ["existing-conditions", "point-cloud"],
    landing: "lidar",
  },
  {
    slug: "matterport-request",
    label: "Matterport / virtual tour request",
    strength: 3,
    keywords: ["matterport", "virtual tour", "3d tour", "digital twin"],
    services: ["Matterport", "Virtual Tours"],
    deliverables: ["virtual-tour"],
    equipmentHint: "Matterport Pro3",
    landing: "matterport",
  },
  {
    slug: "drone-request",
    label: "Drone / aerial mapping request",
    strength: 3,
    keywords: ["drone", "uav", "aerial mapping", "orthomosaic", "aerial survey"],
    projectType: "site",
    services: ["Drone Capture", "Photogrammetry"],
    deliverables: ["drone-mapping"],
    equipmentHint: "Drone photogrammetry platform",
    landing: "drone",
  },
  {
    slug: "as-built-documentation",
    label: "As-built / existing-condition documentation",
    strength: 3,
    keywords: ["as-built", "as built", "existing conditions", "existing condition survey", "building documentation", "measured survey"],
    services: ["Existing Conditions", "LiDAR Scanning", "Scan-to-CAD"],
    deliverables: ["existing-conditions", "cad-floor-plans"],
    landing: "existing-conditions",
  },
  {
    slug: "progress-documentation",
    label: "Progress documentation",
    strength: 2,
    keywords: ["progress documentation", "progress scan", "construction progress", "monthly documentation"],
    services: ["Matterport", "Progress Documentation"],
    deliverables: ["progress-documentation"],
    equipmentHint: "Matterport Pro3",
    landing: "contractors",
  },
  {
    slug: "restoration-event",
    label: "Insurance / restoration event",
    strength: 2,
    keywords: ["restoration", "fire damage", "water damage", "insurance claim", "storm damage"],
    services: ["Matterport", "Record Documentation"],
    deliverables: ["insurance-record", "virtual-tour"],
    equipmentHint: "Matterport Pro3",
    landing: "matterport",
  },
  {
    slug: "historic-renovation",
    label: "Historic renovation",
    strength: 3,
    keywords: ["historic", "landmark", "preservation", "restoration of historic"],
    services: ["Existing Conditions", "Terrestrial LiDAR", "Scan-to-BIM"],
    deliverables: ["existing-conditions", "3d-model"],
    equipmentHint: "Leica RTC360",
    landing: "scan-to-bim",
  },
  {
    slug: "facility-upgrade",
    label: "Facility modernization / capital upgrade",
    strength: 2,
    keywords: ["facility upgrade", "capital improvement", "modernization program", "mep upgrade", "infrastructure upgrade"],
    services: ["Existing Conditions", "LiDAR Scanning", "Scan-to-BIM"],
    deliverables: ["existing-conditions", "3d-model"],
    landing: "existing-conditions",
  },
  {
    slug: "data-center-project",
    label: "Data-center renovation / expansion",
    strength: 3,
    keywords: ["data center", "data centre", "colocation", "server hall"],
    projectType: "commercial",
    services: ["LiDAR Scanning", "Scan-to-BIM", "Existing Conditions"],
    deliverables: ["existing-conditions", "3d-model"],
    landing: "scan-to-bim",
  },
  {
    slug: "bidding-activity",
    label: "Construction bidding activity",
    strength: 2,
    keywords: ["bid", "bidding", "rfp", "itb", "invitation to bid", "solicitation"],
    services: ["Existing Conditions", "LiDAR Scanning"],
    deliverables: ["existing-conditions"],
    landing: "contractors",
  },
  {
    slug: "bim-production-support",
    label: "Reality-capture firm needing BIM production",
    strength: 3,
    keywords: ["bim production", "modeling partner", "outsourced modeling", "overflow modeling", "scan data to model"],
    services: ["BIM Production", "Existing Point Cloud to BIM", "Existing Point Cloud to CAD"],
    deliverables: ["3d-model"],
    landing: "scan-to-bim",
  },
];

/** Contacts who actually buy or influence reality-capture work. */
export const CONTACT_ROLES = {
  preferred: [
    "architect",
    "project architect",
    "principal",
    "design manager",
    "bim manager",
    "vdc manager",
    "bim/vdc",
    "reality capture manager",
    "survey manager",
    "preconstruction",
    "director of construction",
    "construction manager",
    "project manager",
    "development manager",
    "capital projects",
    "owner representative",
    "owner's representative",
    "facilities manager",
    "property manager",
    "director of design",
    "director of development",
  ],
  acceptable: ["director", "manager", "estimator", "superintendent", "asset manager", "partner", "associate"],
  /** Senior but usually not the buyer of a capture scope. */
  weak: ["ceo", "chief executive", "cfo", "chief financial", "cmo", "sales", "marketing", "human resources", "recruiter", "investor relations"],
} as const;

/** Landing experience by organization type, when no trigger-specific page fits better. */
export const LANDING_BY_ORGANIZATION: Partial<Record<OrganizationType, LandingSlug>> = {
  "architecture-firm": "architects",
  "general-contractor": "contractors",
  developer: "property",
  "property-owner": "property",
  "property-manager": "property",
  "facility-operator": "property",
  "hotel-group": "property",
  "retail-brand": "existing-conditions",
  surveyor: "scan-to-bim",
  "reality-capture-company": "scan-to-bim",
  "data-center": "scan-to-bim",
  industrial: "scan-to-bim",
  multifamily: "property",
  school: "existing-conditions",
  hospital: "existing-conditions",
  government: "existing-conditions",
};

/** Organizations with recurring demand — valid ACCOUNT opportunities with no active project. */
export const RECURRING_DEMAND_ORGS: OrganizationType[] = [
  "architecture-firm",
  "general-contractor",
  "developer",
  "property-manager",
  "facility-operator",
  "hotel-group",
  "retail-brand",
  "reality-capture-company",
  "surveyor",
];

/** Transparent priority scoring. Editable; every band carries its own reason text. */
export const OPPORTUNITY_SCORING = {
  thresholds: { high: 60, medium: 35 },
  triggerStrength: {
    3: { points: 25, reason: "Trigger strongly implies a capture need" },
    2: { points: 15, reason: "Trigger suggests a likely capture need" },
    1: { points: 6, reason: "Weak or ambient signal" },
  },
  recency: [
    { withinDays: 30, points: 15, reason: "Trigger detected within 30 days" },
    { withinDays: 90, points: 8, reason: "Trigger detected within 90 days" },
    { withinDays: 365, points: 2, reason: "Trigger older than 90 days" },
    { withinDays: Infinity, points: -5, reason: "Trigger over a year old" },
  ],
  noTriggerDate: { points: 0, reason: "No trigger date supplied" },
  size: [
    { atLeastSf: 100000, points: 18, reason: "Very large project size" },
    { atLeastSf: 40000, points: 14, reason: "Large project size" },
    { atLeastSf: 10000, points: 9, reason: "Substantial project size" },
    { atLeastSf: 2500, points: 4, reason: "Modest project size" },
    { atLeastSf: 0, points: 0, reason: "Small project size" },
  ],
  sizeUnknown: { points: -3, reason: "Project size unknown" },
  segment: {
    commercial: { points: 8, reason: "Commercial / institutional segment" },
    smallResidential: { points: -6, reason: "Small residential segment" },
  },
  value: [
    { atLeast: 40000, points: 15, reason: "Estimated value above $40k" },
    { atLeast: 15000, points: 10, reason: "Estimated value above $15k" },
    { atLeast: 5000, points: 5, reason: "Estimated value above $5k" },
    { atLeast: 0, points: 0, reason: "Modest estimated value" },
  ],
  contact: {
    preferredRole: { points: 14, reason: "Decision-relevant contact role identified" },
    acceptableRole: { points: 7, reason: "Plausible contact role identified" },
    weakRole: { points: -4, reason: "Contact role unlikely to own capture scope" },
    noContact: { points: -8, reason: "No contact identified yet" },
    emailPresent: { points: 6, reason: "Contact email available" },
  },
  coverage: {
    covered: { points: 10, reason: "Established C4 capture coverage" },
    reviewRequired: { points: -6, reason: "Outside established coverage — location review required" },
  },
  serviceMatch: {
    strong: { points: 10, reason: "Strong C4 service match" },
    weak: { points: 0, reason: "Service match unclear" },
  },
  existingClient: { points: 18, reason: "Existing C4 client — relationship outreach" },
  recurringDemand: { points: 8, reason: "Organization likely to generate repeat work" },
  alreadyUnderway: { points: -10, reason: "Project appears already underway — capture window may have passed" },
  accountOpportunity: { points: -6, reason: "Account-level interest, no confirmed project" },
  /**
   * Public-permit relevance, from the permit's own scope of work. A permit that
   * reads like minor trade work is pushed down even when the market and service
   * match; a large or clearly documented renovation is pushed up.
   */
  permitRelevance: {
    HIGH: { points: 12, reason: "Permit scope strongly indicates a reality-capture need" },
    MEDIUM: { points: 4, reason: "Permit scope plausibly indicates a capture need" },
    LOW: { points: -22, reason: "Permit scope reads as minor work — capped below high priority" },
  },
  permitValuation: [
    { atLeast: 5_000_000, points: 14, reason: "Permit construction value above $5M" },
    { atLeast: 1_000_000, points: 9, reason: "Permit construction value above $1M" },
    { atLeast: 250_000, points: 5, reason: "Permit construction value above $250K" },
    { atLeast: 0, points: 0, reason: "Permit construction value modest or not published" },
  ],
} as const;
