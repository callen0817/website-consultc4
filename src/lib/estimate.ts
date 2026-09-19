import { ESTABLISHED_MARKETS, HOME_MARKET, INTERNAL, PRICING } from "@/config/businessRules";
import { acres, squareFeet, type ProjectInput, type Recommendation } from "@/lib/captureRecommendation";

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
  /** INTERNAL ONLY */
  internal: {
    travelCost: number;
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

export function buildEstimate(input: ProjectInput, reco: Recommendation): EstimateResult {
  const sf = squareFeet(input);
  const ac = acres(input);
  const d = input.deliverables;
  const lines: EstimateLine[] = [];

  const wantsBim = d.includes("3d-model");
  const wantsCad = d.includes("cad-floor-plans");
  const wantsModeling = wantsBim || wantsCad;
  const usableExisting = input.hasExistingData === "yes";
  const isMatterport = reco.equipmentSlug === "matterport_pro3";
  const isAerial = reco.equipmentSlug === "drone";
  const dayRateBasis = ac != null && ac >= 1 && (input.projectType === "site" || input.projectType === "infrastructure");

  if (sf != null && sf > 0) {
    if (wantsModeling && !usableExisting) {
      lines.push({
        label: "Scan + BIM/CAD production",
        basis: `${sf.toLocaleString()} sq ft × $${PRICING.scanPlusBimPerSf.toFixed(2)}/sq ft`,
        amount: sf * PRICING.scanPlusBimPerSf,
      });
      lines.push({ label: "Base project fee", basis: "Mobilization and setup", amount: PRICING.lidarBase });
    } else if (wantsModeling && usableExisting) {
      lines.push({
        label: "BIM/CAD from your existing scan data",
        basis: `${sf.toLocaleString()} sq ft × $${PRICING.bimFromScanPerSf.toFixed(2)}/sq ft`,
        amount: sf * PRICING.bimFromScanPerSf,
      });
    } else if (isMatterport) {
      lines.push({ label: "Base project fee", basis: "Mobilization and setup", amount: PRICING.matterportBase });
      lines.push({
        label: "Matterport capture",
        basis: `${sf.toLocaleString()} sq ft × $${PRICING.matterportPerSf.toFixed(2)}/sq ft`,
        amount: sf * PRICING.matterportPerSf,
      });
    } else if (!isAerial || !dayRateBasis) {
      lines.push({ label: "Base project fee", basis: "Mobilization and setup", amount: PRICING.lidarBase });
      lines.push({
        label: "LiDAR capture",
        basis: `${sf.toLocaleString()} sq ft × $${PRICING.lidarPerSf.toFixed(2)}/sq ft`,
        amount: sf * PRICING.lidarPerSf,
      });
    }
  }

  if (dayRateBasis && ac != null) {
    const days = Math.max(1, Math.ceil(ac / PRICING.acresPerCaptureDay));
    const capture = days * PRICING.mobileDayRate;
    lines.push({
      label: "Site / landscape capture",
      basis: `${days} capture day${days > 1 ? "s" : ""} × $${PRICING.mobileDayRate.toLocaleString()}`,
      amount: capture,
    });
    lines.push({
      label: "Processing allowance",
      basis: "One third of capture days",
      amount: capture * PRICING.mobileProcessingAllowance,
    });
  }

  if (isAerial) {
    lines.push({ label: "Aerial capture program", basis: "Drone base fee", amount: PRICING.droneBase });
  }

  const subtotal = lines.reduce((s, l) => s + l.amount, 0);
  const insufficientData = subtotal === 0;
  const minimumApplied = !insufficientData && subtotal < PRICING.minInvoice;
  const base = Math.max(subtotal, insufficientData ? 0 : PRICING.minInvoice);

  const market = matchMarket(input);
  const locationReviewRequired = market === null;

  // ---- internal only ----
  const travelCost = market && market !== HOME_MARKET ? INTERNAL.travelEstablishedMarket : 0;
  const bimHours = wantsModeling && sf ? sf / INTERNAL.bimSfPerHour : 0;
  const bimCost = bimHours * INTERNAL.outsourcedBimHourly;
  // Acre-based site work is planned on capture days, not building square footage —
  // deriving processing hours from converted acreage overstates internal effort.
  const captureDays = dayRateBasis && ac != null ? Math.max(1, Math.ceil(ac / PRICING.acresPerCaptureDay)) : 0;
  const processingHours = dayRateBasis
    ? captureDays * INTERNAL.processingHoursPer10kSf
    : sf
      ? (sf / 10000) * INTERNAL.processingHoursPer10kSf
      : 0;
  const processingCost = processingHours * INTERNAL.outsourcedBimHourly;
  const totalCost = travelCost + bimCost + processingCost;

  const low = insufficientData ? null : Math.round((base * PRICING.rangeLow) / 50) * 50;
  const high = insufficientData ? null : Math.round((base * PRICING.rangeHigh) / 50) * 50;
  const mid = low != null && high != null ? (low + high) / 2 : null;

  return {
    low,
    high,
    lines,
    minimumApplied,
    locationReviewRequired,
    insufficientData,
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
