/**
 * Phase 5E — C4 service territory rules.
 *
 * A territory is an admin-configurable centre + radius. The outcome is deliberately
 * named TERRITORY_RULE_MATCH: it records that a configured rule matched, NOT that the
 * location is operationally convenient. Circles can later be replaced with polygons,
 * ZIPs, counties or drive-time regions without changing anything downstream.
 */

export interface Territory {
  id: string;
  name: string;
  market: string | null;
  center_latitude: number;
  center_longitude: number;
  radius_miles: number;
  capture_tier: string;
  active: boolean;
}

export type TerritoryRuleResult = "TERRITORY_RULE_MATCH" | "OUTSIDE_TERRITORY_RULES" | "UNDETERMINED";

export interface TerritoryEvaluation {
  territory_id: string | null;
  territory_rule_result: TerritoryRuleResult;
  territory_capture_tier: "COVERED" | "TRAVEL_REQUIRED" | "UNDETERMINED";
  territory_distance_miles: number | null;
}

const EARTH_MILES = 3958.7613;

export function distanceMiles(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(bLat - aLat);
  const dLon = rad(bLon - aLon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_MILES * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Coordinates are required. A property with only an address or a parcel identifier
 * stays UNDETERMINED — the rule is never guessed from a city or jurisdiction name.
 */
export function evaluateTerritory(
  latitude: number | null | undefined,
  longitude: number | null | undefined,
  territories: Territory[],
): TerritoryEvaluation {
  if (latitude == null || longitude == null) {
    return {
      territory_id: null,
      territory_rule_result: "UNDETERMINED",
      territory_capture_tier: "UNDETERMINED",
      territory_distance_miles: null,
    };
  }
  let best: { t: Territory; d: number } | null = null;
  let nearest: number | null = null;
  for (const t of territories) {
    if (!t.active) continue;
    const d = distanceMiles(latitude, longitude, Number(t.center_latitude), Number(t.center_longitude));
    if (nearest == null || d < nearest) nearest = d;
    if (d <= Number(t.radius_miles) && (best == null || d < best.d)) best = { t, d };
  }
  if (best) {
    return {
      territory_id: best.t.id,
      territory_rule_result: "TERRITORY_RULE_MATCH",
      territory_capture_tier: best.t.capture_tier === "COVERED" ? "COVERED" : "TRAVEL_REQUIRED",
      territory_distance_miles: Math.round(best.d * 10) / 10,
    };
  }
  return {
    territory_id: null,
    territory_rule_result: "OUTSIDE_TERRITORY_RULES",
    territory_capture_tier: "TRAVEL_REQUIRED",
    territory_distance_miles: nearest == null ? null : Math.round(nearest * 10) / 10,
  };
}

/**
 * Representative point for an official polygon published by the source itself.
 * This is arithmetic on authoritative geometry, not geocoding: nothing is looked up,
 * and the derivation is recorded in geometry_source.
 */
export function polygonRepresentativePoint(geometry: unknown): { latitude: number; longitude: number } | null {
  const coords: number[][] = [];
  const walk = (node: unknown, depth = 0) => {
    if (depth > 6 || !Array.isArray(node)) return;
    if (node.length >= 2 && typeof node[0] === "number" && typeof node[1] === "number") {
      coords.push(node as number[]);
      return;
    }
    for (const child of node) walk(child, depth + 1);
  };
  const g = geometry as { coordinates?: unknown } | null;
  if (!g || typeof g !== "object") return null;
  walk(g.coordinates);
  if (coords.length === 0) return null;
  const lon = coords.reduce((s, c) => s + c[0], 0) / coords.length;
  const lat = coords.reduce((s, c) => s + c[1], 0) / coords.length;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { latitude: Math.round(lat * 1e6) / 1e6, longitude: Math.round(lon * 1e6) / 1e6 };
}
