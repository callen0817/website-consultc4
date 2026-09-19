import { ESTABLISHED_MARKETS, HOME_MARKET, INTERNAL, PRICING } from "@/config/businessRules";
import { acres, squareFeet, type ProjectInput, type Recommendation } from "@/lib/captureRecommendation";

/**
 * C4 pricing engine.
 *
 * AUTHORITATIVE RULE: the geographic capture minimum / mobilization charge is
 * ALWAYS additive to new-capture production pricing. $0.25/SF, $1.25/SF,
 * $206.25/hr and the $1,650/day landscape rate do NOT include it.
 * It is not charged when C4 performs no new capture (BIM from existing data).
 *
 * Exactly one PRIMARY pricing mode is selected per project. Modes never stack.
 * Extra deliverables without an approved supplemental rate are flagged for
 * review instead of inventing additive pricing.
 */
export type PricingMode =
  | "LIDAR_CAPTURE_SF"
  | "MATTERPORT_CAPTURE_SF"
  | "SCAN_TO_BIM_SF"
  | "EXISTING_SCAN_TO_BIM_SF"
  | "HOURLY_CAPTURE"
  | "LANDSCAPE_DAY_RATE"
  | "DRONE_BASE"
  | "CUSTOM_REVIEW";

export const MODE_LABELS: Record<PricingMode, string> = {
  LIDAR_CAPTURE_SF: "LiDAR capture / SF",
  MATTERPORT_CAPTURE_SF: "Matterport capture / SF",
  SCAN_TO_BIM_SF: "Scan + BIM / SF",
  EXISTING_SCAN_TO_BIM_SF: "BIM from existing capture data / SF",
  HOURLY_CAPTURE: "Hourly capture",
  LANDSCAPE_DAY_RATE: "Landscape / mobile day rate",
  DRONE_BASE: "Drone capture",
  CUSTOM_REVIEW: "Custom review required",
};

export interface EstimateLine {
  label: string;
  basis: string;
  amount: number;
}

export interface EstimateResult {
  /** Customer-facing */
  low: number | null;
  high: number | null;
  lines: EstimateLine[];
  minimumApplied: boolean;
  locationReviewRequired: boolean;
  insufficientData: boolean;
  /** Auditable pricing basis (admin surfaces this; customers only see the range). */
  mode: PricingMode;
  modeLabel: string;
  geoMinimum: number;
  geoMinimumReason: string;
  production: number;
  productionBasis: string;
  processing: number;
  processingBasis: string;
  calculated: number;
  formula: string;
  reviewFlags: string[];
  techPresent: boolean;
  market: string | null;
  /** INTERNAL ONLY */
  internal: {
    travelCost: number | null;
    bimHours: number;
    bimCost: number;
    processingHours: number;
    processingCost: number;
    totalCost: number;
    grossMargin: number | null;
    marginPercent: number | null;
  };
}

const matchMarket = (input: ProjectInput) => {
  const hay = `${input.city} ${input.state} ${input.address}`.toLowerCase();
  return ESTABLISHED_MARKETS.find((m) => hay.includes(m.toLowerCase())) ?? null;
};

/** Clean currency rounding for the displayed range. */
const clean = (n: number) => Math.round(n / 5) * 5;
const usd = (n: number) => `$${n.toLocaleString()}`;

export function buildEstimate(input: ProjectInput, reco: Recommendation): EstimateResult {
  const sf = squareFeet(input);
  const ac = acres(input);
  const d = input.deliverables;

  const wantsBim = d.includes("3d-model");
  const wantsCad = d.includes("cad-floor-plans");
  const wantsModeling = wantsBim || wantsCad;
  const isAerial = reco.equipmentSlug === "drone";
  const fromExisting = reco.equipmentSlug === "existing_data";
  const isMatterport = reco.equipmentSlug === "matterport_pro3";
  const acreProject =
    ac != null && ac >= 1 && (input.projectType === "site" || input.projectType === "infrastructure");

  const market = matchMarket(input);
  const techPresent = market !== null;
  const reviewFlags: string[] = [];

  // Aerial pricing requires scope evidence — never inferred from acreage alone.
  const aerialScope = d.includes("drone-mapping") || input.projectType === "roof";
  const walkedLandscape = acreProject && !aerialScope;

  // ---- 1. primary pricing mode ----
  let mode: PricingMode;
  if (fromExisting) mode = "EXISTING_SCAN_TO_BIM_SF";
  else if (aerialScope && isAerial) mode = "DRONE_BASE";
  else if (walkedLandscape) mode = "LANDSCAPE_DAY_RATE";
  else if (isAerial) mode = "DRONE_BASE";
  else if (wantsModeling && sf != null && sf > 0) mode = "SCAN_TO_BIM_SF";
  else if (isMatterport && sf != null && sf > 0) mode = "MATTERPORT_CAPTURE_SF";
  else if (sf != null && sf > 0) mode = "LIDAR_CAPTURE_SF";
  else mode = "CUSTOM_REVIEW";

  // ---- 2. geographic capture minimum (additive, never for existing-data work) ----
  let geoMinimum = 0;
  let geoMinimumReason = "No new site capture — no mobilization charge applies.";
  if (mode !== "EXISTING_SCAN_TO_BIM_SF" && mode !== "CUSTOM_REVIEW") {
    if (mode === "DRONE_BASE") {
      geoMinimum = techPresent ? PRICING.geoMinimum.droneTechPresent : PRICING.geoMinimum.droneNoTech;
      geoMinimumReason = techPresent
        ? `Drone tier, ${market} is established C4 coverage.`
        : "Drone tier, no established C4 capture coverage at this location.";
    } else {
      geoMinimum = techPresent ? PRICING.geoMinimum.captureTechPresent : PRICING.geoMinimum.captureNoTech;
      geoMinimumReason = techPresent
        ? `Scan technician available in ${market}.`
        : "No C4 scan technician established at this location.";
    }
  }

  // ---- 3. production + processing ----
  let production = 0;
  let productionBasis = "—";
  let processing = 0;
  let processingBasis = "Included";
  let productionFormula = "";

  const dayRate = () => {
    const days = Math.max(1, Math.ceil((ac ?? 0) / PRICING.acresPerCaptureDay));
    production = days * PRICING.mobileDayRate;
    productionBasis = `${days} capture day${days > 1 ? "s" : ""} × ${usd(PRICING.mobileDayRate)}`;
    processing = production * PRICING.mobileProcessingAllowance;
    processingBasis = "One third of the capture day-rate total";
    productionFormula = `CEILING(${(ac ?? 0).toLocaleString()} acres ÷ ${PRICING.acresPerCaptureDay}) = ${days} day${days > 1 ? "s" : ""} × ${usd(PRICING.mobileDayRate)}`;
  };

  const perSf = (rate: number, label: string) => {
    production = (sf ?? 0) * rate;
    productionBasis = `${(sf ?? 0).toLocaleString()} sq ft × $${rate.toFixed(2)}/sq ft`;
    productionFormula = `${label}: ${productionBasis}`;
  };

  switch (mode) {
    case "EXISTING_SCAN_TO_BIM_SF":
      if (sf != null && sf > 0) perSf(PRICING.bimFromScanPerSf, "BIM from existing data");
      break;
    case "DRONE_BASE":
      if (ac != null && input.sizeUnit === "acres" && ac >= 1) {
        dayRate();
      } else if (sf != null && sf > 0) {
        perSf(PRICING.lidarPerSf, "Aerial capture");
      } else {
        reviewFlags.push("ADDITIONAL SCOPE REVIEW — aerial production scope not quantified.");
      }
      reviewFlags.push("ADDITIONAL SCOPE REVIEW — aerial deliverables and processing confirmed on review.");
      break;
    case "LANDSCAPE_DAY_RATE":
      dayRate();
      break;
    case "SCAN_TO_BIM_SF":
      perSf(PRICING.scanPlusBimPerSf, "Scan + BIM");
      break;
    case "MATTERPORT_CAPTURE_SF":
      perSf(PRICING.matterportPerSf, "Matterport capture");
      break;
    case "LIDAR_CAPTURE_SF":
      perSf(PRICING.lidarPerSf, "LiDAR capture");
      break;
    case "CUSTOM_REVIEW":
      reviewFlags.push("CUSTOM REVIEW — project size not provided, production pricing cannot be calculated.");
      break;
  }

  // ---- 4. CAD alongside BIM — approved flat supplemental ----
  const cadSupplemental =
    wantsCad && wantsBim && (mode === "SCAN_TO_BIM_SF" || mode === "EXISTING_SCAN_TO_BIM_SF")
      ? PRICING.cadWithBimSupplemental
      : 0;

  // ---- 5. deliverables with no approved supplemental rate ----
  // Aerial review is raised only when the project selections actually indicate
  // aerial capture (drone mapping requested, or a roof project). Acreage alone on
  // a walked / mobile landscape job never implies drone scope.
  if (wantsModeling && mode === "DRONE_BASE") {
    reviewFlags.push("ADDITIONAL SCOPE REVIEW — modeling scope on an aerial project priced separately.");
  }
  if (wantsModeling && mode === "LANDSCAPE_DAY_RATE") {
    reviewFlags.push("ADDITIONAL SCOPE REVIEW — modeling scope on a landscape capture project priced separately.");
  }
  if (mode === "LANDSCAPE_DAY_RATE" && aerialScope) {
    reviewFlags.push("ADDITIONAL SCOPE REVIEW — aerial capture indicated alongside walked capture; aerial mobilization priced on review.");
  }
  if (!techPresent) {
    reviewFlags.push("CUSTOM LOCATION REVIEW REQUIRED — outside established C4 coverage.");
  }

  const rawTotal = geoMinimum + production + processing + cadSupplemental;
  const insufficientData = rawTotal === 0;
  const minimumApplied = !insufficientData && rawTotal < PRICING.minInvoice;
  const calculated = insufficientData ? 0 : Math.max(rawTotal, PRICING.minInvoice);

  const lines: EstimateLine[] = [];
  if (geoMinimum > 0) lines.push({ label: "Capture mobilization", basis: geoMinimumReason, amount: geoMinimum });
  if (production > 0) lines.push({ label: MODE_LABELS[mode], basis: productionBasis, amount: production });
  if (processing > 0) lines.push({ label: "Processing allowance", basis: processingBasis, amount: processing });
  if (cadSupplemental > 0)
    lines.push({ label: "CAD deliverable alongside BIM", basis: "Flat supplemental rate", amount: cadSupplemental });

  const formula = insufficientData
    ? "Insufficient input for calculation"
    : [
        geoMinimum > 0 ? `${usd(geoMinimum)} geographic minimum` : null,
        productionFormula || null,
        processing > 0 ? `${usd(Math.round(processing))} processing` : null,
        cadSupplemental > 0 ? `${usd(cadSupplemental)} CAD alongside BIM` : null,
        minimumApplied ? `resolved to the ${usd(PRICING.minInvoice)} project minimum` : null,
      ]
        .filter(Boolean)
        .join(" + ");

  // ---- internal only ----
  const travelCost = techPresent ? (market === HOME_MARKET ? 0 : INTERNAL.travelEstablishedMarket) : null;
  const modelingSf = mode === "SCAN_TO_BIM_SF" || mode === "EXISTING_SCAN_TO_BIM_SF" ? (sf ?? 0) : 0;
  const bimHours = modelingSf / INTERNAL.bimSfPerHour;
  const bimCost = bimHours * INTERNAL.outsourcedBimHourly;
  const captureDays =
    mode === "LANDSCAPE_DAY_RATE" || (mode === "DRONE_BASE" && production > 0 && input.sizeUnit === "acres")
      ? Math.max(1, Math.ceil((ac ?? 0) / PRICING.acresPerCaptureDay))
      : 0;
  const processingHours = captureDays
    ? captureDays * INTERNAL.processingHoursPer10kSf
    : sf
      ? (sf / 10000) * INTERNAL.processingHoursPer10kSf
      : 0;
  const processingCost = processingHours * INTERNAL.outsourcedBimHourly;
  const totalCost = (travelCost ?? 0) + bimCost + processingCost;

  const low = insufficientData ? null : clean(calculated * PRICING.rangeLow);
  const high = insufficientData ? null : clean(calculated * PRICING.rangeHigh);
  const mid = low != null && high != null ? (low + high) / 2 : null;

  return {
    low,
    high,
    lines,
    minimumApplied,
    locationReviewRequired: !techPresent,
    insufficientData,
    mode,
    modeLabel: MODE_LABELS[mode],
    geoMinimum,
    geoMinimumReason,
    production,
    productionBasis,
    processing,
    processingBasis,
    calculated,
    formula,
    reviewFlags,
    techPresent,
    market,
    internal: {
      travelCost,
      bimHours,
      bimCost,
      processingHours,
      processingCost,
      totalCost,
      grossMargin: mid == null ? null : mid - totalCost,
      marginPercent: mid == null || mid === 0 ? null : ((mid - totalCost) / mid) * 100,
    },
  };
}

export const money = (n: number | null | undefined) =>
  n == null ? "—" : `$${Math.round(n).toLocaleString()}`;
