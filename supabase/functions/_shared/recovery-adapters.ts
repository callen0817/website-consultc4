/**
 * Phase 5C — recovery intelligence adapters.
 * Official federal feeds only. No scraping. No paid services. No geocoding.
 * Events are normalized to a common shape; geometry is preserved when published.
 */

export interface EventGeometry {
  type: string;
  coordinates: unknown;
  crs?: string;
  source_note?: string;
}

export interface AffectedJurisdiction {
  name: string;
  state?: string;
  county?: string;
  fips?: string;
}

export interface RecoveryEvent {
  source_event_id: string;
  event_type: string;
  official_name: string | null;
  source: string;
  source_url: string | null;
  source_agency: string;
  source_dataset: string;
  starts_at: string | null;
  ends_at: string | null;
  affected_jurisdictions: AffectedJurisdiction[];
  geometry: EventGeometry | null;
  severity: string | null;
  magnitude: number | null;
  declaration_status: string | null;
  source_updated_at: string | null;
  service_relevance: string[];
  service_relevance_reasons: string[];
  raw_payload: Record<string, unknown>;
}

export interface AdapterResult {
  events: RecoveryEvent[];
  requestCount: number;
  errors: string[];
}

export interface FetchOptions {
  windowDays: number;
  limit: number;
}

const USER_AGENT = "C4Consulting-RecoveryIntel/1.0 (contact: chris@consultc4.com)";

async function fetchJson(url: string, timeoutMs = 15000): Promise<{ data: unknown; error?: string }> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return { data: null, error: `HTTP ${res.status}: ${res.statusText}` };
    return { data: await res.json() };
  } catch (e) {
    return { data: null, error: e instanceof Error ? e.message : String(e) };
  }
}

async function fetchText(url: string, timeoutMs = 15000): Promise<{ data: string | null; error?: string }> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return { data: null, error: `HTTP ${res.status}: ${res.statusText}` };
    return { data: await res.text() };
  } catch (e) {
    return { data: null, error: e instanceof Error ? e.message : String(e) };
  }
}

function boundedPayload(raw: unknown, maxBytes = 8000): Record<string, unknown> {
  if (raw === null || raw === undefined) return {};
  try {
    const str = JSON.stringify(raw);
    if (str.length <= maxBytes) return raw as Record<string, unknown>;
    // Truncate large payloads: keep top-level keys but drop large nested arrays/objects
    const obj = raw as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      const vs = JSON.stringify(v);
      if (vs.length > maxBytes / 4) {
        out[k] = { _truncated: true, _original_length: vs.length };
      } else {
        out[k] = v;
      }
    }
    return out;
  } catch {
    return { _parse_error: true };
  }
}

function geometryHash(geometry: EventGeometry | null): string | null {
  if (!geometry) return null;
  try {
    const str = JSON.stringify(geometry.coordinates);
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return `gh_${Math.abs(hash).toString(16)}`;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Service relevance mapping
// ---------------------------------------------------------------------------

const SERVICE_RELEVANCE: Record<string, { services: string[]; reasons: string[] }> = {
  hail: {
    services: ["drone_roof_documentation", "insurance_documentation"],
    reasons: ["Hail events create demand for roof damage documentation and insurance evidence."],
  },
  wind: {
    services: ["roof_facade_documentation", "drone_documentation"],
    reasons: ["High wind events create demand for roof and facade damage documentation."],
  },
  tornado: {
    services: ["damage_documentation", "drone_capture", "lidar_scanning", "reconstruction_capture"],
    reasons: ["Tornado damage creates demand for rapid documentation, LiDAR capture, and reconstruction baseline data."],
  },
  hurricane: {
    services: ["drone_capture", "lidar_scanning", "matterport", "existing_conditions", "reconstruction_bim"],
    reasons: ["Hurricane damage creates demand for aerial documentation, existing conditions capture, and reconstruction BIM."],
  },
  flood: {
    services: ["damage_documentation", "matterport", "lidar_scanning", "reconstruction_bim"],
    reasons: ["Flood damage creates demand for interior documentation, LiDAR, and reconstruction BIM."],
  },
  wildfire: {
    services: ["aerial_documentation", "site_documentation", "reconstruction_capture"],
    reasons: ["Wildfire creates demand for aerial and site documentation and reconstruction capture."],
  },
  earthquake: {
    services: ["structural_documentation", "existing_conditions", "lidar_scanning", "drone_capture", "reconstruction_capture"],
    reasons: ["Earthquake damage creates demand for structural and existing-condition documentation, LiDAR, and reconstruction capture."],
  },
  severe_storm: {
    services: ["drone_documentation", "damage_documentation"],
    reasons: ["Severe storms create demand for drone and damage documentation."],
  },
};

function relevanceFor(eventType: string, detail?: string): { services: string[]; reasons: string[] } {
  const t = eventType.toLowerCase();
  const d = (detail ?? "").toLowerCase();
  if (t.includes("hail") || d.includes("hail")) return SERVICE_RELEVANCE.hail;
  if (t.includes("tornado") || d.includes("tornado")) return SERVICE_RELEVANCE.tornado;
  if (t.includes("hurricane") || t.includes("tropical") || d.includes("hurricane")) return SERVICE_RELEVANCE.hurricane;
  if (t.includes("flood") || d.includes("flood")) return SERVICE_RELEVANCE.flood;
  if (t.includes("wildfire") || t.includes("fire") || d.includes("wildfire")) return SERVICE_RELEVANCE.wildfire;
  if (t.includes("earthquake") || d.includes("earthquake")) return SERVICE_RELEVANCE.earthquake;
  if (t.includes("wind") || d.includes("wind") || d.includes("thunderstorm")) return SERVICE_RELEVANCE.wind;
  return SERVICE_RELEVANCE.severe_storm;
}

// ---------------------------------------------------------------------------
// SPC — Storm Prediction Center storm reports (CSV)
// ---------------------------------------------------------------------------

interface SpcReport {
  time: string;
  type: string;
  magnitude: string;
  location: string;
  county: string;
  state: string;
  lat: string;
  lon: string;
  comments: string;
}

function parseSpcCsv(csv: string): SpcReport[] {
  const lines = csv.trim().split("\n");
  if (lines.length < 2) return [];
  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const out: SpcReport[] = [];
  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(",");
    if (values.length < headers.length) continue;
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => { row[h] = values[idx]?.trim() ?? ""; });
    out.push({
      time: row["time"] ?? "",
      type: row["f_scale"] ?? row["type"] ?? "",
      magnitude: row["magnitude"] ?? row["size"] ?? "",
      location: row["location"] ?? "",
      county: row["county"] ?? "",
      state: row["st"] ?? row["state"] ?? "",
      lat: row["lat"] ?? "",
      lon: row["lon"] ?? "",
      comments: row["comments"] ?? "",
    });
  }
  return out;
}

function spcEventType(reportType: string): string {
  const t = reportType.toLowerCase();
  if (t.includes("hail")) return "hail";
  if (t.includes("tornado") || t.includes("funnel")) return "tornado";
  if (t.includes("wind") || t.includes("tstm")) return "wind";
  return "severe_storm";
}

function spcDateFromUrl(url: string): string | null {
  const m = url.match(/(\d{6})_rpts\.csv/);
  if (!m) return null;
  const yy = m[1].slice(0, 2);
  const mm = m[1].slice(2, 4);
  const dd = m[1].slice(4, 6);
  return `20${yy}-${mm}-${dd}`;
}

export async function fetchSpcEvents(options: FetchOptions): Promise<AdapterResult> {
  const errors: string[] = [];
  const events: RecoveryEvent[] = [];
  let requestCount = 0;

  // SPC publishes daily storm report CSVs. We fetch the most recent days within the window.
  const days = Math.min(options.windowDays, 7); // SPC keeps recent reports; avoid excessive requests
  const today = new Date();

  for (let d = 0; d < days; d++) {
    const date = new Date(today);
    date.setDate(date.getDate() - d);
    const yy = String(date.getFullYear()).slice(2);
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    const dd = String(date.getDate()).padStart(2, "0");
    const url = `https://www.spc.noaa.gov/climo/reports/${yy}${mm}${dd}_rpts.csv`;
    requestCount++;

    const { data: csv, error } = await fetchText(url);
    if (error) {
      errors.push(`SPC ${url}: ${error}`);
      continue;
    }
    if (!csv) continue;

    const reports = parseSpcCsv(csv);
    const dateStr = spcDateFromUrl(url);

    for (const r of reports.slice(0, Math.ceil(options.limit / days))) {
      const lat = parseFloat(r.lat);
      const lon = parseFloat(r.lon);
      const hasGeometry = Number.isFinite(lat) && Number.isFinite(lon);
      const eventType = spcEventType(r.type);
      const relevance = relevanceFor(eventType, r.comments);

      const geometry: EventGeometry | null = hasGeometry
        ? { type: "Point", coordinates: [lon, lat], crs: "EPSG:4326", source_note: "Official SPC report coordinates" }
        : null;

      const jurisdictions: AffectedJurisdiction[] = [];
      if (r.county || r.state) {
        jurisdictions.push({
          name: [r.location, r.county, r.state].filter(Boolean).join(", ") || "Unknown",
          state: r.state || undefined,
          county: r.county || undefined,
        });
      }

      events.push({
        source_event_id: `spc_${yy}${mm}${dd}_${r.time.replace(/[^0-9]/g, "")}_${lat}_${lon}`,
        event_type: eventType,
        official_name: r.location || null,
        source: "spc",
        source_url: url,
        source_agency: "NOAA Storm Prediction Center",
        source_dataset: "SPC Storm Reports",
        starts_at: dateStr ? `${dateStr}T${r.time.slice(0, 2)}:${r.time.slice(2, 4)}:00Z` : null,
        ends_at: null,
        affected_jurisdictions: jurisdictions,
        geometry,
        severity: r.magnitude || null,
        magnitude: null,
        declaration_status: "active",
        source_updated_at: dateStr,
        service_relevance: relevance.services,
        service_relevance_reasons: relevance.reasons,
        raw_payload: boundedPayload(r),
      });
    }
  }

  return { events, requestCount, errors };
}

// ---------------------------------------------------------------------------
// USGS — Earthquake Hazards Program GeoJSON feed
// ---------------------------------------------------------------------------

interface UsgsFeature {
  id: string;
  properties: {
    mag: number | null;
    place: string | null;
    time: number | null;
    updated: number | null;
    url: string | null;
    title: string | null;
    status: string | null;
    tsunami: number | null;
    sig: number | null;
  };
  geometry: { type: string; coordinates: [number, number, number] } | null;
}

export async function fetchUsgsEvents(options: FetchOptions): Promise<AdapterResult> {
  const errors: string[] = [];
  const events: RecoveryEvent[] = [];
  let requestCount = 0;

  const end = new Date();
  const start = new Date();
  start.setDate(start.getDate() - options.windowDays);
  const startStr = start.toISOString().split("T")[0];
  const endStr = end.toISOString().split("T")[0];

  const url = `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=${startStr}&endtime=${endStr}&minmagnitude=2.5&limit=${Math.min(options.limit, 200)}`;
  requestCount++;

  const { data, error } = await fetchJson(url);
  if (error) {
    errors.push(`USGS: ${error}`);
    return { events, requestCount, errors };
  }

  const features = ((data as { features?: UsgsFeature[] })?.features ?? []);
  for (const f of features) {
    const p = f.properties;
    const relevance = relevanceFor("earthquake", p.title ?? "");

    const geometry: EventGeometry | null = f.geometry
      ? {
          type: "Point",
          coordinates: [f.geometry.coordinates[0], f.geometry.coordinates[1]],
          crs: "EPSG:4326",
          source_note: "Official USGS earthquake coordinates (longitude, latitude, depth in km)",
        }
      : null;

    const jurisdictions: AffectedJurisdiction[] = [];
    if (p.place) {
      jurisdictions.push({ name: p.place });
    }

    events.push({
      source_event_id: f.id,
      event_type: "earthquake",
      official_name: p.title ?? null,
      source: "usgs",
      source_url: p.url ?? `https://earthquake.usgs.gov/earthquakes/eventpage/${f.id}`,
      source_agency: "U.S. Geological Survey",
      source_dataset: "USGS Earthquake Hazards Program",
      starts_at: p.time ? new Date(p.time).toISOString() : null,
      ends_at: null,
      affected_jurisdictions: jurisdictions,
      geometry,
      severity: p.status ?? null,
      magnitude: p.mag ?? null,
      declaration_status: p.tsunami === 1 ? "tsunami_warning" : "active",
      source_updated_at: p.updated ? new Date(p.updated).toISOString() : null,
      service_relevance: relevance.services,
      service_relevance_reasons: relevance.reasons,
      raw_payload: boundedPayload(f),
    });
  }

  return { events, requestCount, errors };
}

// ---------------------------------------------------------------------------
// NHC — National Hurricane Center active storms
// ---------------------------------------------------------------------------

interface NhcStorm {
  id: string;
  name: string;
  classification: string;
  intensity: string;
  pressure: string;
  latitude: string;
  longitude: string;
  movementDir: number;
  movementSpeed: number;
  lastUpdate: string;
  publicAdvisory?: { url?: string };
  forecastAdvisory?: { url?: string };
}

export async function fetchNhcEvents(options: FetchOptions): Promise<AdapterResult> {
  const errors: string[] = [];
  const events: RecoveryEvent[] = [];
  let requestCount = 0;

  const url = "https://www.nhc.noaa.gov/CurrentStorms.json";
  requestCount++;

  const { data, error } = await fetchJson(url);
  if (error) {
    errors.push(`NHC: ${error}`);
    return { events, requestCount, errors };
  }

  const storms = ((data as { activeStorms?: NhcStorm[] })?.activeStorms ?? []);
  for (const s of storms.slice(0, options.limit)) {
    const lat = parseFloat(s.latitude.replace(/[^0-9.-]/g, ""));
    const lon = parseFloat(s.longitude.replace(/[^0-9.-]/g, ""));
    const hasGeometry = Number.isFinite(lat) && Number.isFinite(lon);
    const relevance = relevanceFor("hurricane", `${s.name} ${s.classification}`);

    const geometry: EventGeometry | null = hasGeometry
      ? { type: "Point", coordinates: [lon, lat], crs: "EPSG:4326", source_note: "Official NHC storm position" }
      : null;

    const eventType = s.classification.toLowerCase().includes("hurricane")
      ? "hurricane"
      : s.classification.toLowerCase().includes("tropical")
        ? "tropical_storm"
        : "hurricane";

    events.push({
      source_event_id: s.id,
      event_type: eventType,
      official_name: s.name,
      source: "nhc",
      source_url: s.publicAdvisory?.url ?? s.forecastAdvisory?.url ?? "https://www.nhc.noaa.gov/",
      source_agency: "NOAA National Hurricane Center",
      source_dataset: "NHC Active Tropical Cyclones",
      starts_at: null,
      ends_at: null,
      affected_jurisdictions: [],
      geometry,
      severity: s.classification,
      magnitude: parseFloat(s.intensity) || null,
      declaration_status: "active",
      source_updated_at: s.lastUpdate ? new Date(s.lastUpdate).toISOString() : null,
      service_relevance: relevance.services,
      service_relevance_reasons: relevance.reasons,
      raw_payload: boundedPayload(s),
    });
  }

  return { events, requestCount, errors };
}

// ---------------------------------------------------------------------------
// FEMA — OpenFEMA Disaster Declarations
// ---------------------------------------------------------------------------

interface FemaDeclaration {
  disasterNumber: number;
  declarationTitle: string;
  declarationType: string;
  declarationDate: string;
  state: string;
  incidentType: string;
  incidentBeginDate: string;
  incidentEndDate: string | null;
  designatedArea: string;
  fipsStateCode: string;
  fipsCountyCode: string;
}

export async function fetchFemaEvents(options: FetchOptions): Promise<AdapterResult> {
  const errors: string[] = [];
  const events: RecoveryEvent[] = [];
  let requestCount = 0;

  const end = new Date();
  const start = new Date();
  start.setDate(start.getDate() - options.windowDays);
  const startStr = start.toISOString().split("T")[0];

  const url = `https://www.fema.gov/api/open/v2/DisasterDeclarationsSummaries?$filter=declarationDate ge '${startStr}'&$orderby=declarationDate desc&$top=${Math.min(options.limit, 100)}`;
  requestCount++;

  const { data, error } = await fetchJson(url);
  if (error) {
    errors.push(`FEMA: ${error}`);
    return { events, requestCount, errors };
  }

  const declarations = ((data as { DisasterDeclarationsSummaries?: FemaDeclaration[] })?.DisasterDeclarationsSummaries ?? []);
  for (const d of declarations) {
    const relevance = relevanceFor(d.incidentType, d.declarationTitle);

    const jurisdictions: AffectedJurisdiction[] = [];
    if (d.designatedArea && d.state) {
      jurisdictions.push({
        name: `${d.designatedArea}, ${d.state}`,
        state: d.state,
        county: d.designatedArea,
        fips: d.fipsStateCode + d.fipsCountyCode,
      });
    }

    events.push({
      source_event_id: `fema_${d.disasterNumber}`,
      event_type: d.incidentType.toLowerCase().replace(/\s+/g, "_"),
      official_name: d.declarationTitle,
      source: "fema",
      source_url: `https://www.fema.gov/disaster/${d.disasterNumber}`,
      source_agency: "Federal Emergency Management Agency",
      source_dataset: "OpenFEMA Disaster Declarations",
      starts_at: d.incidentBeginDate,
      ends_at: d.incidentEndDate,
      affected_jurisdictions: jurisdictions,
      geometry: null, // FEMA declarations provide jurisdictions, not event geometry
      severity: d.declarationType,
      magnitude: null,
      declaration_status: "declared",
      source_updated_at: d.declarationDate,
      service_relevance: relevance.services,
      service_relevance_reasons: relevance.reasons,
      raw_payload: boundedPayload(d),
    });
  }

  return { events, requestCount, errors };
}

// ---------------------------------------------------------------------------
// NIFC — National Interagency Fire Center wildfire perimeters
// ---------------------------------------------------------------------------

interface NifcFeature {
  attributes: {
    poly_IRWINID?: string;
    poly_IncidentName?: string;
    poly_FeatureCategory?: string;
    poly_FeatureStatus?: string;
    poly_GISAcres?: number;
    poly_DateCurrent?: number;
    poly_PolygonDateTime?: number;
    poly_MapMethod?: string;
    poly_SourceOID?: number;
  };
  geometry?: {
    rings?: number[][][];
  };
}

export async function fetchNifcEvents(options: FetchOptions): Promise<AdapterResult> {
  const errors: string[] = [];
  const events: RecoveryEvent[] = [];
  let requestCount = 0;

  // Filter for actual wildfires (not prescribed burns) using FeatureCategory
  const where = encodeURIComponent("poly_FeatureCategory LIKE '%Wildfire%'");
  const url = `https://services3.arcgis.com/T4QMspbfLg3qTGWY/arcgis/rest/services/WFIGS_Interagency_Perimeters_Current/FeatureServer/0/query?where=${where}&outFields=*&f=json&resultRecordCount=${Math.min(options.limit, 100)}`;
  requestCount++;

  const { data, error } = await fetchJson(url);
  if (error) {
    errors.push(`NIFC: ${error}`);
    return { events, requestCount, errors };
  }

  const features = ((data as { features?: NifcFeature[] })?.features ?? []);
  for (const f of features) {
    const a = f.attributes;
    const relevance = relevanceFor("wildfire", a.poly_IncidentName ?? "");

    let geometry: EventGeometry | null = null;
    if (f.geometry?.rings && f.geometry.rings.length > 0) {
      // Preserve polygon geometry; for very large perimeters store a bounded representation
      const rings = f.geometry.rings;
      const ringCount = rings.length;
      const pointCount = rings.reduce((sum, ring) => sum + ring.length, 0);
      const bounded = pointCount > 1000;

      geometry = {
        type: "Polygon",
        coordinates: bounded ? rings[0]?.slice(0, 100) ?? [] : rings,
        crs: "EPSG:4326",
        source_note: bounded
          ? `Official NIFC wildfire perimeter (bounded: first ring, first 100 points of ${ringCount} rings, ${pointCount} total points)`
          : "Official NIFC wildfire perimeter",
      };
    }

    events.push({
      source_event_id: a.poly_IRWINID ?? `nifc_${a.poly_SourceOID ?? "unknown"}`,
      event_type: "wildfire",
      official_name: a.poly_IncidentName ?? null,
      source: "nifc",
      source_url: "https://www.nifc.gov/",
      source_agency: "National Interagency Fire Center",
      source_dataset: "WFIGS Interagency Perimeters Current",
      starts_at: a.poly_PolygonDateTime ? new Date(a.poly_PolygonDateTime).toISOString() : null,
      ends_at: null,
      affected_jurisdictions: [],
      geometry,
      severity: a.poly_FeatureStatus ?? null,
      magnitude: a.poly_GISAcres ?? null,
      declaration_status: "active",
      source_updated_at: a.poly_DateCurrent ? new Date(a.poly_DateCurrent).toISOString() : null,
      service_relevance: relevance.services,
      service_relevance_reasons: relevance.reasons,
      raw_payload: boundedPayload(a),
    });
  }

  return { events, requestCount, errors };
}

// ---------------------------------------------------------------------------
// Adapter registry
// ---------------------------------------------------------------------------

export const ADAPTERS: Record<string, (opts: FetchOptions) => Promise<AdapterResult>> = {
  spc: fetchSpcEvents,
  usgs: fetchUsgsEvents,
  nhc: fetchNhcEvents,
  fema: fetchFemaEvents,
  nifc: fetchNifcEvents,
};

export function computeGeometryHash(geometry: EventGeometry | null): string | null {
  return geometryHash(geometry);
}
