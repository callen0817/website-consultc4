/**
 * C4 INTERNAL ECONOMICS — SERVER SIDE ONLY.
 *
 * These constants and calculations must never be bundled into public browser
 * code. The public configurator computes only the customer-facing estimate; the
 * internal cost / margin picture is derived here, inside an edge function, from
 * the customer-facing pricing facts.
 *
 * Customer-facing pricing rules are NOT changed by this file.
 */

export const INTERNAL = {
  outsourcedBimHourly: 20,
  travelEstablishedMarket: 1000,
  processingHoursPer10kSf: 4,
  bimSfPerHour: 500,
} as const;

export const HOME_MARKET = "Miami";

/** Customer-facing constant, duplicated here only so costs can be derived. */
const ACRES_PER_CAPTURE_DAY = 25;

export interface InternalEconomicsInput {
  /** Pricing mode selected by the approved customer-facing engine. */
  mode: string;
  /** Established market name matched by the public engine, or null. */
  market: string | null;
  techPresent: boolean;
  sf: number | null;
  acres: number | null;
  sizeUnit: string | null;
  production: number;
  low: number | null;
  high: number | null;
}

export interface InternalEconomics {
  travelCost: number | null;
  bimHours: number;
  bimCost: number;
  processingHours: number;
  processingCost: number;
  totalCost: number;
  grossMargin: number | null;
  marginPercent: number | null;
}

export function computeInternalEconomics(i: InternalEconomicsInput): InternalEconomics {
  const sf = i.sf ?? null;
  const ac = i.acres ?? null;

  const travelCost = i.techPresent
    ? i.market === HOME_MARKET
      ? 0
      : INTERNAL.travelEstablishedMarket
    : null;

  const modelingSf =
    i.mode === "SCAN_TO_BIM_SF" || i.mode === "EXISTING_SCAN_TO_BIM_SF" ? (sf ?? 0) : 0;
  const bimHours = modelingSf / INTERNAL.bimSfPerHour;
  const bimCost = bimHours * INTERNAL.outsourcedBimHourly;

  const captureDays =
    i.mode === "LANDSCAPE_DAY_RATE" ||
    (i.mode === "DRONE_BASE" && i.production > 0 && i.sizeUnit === "acres")
      ? Math.max(1, Math.ceil((ac ?? 0) / ACRES_PER_CAPTURE_DAY))
      : 0;
  const processingHours = captureDays
    ? captureDays * INTERNAL.processingHoursPer10kSf
    : sf
      ? (sf / 10000) * INTERNAL.processingHoursPer10kSf
      : 0;
  const processingCost = processingHours * INTERNAL.outsourcedBimHourly;
  const totalCost = (travelCost ?? 0) + bimCost + processingCost;

  const mid = i.low != null && i.high != null ? (i.low + i.high) / 2 : null;

  return {
    travelCost,
    bimHours,
    bimCost,
    processingHours,
    processingCost,
    totalCost,
    grossMargin: mid == null ? null : mid - totalCost,
    marginPercent: mid == null || mid === 0 ? null : ((mid - totalCost) / mid) * 100,
  };
}
