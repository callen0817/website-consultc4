/**
 * Phase 5E acceptance — service territory rules and official-geometry points.
 * Offline: pure functions, no network, no database.
 */
import {
  distanceMiles,
  evaluateTerritory,
  polygonRepresentativePoint,
  type Territory,
} from "../supabase/functions/_shared/territory.ts";

let pass = 0;
let fail = 0;
const check = (label: string, ok: boolean, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  ok ? pass++ : fail++;
};

const dcMetro: Territory = {
  id: "dc", name: "DC Metro", market: "Washington DC",
  center_latitude: 38.9072, center_longitude: -77.0369,
  radius_miles: 60, capture_tier: "COVERED", active: true,
};
const miami: Territory = {
  id: "mia", name: "Miami", market: "Miami",
  center_latitude: 25.7617, center_longitude: -80.1918,
  radius_miles: 50, capture_tier: "COVERED", active: true,
};
const territories = [dcMetro, miami];

// Bethesda MD — inside the DC technician radius.
const bethesda = evaluateTerritory(38.9847, -77.0947, territories);
check("Bethesda matches the DC territory rule", bethesda.territory_rule_result === "TERRITORY_RULE_MATCH");
check("Bethesda is covered capture", bethesda.territory_capture_tier === "COVERED");
check("Bethesda distance is realistic", (bethesda.territory_distance_miles ?? 99) < 10, `${bethesda.territory_distance_miles} mi`);

// Fairfax VA — inside.
check("Fairfax matches the DC territory rule", evaluateTerritory(38.8462, -77.3064, territories).territory_rule_result === "TERRITORY_RULE_MATCH");

// Cumberland MD — same state, far outside the radius. Proves state is not the rule.
const cumberland = evaluateTerritory(39.6529, -78.7625, territories);
check("Far western Maryland is outside the territory rules", cumberland.territory_rule_result === "OUTSIDE_TERRITORY_RULES");
check("Outside records are travel-required, not covered", cumberland.territory_capture_tier === "TRAVEL_REQUIRED");
check("Outside records still report nearest distance", (cumberland.territory_distance_miles ?? 0) > 60, `${cumberland.territory_distance_miles} mi`);

// No coordinates — never inferred from jurisdiction.
const unknown = evaluateTerritory(null, null, territories);
check("Address-only records stay undetermined", unknown.territory_rule_result === "UNDETERMINED");
check("Undetermined records get no capture tier", unknown.territory_capture_tier === "UNDETERMINED");
check("Undetermined records get no distance", unknown.territory_distance_miles === null);

// Inactive territories are ignored.
const inactive = evaluateTerritory(38.9847, -77.0947, [{ ...dcMetro, active: false }]);
check("Inactive territories do not match", inactive.territory_rule_result === "OUTSIDE_TERRITORY_RULES");

// Nearest active territory wins when two overlap.
const overlap = evaluateTerritory(25.77, -80.19, [{ ...dcMetro, radius_miles: 5000 }, miami]);
check("Closest matching territory wins", overlap.territory_id === "mia");

// Distance sanity: DC to Miami is roughly 920 miles.
const far = distanceMiles(38.9072, -77.0369, 25.7617, -80.1918);
check("Distance maths is sane", far > 880 && far < 960, `${far.toFixed(0)} mi`);

// Representative point from an official polygon (arithmetic on source geometry, not geocoding).
const poly = {
  type: "Polygon",
  coordinates: [[[-77.2, 38.8], [-77.1, 38.8], [-77.1, 38.9], [-77.2, 38.9], [-77.2, 38.8]]],
};
const pt = polygonRepresentativePoint(poly);
check("Polygon yields a representative point", !!pt);
check("Representative point sits inside the polygon",
  !!pt && pt.longitude > -77.2 && pt.longitude < -77.1 && pt.latitude > 38.8 && pt.latitude < 38.9,
  JSON.stringify(pt));

const multi = {
  type: "MultiPolygon",
  coordinates: [[[[-77.2, 38.8], [-77.1, 38.8], [-77.1, 38.9], [-77.2, 38.9], [-77.2, 38.8]]]],
};
check("MultiPolygon is supported", !!polygonRepresentativePoint(multi));
check("Missing geometry yields no point", polygonRepresentativePoint(null) === null);
check("Nonsense geometry yields no point", polygonRepresentativePoint({ type: "Polygon", coordinates: [] }) === null);

// A polygon-derived point makes the record spatially usable, which is the whole Fairfax benefit.
const fairfaxFromPolygon = evaluateTerritory(pt!.latitude, pt!.longitude, territories);
check("Polygon-derived point can satisfy a territory rule", fairfaxFromPolygon.territory_rule_result === "TERRITORY_RULE_MATCH");

console.log(`\n${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
