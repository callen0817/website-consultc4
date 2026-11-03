import { SQ_FT_PER_ACRE } from "@/config/businessRules";

export type ProjectType =
  | "home"
  | "commercial"
  | "interior"
  | "facade"
  | "site"
  | "roof"
  | "infrastructure"
  | "other";

export type Deliverable =
  | "existing-conditions"
  | "3d-model"
  | "cad-floor-plans"
  | "virtual-tour"
  | "progress-documentation"
  | "insurance-record"
  | "point-cloud"
  | "drone-mapping"
  | "not-sure";

export interface ProjectInput {
  projectType: ProjectType | null;
  deliverables: Deliverable[];
  sizeValue: number | null;
  sizeUnit: "sf" | "acres" | null;
  sizeUnknown: boolean;
  address: string;
  city: string;
  state: string;
  country: string;
  timeline: string;
  targetDate: string;
  hasExistingData: "no" | "yes" | "not-sure" | null;
  existingFormats: string[];
}

export interface Recommendation {
  method: string;
  equipment: string;
  equipmentSlug: string;
  secondary?: string;
  reasons: string[];
  deliverables: string[];
  accuracyNote: string;
  aerialAddOn: boolean;
  needsReview: string[];
}

export const squareFeet = (i: ProjectInput): number | null => {
  if (i.sizeUnknown || i.sizeValue == null) return null;
  return i.sizeUnit === "acres" ? i.sizeValue * SQ_FT_PER_ACRE : i.sizeValue;
};

export const acres = (i: ProjectInput): number | null => {
  if (i.sizeUnknown || i.sizeValue == null) return null;
  return i.sizeUnit === "acres" ? i.sizeValue : i.sizeValue / SQ_FT_PER_ACRE;
};

const has = (d: Deliverable[], ...keys: Deliverable[]) => keys.some((k) => d.includes(k));

/**
 * Capture recommendation rules. Editable in one place — the funnel UI does not
 * contain any equipment logic of its own.
 */
export function recommendCapture(input: ProjectInput): Recommendation {
  const sf = squareFeet(input);
  const d = input.deliverables;
  const reasons: string[] = [];
  const needsReview: string[] = [];

  const wantsModel = has(d, "3d-model", "cad-floor-plans", "existing-conditions", "point-cloud");
  const wantsTour = has(d, "virtual-tour", "insurance-record", "progress-documentation");
  const exteriorHeavy = input.projectType === "roof" || input.projectType === "site" || input.projectType === "infrastructure";
  const facade = input.projectType === "facade";
  const aerialRequested = has(d, "drone-mapping");

  let method = "Terrestrial LiDAR";
  let equipment = "Leica RTC360";
  let equipmentSlug = "rtc360";
  let secondary: string | undefined;

  const pointCloudOnHand =
    input.hasExistingData === "yes" &&
    input.existingFormats.some((f) => ["e57", "rcs", "las", "point-cloud", "matterport"].includes(f.toLowerCase()));
  const modelFromExisting = pointCloudOnHand && wantsModel && !wantsTour && !exteriorHeavy && !aerialRequested;

  if (modelFromExisting) {
    method = "Modeling from your existing scan data";
    equipment = "No new capture required";
    equipmentSlug = "existing_data";
    reasons.push("You already have point-cloud data, so the work starts at modeling instead of a new scan.");
    needsReview.push("C4 reviews your point cloud for coverage and accuracy before confirming no new capture is needed.");
  } else if (exteriorHeavy || aerialRequested) {
    method = "Aerial capture and photogrammetry";
    equipment = "Drone photogrammetry platform";
    equipmentSlug = "drone";
    reasons.push(
      input.projectType === "roof"
        ? "Roofs are captured safely and completely from the air."
        : "Large exterior and site conditions are covered far more efficiently from the air.",
    );
    if (wantsModel) {
      secondary = "Terrestrial LiDAR (Leica RTC360) for measured detail at ground level";
      reasons.push("A ground pass is added where measured accuracy is required for modeling.");
    }
  } else if (wantsTour && !wantsModel) {
    if (sf != null && sf >= 25000) {
      method = "Mobile LiDAR";
      equipment = "NavVis VLX";
      equipmentSlug = "navvis_vlx";
      reasons.push("At this size, mobile LiDAR documents the whole space faster and more completely than a photo-based tour.");
    } else {
      method = "Matterport capture";
      equipment = "Matterport Pro3";
      equipmentSlug = "matterport_pro3";
      reasons.push("A navigable visual record is the fastest, most cost-effective fit for this request.");
    }
  } else if (sf != null && sf >= 25000) {
    method = "Mobile LiDAR";
    equipment = "NavVis VLX";
    equipmentSlug = "navvis_vlx";
    reasons.push("Above roughly 25,000 sq ft, mobile LiDAR captures accurate data in a fraction of the time.");
  } else if (facade) {
    reasons.push("Facade work benefits from longer-range static scanning.");
  } else {
    reasons.push("Static LiDAR gives the tightest measured accuracy at this project size.");
  }

  if (
    equipmentSlug === "matterport_pro3" &&
    sf != null &&
    sf > 10000 &&
    (wantsModel || wantsTour)
  ) {
    secondary = secondary ?? "NavVis VLX mobile LiDAR as an alternative for a space this size";
  }

  if (input.projectType === "infrastructure" || (exteriorHeavy && input.projectType !== "roof")) {
    needsReview.push("Site access and mobility may call for specialized mobile mapping (Hovermap).");
  }

  if (input.hasExistingData === "yes") {
    reasons.push("Your existing data will be reviewed first — usable coverage reduces new capture.");
  }
  if (input.hasExistingData === "not-sure" || input.sizeUnknown) {
    needsReview.push("Size or existing-data details need confirmation on the review call.");
  }

  const deliverables: string[] = [];
  if (has(d, "point-cloud", "existing-conditions", "3d-model", "cad-floor-plans")) deliverables.push("Registered point cloud");
  if (has(d, "3d-model")) deliverables.push("Revit existing-conditions model (LOD 300+)");
  if (has(d, "cad-floor-plans")) deliverables.push("2D CAD plans, sections and elevations (DWG + PDF)");
  if (has(d, "virtual-tour")) deliverables.push("Navigable virtual tour");
  if (has(d, "insurance-record")) deliverables.push("Record documentation set");
  if (has(d, "progress-documentation")) deliverables.push("Site progress photography");
  if (aerialRequested || exteriorHeavy) deliverables.push("Orthomosaic and aerial site model");
  if (deliverables.length === 0) deliverables.push("Scope to be confirmed on the review call");

  return {
    method,
    equipment,
    equipmentSlug,
    secondary,
    reasons,
    deliverables,
    accuracyNote:
      "Project dependent; generally approximately 1/16\"–1/4\" based on equipment, conditions, methodology, and scope.",
    aerialAddOn: aerialRequested || exteriorHeavy,
    needsReview,
  };
}
