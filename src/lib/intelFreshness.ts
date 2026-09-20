/**
 * Evidence freshness for signals. Deliberately simple: age in days plus a
 * bucket the future scoring engine can weight. No opaque formula here.
 */
export const FRESHNESS_BUCKETS = ["0-7", "8-30", "31-90", "91-180", "180+", "UNKNOWN"] as const;
export type FreshnessBucket = (typeof FRESHNESS_BUCKETS)[number];

export function signalAgeDays(date?: string | null): number | null {
  if (!date) return null;
  const then = new Date(date);
  if (Number.isNaN(then.getTime())) return null;
  return Math.floor((Date.now() - then.getTime()) / 86_400_000);
}

export function freshnessBucket(date?: string | null): FreshnessBucket {
  const age = signalAgeDays(date);
  if (age == null) return "UNKNOWN";
  if (age <= 7) return "0-7";
  if (age <= 30) return "8-30";
  if (age <= 90) return "31-90";
  if (age <= 180) return "91-180";
  return "180+";
}

export const INTENT_LEVELS = ["DIRECT", "STRONG SIGNAL", "COMPOUND SIGNAL", "EVENT SIGNAL", "PROSPECTING"] as const;
export type IntentStrength = (typeof INTENT_LEVELS)[number];

export const SERVICE_DELIVERY_TYPES = ["REMOTE_PRODUCTION", "PHYSICAL_CAPTURE", "HYBRID"] as const;
export type ServiceDeliveryType = (typeof SERVICE_DELIVERY_TYPES)[number];

/** Remote production is worldwide — capture coverage never restricts it. */
export const isGeographyRestricted = (t?: string | null) => t !== "REMOTE_PRODUCTION";
