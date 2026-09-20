/**
 * Reusable municipal / public-data connector layer.
 *
 * Each adapter knows how to page one platform (Socrata, ArcGIS FeatureServer) and
 * how to map that platform's fields onto one normalized PermitRecord. Adding a new
 * city means adding a registry row + a field map, never a new ingestion pipeline.
 *
 *   SOURCE ADAPTER -> NORMALIZER -> C4 OPPORTUNITY INGESTION
 */
import type { Participant, ParticipantRole } from "./permit-classify.ts";

export interface PermitRecord {
  sourceSlug: string;
  market: string;
  agency: string;
  dataset: string;
  recordId: string;
  recordUrl: string | null;
  permitNumber: string | null;
  permitType: string | null;
  permitStatus: string | null;
  description: string | null;
  propertyType: string | null;
  valuation: number | null;
  squareFeet: number | null;
  address: string | null;
  city: string | null;
  state: string | null;
  appliedDate: string | null;
  filedDate: string | null;
  issuedDate: string | null;
  lastUpdate: string | null;
  participants: Participant[];
  /** Authoritative identifiers supplied by the source itself — never geocoded. */
  latitude: number | null;
  longitude: number | null;
  bin: string | null;
  block: string | null;
  lot: string | null;
  apn: string | null;
  /** Filing-system key used for cross-dataset project dedupe (e.g. NYC job filing number). */
  filingNumber: string | null;
  /** Filing system namespace: DOBNOW vs DOB legacy keep separate external refs. */
  filingSystem: string | null;
  /** Official geometry published by the source itself (GeoJSON, WGS84). Never derived. */
  geometry: unknown | null;
  geometryType: string | null;
  geometrySource: string | null;
  raw: Record<string, unknown>;
}

export interface SourceConfig {
  slug: string;
  market: string;
  agency: string;
  dataset: string;
  adapter: "socrata" | "arcgis";
  endpoint: string;
  cursorField: string;
  recordUrlTemplate?: string | null;
  city?: string;
  state?: string;
  /** Request the source's own geometry (only where the source publishes it). */
  withGeometry?: boolean;
}

/* ------------------------------------------------------------------ helpers */

const str = (v: unknown) => {
  const s = String(v ?? "").trim();
  return s && s !== "null" ? s : null;
};

const num = (v: unknown) => {
  if (v == null || v === "") return null;
  const n = Number(String(v).replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
};

const isoDate = (v: unknown) => {
  if (v == null || v === "") return null;
  const d = typeof v === "number" ? new Date(v) : new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
};

const participant = (
  role: ParticipantRole,
  name: unknown,
  sourceField: string,
  confidence: Participant["confidence"] = "MEDIUM",
): Participant[] => {
  const n = str(name);
  return n && n.length > 2 ? [{ role, name: n, sourceField, confidence }] : [];
};

export interface FetchOptions {
  /** Ingestion window in days, counted back from today. */
  windowDays: number;
  /** Hard cap on records pulled per run. */
  limit: number;
  /** Checkpoint from the previous run (ISO date) — beats windowDays when newer. */
  cursor?: string | null;
  appToken?: string | null;
}

const windowStart = (opts: FetchOptions) => {
  const byWindow = new Date(Date.now() - opts.windowDays * 86_400_000).toISOString().slice(0, 10);
  if (!opts.cursor) return byWindow;
  return opts.cursor > byWindow ? opts.cursor : byWindow;
};

/* ------------------------------------------------------------ socrata adapter */

async function fetchSocrata(source: SourceConfig, opts: FetchOptions) {
  const since = windowStart(opts);
  const url = new URL(source.endpoint);
  url.searchParams.set("$where", `${source.cursorField} >= '${since}T00:00:00.000'`);
  url.searchParams.set("$order", `${source.cursorField} DESC`);
  url.searchParams.set("$limit", String(Math.min(opts.limit, 1000)));
  const headers: Record<string, string> = { Accept: "application/json" };
  if (opts.appToken) headers["X-App-Token"] = opts.appToken;
  const res = await fetch(url.toString(), { headers });
  if (!res.ok) throw new Error(`[${res.status}] ${source.slug}: ${(await res.text()).slice(0, 300)}`);
  return (await res.json()) as Record<string, unknown>[];
}

/* ------------------------------------------------------------- arcgis adapter */

async function fetchArcgis(source: SourceConfig, opts: FetchOptions) {
  const since = windowStart(opts);
  const url = new URL(`${source.endpoint.replace(/\/$/, "")}/query`);
  url.searchParams.set("where", `${source.cursorField} >= DATE '${since}'`);
  url.searchParams.set("outFields", "*");
  url.searchParams.set("orderByFields", `${source.cursorField} DESC`);
  url.searchParams.set("resultRecordCount", String(Math.min(opts.limit, 2000)));
  url.searchParams.set("f", source.withGeometry ? "geojson" : "json");
  if (source.withGeometry) {
    url.searchParams.set("returnGeometry", "true");
    url.searchParams.set("outSR", "4326");
  } else {
    url.searchParams.set("returnGeometry", "false");
  }
  const res = await fetch(url.toString(), { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`[${res.status}] ${source.slug}: ${(await res.text()).slice(0, 300)}`);
  const body = await res.json() as {
    features?: { attributes?: Record<string, unknown>; properties?: Record<string, unknown>; geometry?: unknown }[];
    error?: { message?: string };
  };
  if (body.error) throw new Error(`${source.slug}: ${body.error.message ?? "ArcGIS error"}`);
  // GeoJSON mode keeps the source's own published geometry attached to the row so the
  // normalizer can store it verbatim. Nothing here derives or invents coordinates.
  return (body.features ?? []).map((f) =>
    source.withGeometry
      ? { ...(f.properties ?? {}), __geometry: f.geometry ?? null }
      : (f.attributes ?? {}),
  );
}

/* --------------------------------------------------------------- normalizers */

type Normalizer = (raw: Record<string, unknown>, source: SourceConfig) => PermitRecord;

const base = (raw: Record<string, unknown>, source: SourceConfig, recordId: string): PermitRecord => ({
  sourceSlug: source.slug,
  market: source.market,
  agency: source.agency,
  dataset: source.dataset,
  recordId,
  recordUrl: source.recordUrlTemplate ? source.recordUrlTemplate.replace("{id}", encodeURIComponent(recordId)) : null,
  permitNumber: null, permitType: null, permitStatus: null, description: null, propertyType: null,
  valuation: null, squareFeet: null,
  address: null, city: source.city ?? null, state: source.state ?? null,
  appliedDate: null, filedDate: null, issuedDate: null, lastUpdate: null,
  participants: [],
  latitude: null, longitude: null,
  bin: null, block: null, lot: null, apn: null,
  filingNumber: null, filingSystem: null,
  geometry: null, geometryType: null, geometrySource: null,
  raw,
});

/** Source-provided coordinates only — this pipeline never geocodes. */
const latLon = (lat: unknown, lon: unknown): { latitude: number | null; longitude: number | null } => {
  const parse = (v: unknown) => {
    if (v == null || v === "") return null;
    const n = Number(String(v).trim());
    return Number.isFinite(n) ? n : null;
  };
  const la = parse(lat); const lo = parse(lon);
  if (la == null || lo == null) return { latitude: null, longitude: null };
  if (Math.abs(la) > 90 || Math.abs(lo) > 180) return { latitude: null, longitude: null };
  return { latitude: la, longitude: lo };
};

/** NYC dates arrive as MM/DD/YYYY text in the legacy datasets; ISO elsewhere. */
const nycDate = (v: unknown) => isoDate(v);

/** City of Miami — Building Permits Since 2014 (ArcGIS). */
const miamiCity: Normalizer = (raw, source) => {
  const r = base(raw, source, String(raw.PermitNumber ?? raw.ApplicationNumber ?? raw.ID ?? ""));
  r.permitNumber = str(raw.PermitNumber) ?? str(raw.ApplicationNumber);
  r.permitType = str(raw.ScopeofWork);
  r.permitStatus = str(raw.BuildingPermitStatusDescription);
  r.description = [str(raw.ScopeofWork), str(raw.WorkItems)?.replace(/\|/g, ", ")].filter(Boolean).join(" — ") || null;
  r.propertyType = str(raw.PropertyType);
  r.valuation = num(raw.TotalCost) ?? num(raw.RemodelingCost) ?? num(raw.NewAdditionCost);
  r.squareFeet = num(raw.TotalSQFT) ?? num(raw.RemSQFT) ?? num(raw.AdditionSQFT);
  r.address = str(raw.DeliveryAddress);
  r.appliedDate = isoDate(raw.PlanCreatedDate);
  r.filedDate = isoDate(raw.FirstSubmissionDate) ?? isoDate(raw.PlanAcceptedDate);
  r.issuedDate = isoDate(raw.IssuedDate);
  r.lastUpdate = isoDate(raw.Statusdate) ?? r.issuedDate;
  r.participants = participant("contractor", raw.CompanyName, "CompanyName", "MEDIUM");
  return r;
};

/** Harris County Permit Office — Permits view (ArcGIS). */
const harrisCounty: Normalizer = (raw, source) => {
  const r = base(raw, source, String(raw.PERMITNUMBER ?? raw.PROJECTNUMBER ?? raw.OBJECTID ?? ""));
  r.permitNumber = str(raw.PERMITNUMBER) ?? str(raw.PROJECTNUMBER);
  r.permitType = str(raw.APPTYPE);
  r.permitStatus = str(raw.STATUS) ?? str(raw.PROJECTSTATUS);
  r.description = [str(raw.PROJECTNAME), str(raw.PERMITNAME)].filter(Boolean).join(" — ") || null;
  r.address = str(raw.FULLADDRESS);
  r.filedDate = isoDate(raw.PROJECTSUBMITDATE);
  r.issuedDate = isoDate(raw.ISSUEDDATE);
  r.lastUpdate = r.issuedDate ?? isoDate(raw.DATECREATED);
  return r;
};

/**
 * NYC DOB NOW: Build — Job Application Filings (w9ak-ipjd, agency-owned, daily).
 * Primary NYC source: current filing system, source coordinates, BIN/Block/Lot.
 */
const nycDobNowFilings: Normalizer = (raw, source) => {
  const filing = str(raw.job_filing_number) ?? "";
  const r = base(raw, source, filing);
  r.permitNumber = filing || null;
  r.filingNumber = filing || null;
  r.filingSystem = "DOBNOW";
  r.permitType = str(raw.job_type);
  r.permitStatus = str(raw.filing_status);
  r.description = str(raw.job_description) ?? str(raw.job_type);
  r.propertyType = str(raw.building_type);
  r.valuation = num(raw.initial_cost);
  r.squareFeet = num(raw.total_construction_floor_area);
  r.address = [str(raw.house_no), str(raw.street_name)].filter(Boolean).join(" ") || null;
  r.city = str(raw.borough) ?? source.city ?? null;
  r.filedDate = nycDate(raw.filing_date);
  r.appliedDate = r.filedDate;
  r.issuedDate = nycDate(raw.first_permit_date);
  r.lastUpdate = nycDate(raw.current_status_date) ?? nycDate(raw.signoff_date) ?? r.issuedDate ?? r.filedDate;
  r.bin = str(raw.bin);
  r.block = str(raw.block);
  r.lot = str(raw.lot);
  const ll = latLon(raw.latitude, raw.longitude);
  r.latitude = ll.latitude; r.longitude = ll.longitude;
  const ownerBusiness = str(raw.owner_s_business_name);
  const ownerPerson = [str(raw.owner_first_name), str(raw.owner_last_name)].filter(Boolean).join(" ") || null;
  r.participants = [
    ...participant("owner", ownerBusiness && ownerBusiness !== "N/A" ? ownerBusiness : ownerPerson, "owner_s_business_name", "HIGH"),
    ...participant("applicant", raw.applicant_business_name, "applicant_business_name", "HIGH"),
    ...participant("applicant", raw.filing_representative_business_name, "filing_representative_business_name", "MEDIUM"),
    ...participant(
      str(raw.applicant_professional_title)?.toUpperCase().includes("RA") ? "architect" : "engineer",
      [str(raw.applicant_first_name), str(raw.applicant_last_name)].filter(Boolean).join(" ") || null,
      "applicant_name", "MEDIUM"),
  ];
  return r;
};

/**
 * NYC DOB Job Application Filings — legacy system (ic3t-wcy2, agency-owned, daily).
 * Complementary to DOB NOW by filing system / time period. Dates are MM/DD/YYYY text;
 * recency cursor is dobrundate. Preserves BIN/Block/Lot + GIS coordinates.
 */
const nycDobLegacyFilings: Normalizer = (raw, source) => {
  const job = str(raw.job__) ?? str(raw.job_s1_no) ?? "";
  const r = base(raw, source, job);
  r.permitNumber = job || null;
  r.filingNumber = job || null;
  r.filingSystem = "DOB";
  r.permitType = str(raw.job_type);
  r.permitStatus = str(raw.job_status_descrp) ?? str(raw.job_status);
  r.description = str(raw.job_description) ?? str(raw.job_type);
  r.propertyType = str(raw.building_type) ?? str(raw.existing_occupancy);
  r.valuation = num(raw.initial_cost);
  r.squareFeet = num(raw.total_construction_floor_area) ?? num(raw.proposed_zoning_sqft);
  r.address = [str(raw.house__), str(raw.street_name)].filter(Boolean).join(" ") || null;
  r.city = str(raw.borough) ? String(raw.borough).charAt(0) + String(raw.borough).slice(1).toLowerCase() : source.city ?? null;
  r.filedDate = nycDate(raw.pre__filing_date);
  r.appliedDate = r.filedDate;
  r.issuedDate = nycDate(raw.fully_permitted) ?? nycDate(raw.approved);
  r.lastUpdate = nycDate(raw.latest_action_date) ?? r.issuedDate ?? r.filedDate;
  r.bin = str(raw.bin__);
  r.block = str(raw.block);
  r.lot = str(raw.lot);
  const ll = latLon(raw.gis_latitude, raw.gis_longitude);
  r.latitude = ll.latitude; r.longitude = ll.longitude;
  const ownerBusiness = str(raw.owner_s_business_name);
  const ownerPerson = [str(raw.owner_s_first_name), str(raw.owner_s_last_name)].filter(Boolean).join(" ") || null;
  r.participants = [
    ...participant("owner", ownerBusiness && ownerBusiness !== "N/A" ? ownerBusiness : ownerPerson, "owner_s_business_name", "HIGH"),
    ...participant(
      str(raw.applicant_professional_title)?.toUpperCase().includes("RA") ? "architect" : "engineer",
      [str(raw.applicant_s_first_name), str(raw.applicant_s_last_name)].filter(Boolean).join(" ") || null,
      "applicant_s_name", "MEDIUM"),
  ];
  return r;
};

/**
 * LA Department of Building and Safety — Building Permits Issued 2020–Present
 * (pi9x-tg5x, agency-owned "Building and Safety OpenData", near-daily).
 * Provides APN + source coordinates; no contractor field in this dataset.
 */
const laCity: Normalizer = (raw, source) => {
  const r = base(raw, source, str(raw.permit_nbr) ?? "");
  r.permitNumber = str(raw.permit_nbr);
  r.permitType = [str(raw.permit_type), str(raw.permit_sub_type)].filter(Boolean).join(" — ") || null;
  r.permitStatus = str(raw.status_desc);
  r.description = str(raw.work_desc) ?? str(raw.use_desc);
  r.propertyType = str(raw.use_desc) ?? str(raw.permit_sub_type);
  r.valuation = num(raw.valuation);
  r.address = str(raw.primary_address);
  r.city = "Los Angeles";
  r.issuedDate = isoDate(raw.issue_date);
  r.lastUpdate = isoDate(raw.status_date) ?? r.issuedDate;
  r.apn = str(raw.apn);
  const ll = latLon(raw.lat, raw.lon);
  r.latitude = ll.latitude; r.longitude = ll.longitude;
  return r;
};

/* -------------------------------------------------------------- DMV (Phase 5E) */

/**
 * Washington DC — Department of Buildings building permits, DCGIS FEEDS/DCRA layer 4
 * ("Last 30 Days", agency feed, daily). Supplies coordinates plus SSL, DC's official
 * square-suffix-lot parcel identifier, and owner / applicant names.
 */
const dcBuildingPermits: Normalizer = (raw, source) => {
  const r = base(raw, source, str(raw.PERMIT_ID) ?? str(raw.DCRAINTERNALNUMBER) ?? str(raw.OBJECTID) ?? "");
  r.permitNumber = str(raw.PERMIT_ID);
  r.permitType = [str(raw.PERMIT_TYPE_NAME), str(raw.PERMIT_SUBTYPE_NAME)].filter(Boolean).join(" — ") || null;
  r.permitStatus = str(raw.APPLICATION_STATUS_NAME);
  r.description = str(raw.DESC_OF_WORK) ?? str(raw.PERMIT_SUBTYPE_NAME);
  r.propertyType = str(raw.PERMIT_CATEGORY_NAME);
  r.address = str(raw.FULL_ADDRESS);
  r.city = "Washington";
  r.state = "DC";
  r.issuedDate = isoDate(raw.ISSUE_DATE);
  r.lastUpdate = isoDate(raw.LASTMODIFIEDDATE) ?? r.issuedDate;
  r.apn = str(raw.SSL);
  const ll = latLon(raw.LATITUDE, raw.LONGITUDE);
  r.latitude = ll.latitude; r.longitude = ll.longitude;
  r.participants = [
    ...participant("owner", raw.OWNER_NAME, "OWNER_NAME", "HIGH"),
    ...participant("applicant", raw.PERMIT_APPLICANT, "PERMIT_APPLICANT", "MEDIUM"),
  ];
  return r;
};

/**
 * Montgomery County MD — Department of Permitting Services, Socrata.
 * Same schema for the commercial (i26v-w6bd) and residential (m88u-pqki) datasets:
 * coordinates, building area, declared valuation, use code and work type.
 */
const montgomeryPermits: Normalizer = (raw, source) => {
  const r = base(raw, source, str(raw.permitno) ?? "");
  r.permitNumber = str(raw.permitno);
  r.permitType = [str(raw.applicationtype), str(raw.worktype)].filter(Boolean).join(" — ") || null;
  r.permitStatus = str(raw.status);
  r.description = str(raw.description) ?? str(raw.worktype);
  r.propertyType = str(raw.usecode);
  r.valuation = num(raw.declaredvaluation);
  r.squareFeet = num(raw.buildingarea);
  r.address = [str(raw.predirection), str(raw.stno), str(raw.stname), str(raw.suffix), str(raw.postdirection)]
    .filter(Boolean).join(" ") || null;
  r.city = str(raw.city) ?? source.city ?? null;
  r.state = str(raw.state) ?? "MD";
  r.filedDate = isoDate(raw.addeddate);
  r.appliedDate = r.filedDate;
  r.issuedDate = isoDate(raw.issueddate);
  r.lastUpdate = isoDate(raw.finaleddate) ?? r.issuedDate ?? r.filedDate;
  const loc = raw.location as { latitude?: unknown; longitude?: unknown } | undefined;
  const ll = latLon(loc?.latitude, loc?.longitude);
  r.latitude = ll.latitude; r.longitude = ll.longitude;
  return r;
};

/**
 * Prince George's County MD — DPIE residential and commercial permits (weik-ttee).
 * Address-only records: the county publishes no coordinates, square footage or
 * participants, so these properties stay SPATIAL_MATCH_UNAVAILABLE (never geocoded).
 * County terms require attribution and the county's accuracy disclaimer downstream.
 */
const pgCountyPermits: Normalizer = (raw, source) => {
  const r = base(raw, source, str(raw.permit_case_id) ?? str(raw.permit_number) ?? "");
  r.permitNumber = str(raw.permit_case_id) ?? str(raw.permit_number);
  r.permitType = [str(raw.permit_category), str(raw.permit_type)].filter(Boolean).join(" — ") || null;
  r.description = str(raw.case_name);
  r.propertyType = str(raw.permit_category);
  r.valuation = num(raw.expected_construction_cost);
  r.address = str(raw.street_address);
  r.city = str(raw.city) ?? source.city ?? null;
  r.state = str(raw.state) ?? "MD";
  r.issuedDate = isoDate(raw.permit_issuance_date);
  r.lastUpdate = r.issuedDate;
  return r;
};

/**
 * Fairfax County VA — Land Development Services, Building Records PLUS FeatureServer.
 * Supplies PARCEL_ID (PIN) and the county's own parcel polygon, which is stored
 * verbatim as authoritative geometry. No valuation or square footage is published.
 */
const fairfaxBuildingRecords: Normalizer = (raw, source) => {
  const r = base(raw, source, str(raw.RECORDID) ?? str(raw.OBJECTID) ?? "");
  r.permitNumber = str(raw.RECORDID);
  r.permitType = str(raw.APPTYPEALIAS);
  r.permitStatus = str(raw.RECORD_STATUS);
  r.description = [str(raw.PROJECT_NAME), str(raw.APPTYPEALIAS)].filter(Boolean).join(" — ") || null;
  r.propertyType = str(raw.APPTYPEALIAS);
  // Some records publish a placeholder such as "0" instead of a street address.
  // An address without letters is not an address — keep it null rather than inventing one.
  const fairfaxAddress = str(raw.ADDRESS_1) ?? str(raw.MAR_ADDRESS);
  r.address = fairfaxAddress && /[a-z]/i.test(fairfaxAddress) ? fairfaxAddress : null;
  r.city = str(raw.CITY) ?? source.city ?? null;
  r.state = str(raw.STATE) ?? "VA";
  r.filedDate = isoDate(raw.SUBMITTED_DATE);
  r.appliedDate = isoDate(raw.ACCEPTED_DATE) ?? r.filedDate;
  r.issuedDate = isoDate(raw.ISSUED_DATE) ?? isoDate(raw.APPROVED_DATE);
  r.lastUpdate = isoDate(raw.RECORD_STATUS_DATE) ?? r.issuedDate ?? r.filedDate;
  r.apn = str(raw.PARCEL_ID);
  r.recordUrl = str(raw.LINK_URL) ?? r.recordUrl;
  const geom = (raw as { __geometry?: unknown }).__geometry as { type?: string } | null | undefined;
  if (geom && typeof geom === "object" && geom.type) {
    r.geometry = geom;
    r.geometryType = String(geom.type);
    r.geometrySource = "FAIRFAX_COUNTY_PLUS_BUILDING_RECORD_POLYGON";
  }
  return r;
};

export const NORMALIZERS: Record<string, Normalizer> = {
  "miami-city-building-permits": miamiCity,
  "harris-county-permits": harrisCounty,
  "nyc-dob-job-filings": nycDobNowFilings,
  "nyc-dob-legacy-filings": nycDobLegacyFilings,
  "la-city-building-permits": laCity,
  "dc-dob-building-permits": dcBuildingPermits,
  "montgomery-commercial-permits": montgomeryPermits,
  "montgomery-residential-permits": montgomeryPermits,
  "pg-county-permits": pgCountyPermits,
  "fairfax-building-records": fairfaxBuildingRecords,
};

/** Sources whose own service publishes geometry we are allowed to store verbatim. */
export const GEOMETRY_SOURCES = new Set(["fairfax-building-records"]);

/** Fetch + normalize one source. Throws with the provider's own status/body text. */
export async function fetchSource(source: SourceConfig, opts: FetchOptions): Promise<PermitRecord[]> {
  const normalize = NORMALIZERS[source.slug];
  if (!normalize) throw new Error(`No normalizer registered for ${source.slug}`);
  const rows = source.adapter === "socrata" ? await fetchSocrata(source, opts) : await fetchArcgis(source, opts);
  return rows.map((raw) => normalize(raw, source)).filter((r) => r.recordId);
}
