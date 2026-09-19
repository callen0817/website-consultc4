/**
 * C4 business rules — single configurable source of truth.
 * These mirror the `pricing_rules` / `settings` tables in the backend so the
 * numbers can later be edited from the admin system without touching UI code.
 */

export const PRICING = {
  minInvoice: 750,
  lidarBase: 500,
  lidarPerSf: 0.25,
  matterportBase: 500,
  matterportPerSf: 0.25,
  scanPlusBimPerSf: 1.25,
  bimFromScanPerSf: 1.0,
  nonstandardBimHourly: 50,
  captureHourly: 206.25,
  droneBase: 2000,
  mobileDayRate: 1650,
  acresPerCaptureDay: 25,
  mobileProcessingAllowance: 1 / 3,
  /** Range applied to the preliminary customer-facing estimate. */
  rangeLow: 0.9,
  rangeHigh: 1.2,
} as const;

/** INTERNAL ONLY — never rendered in any public view. */
export const INTERNAL = {
  outsourcedBimHourly: 20,
  travelEstablishedMarket: 1000,
  processingHoursPer10kSf: 4,
  /** Internal production-planning throughput; customer pricing normally follows the per-SF rule. */
  bimSfPerHour: 500,
} as const;

export const COMMERCIAL = {
  legalCompanyName: "Creative Coordinated Construction Consulting LLC",
  retainerPercent: 15,
  creditCardFeePercent: 4.5,
  defaultLod: "LOD 300+",
} as const;

export const ESTABLISHED_MARKETS = [
  "Miami",
  "New York City",
  "Atlanta",
  "Houston",
  "Los Angeles",
] as const;

export const HOME_MARKET = "Miami";

export const BIM_RULES = {
  included: [
    "Building structure",
    "Fixed architectural and building elements",
    "Pools and water bodies where in scope",
    "Surrounding landscape when included in scope",
  ],
  excludedUnlessRequested: ["Trees", "Movable / non-fixed furniture", "Liquids"],
};

export const SQ_FT_PER_ACRE = 43560;
