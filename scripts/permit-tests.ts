/**
 * Phase 4A validation: samples live public permit records per market and reports
 * relevance classification and data quality. Read-only — writes nothing, sends nothing.
 *
 *   bun scripts/permit-tests.ts [windowDays] [sampleSize]
 */
import { fetchSource, type PermitRecord, type SourceConfig } from "../supabase/functions/_shared/permit-adapters.ts";
import { classifyPermit, formatUsd } from "../supabase/functions/_shared/permit-classify.ts";

const windowDays = Number(process.argv[2] ?? 30);
const sampleSize = Number(process.argv[3] ?? 60);

const SOURCES: SourceConfig[] = [
  {
    slug: "miami-city-building-permits", market: "Miami", city: "Miami", state: "FL",
    agency: "City of Miami, Dept. of Innovation & Technology (GIS)", dataset: "Building Permits Since 2014",
    adapter: "arcgis", cursorField: "IssuedDate",
    endpoint: "https://services1.arcgis.com/CvuPhqcTQpZPT9qY/arcgis/rest/services/Building_Permits_Since_2014/FeatureServer/0",
    recordUrlTemplate: "https://datahub-miamigis.opendata.arcgis.com/datasets/MiamiGIS::building-permits-since-2014",
  },
  {
    slug: "harris-county-permits", market: "Houston", city: "Houston", state: "TX",
    agency: "Harris County Engineering / Permit Office", dataset: "Permits view (ePermits_Report)",
    adapter: "arcgis", cursorField: "ISSUEDDATE",
    endpoint: "https://www.gis.hctx.net/arcgishcpid/rest/services/Permits/ePermits_Report/FeatureServer/0",
  },
  {
    slug: "nyc-dob-job-filings", market: "New York", city: "New York", state: "NY",
    agency: "NYC Department of Buildings", dataset: "DOB Job Application Filings (w9ak-ipjd)",
    adapter: "socrata", cursorField: "filing_date",
    endpoint: "https://data.cityofnewyork.us/resource/w9ak-ipjd.json",
    recordUrlTemplate: "https://data.cityofnewyork.us/d/w9ak-ipjd",
  },
  {
    slug: "nyc-dob-legacy-filings", market: "New York", city: "New York", state: "NY",
    agency: "NYC Department of Buildings", dataset: "DOB Job Application Filings — legacy (ic3t-wcy2)",
    adapter: "socrata", cursorField: "dobrundate",
    endpoint: "https://data.cityofnewyork.us/resource/ic3t-wcy2.json",
    recordUrlTemplate: "https://data.cityofnewyork.us/d/ic3t-wcy2",
  },
  {
    slug: "la-city-building-permits", market: "Los Angeles", city: "Los Angeles", state: "CA",
    agency: "LA Department of Building and Safety", dataset: "Building and Safety Permit Information",
    adapter: "socrata", cursorField: "issue_date",
    endpoint: "https://data.lacity.org/resource/pi9x-tg5x.json",
    recordUrlTemplate: "https://data.lacity.org/d/pi9x-tg5x",
  },
];

const pct = (n: number, total: number) => (total ? `${Math.round((n / total) * 100)}%` : "—");

interface Scored { record: PermitRecord; relevance: string; label: string; reasons: string[] }

for (const source of SOURCES) {
  console.log(`\n================ ${source.market} — ${source.agency}`);
  console.log(`dataset: ${source.dataset}`);
  let records: PermitRecord[] = [];
  try {
    records = await fetchSource(source, { windowDays, limit: sampleSize, cursor: null, appToken: process.env.SOCRATA_APP_TOKEN ?? null });
  } catch (e) {
    console.log(`NOT REACHABLE: ${e instanceof Error ? e.message : String(e)}`);
    continue;
  }

  const q = { address: 0, description: 0, sf: 0, valuation: 0, owner: 0, architect: 0, contractor: 0, status: 0 };
  const scored: Scored[] = [];
  const buckets: Record<string, number> = { HIGH: 0, MEDIUM: 0, LOW: 0, NOT_RELEVANT: 0 };

  for (const r of records) {
    if (r.address) q.address++;
    if (r.description) q.description++;
    if (r.squareFeet != null) q.sf++;
    if (r.valuation != null) q.valuation++;
    if (r.permitStatus) q.status++;
    if (r.participants.some((p) => p.role === "owner")) q.owner++;
    if (r.participants.some((p) => p.role === "architect")) q.architect++;
    if (r.participants.some((p) => p.role === "contractor")) q.contractor++;
    const c = classifyPermit({ description: r.description, permitType: r.permitType, propertyType: r.propertyType, squareFeet: r.squareFeet, valuation: r.valuation });
    buckets[c.relevance]++;
    scored.push({ record: r, relevance: c.relevance, label: c.category?.label ?? "Unclassified", reasons: c.reasons });
  }

  const n = records.length;
  console.log(`records examined: ${n}`);
  console.log(`relevant: ${n - buckets.NOT_RELEVANT}  HIGH ${buckets.HIGH}  MEDIUM ${buckets.MEDIUM}  LOW ${buckets.LOW}  NOT RELEVANT ${buckets.NOT_RELEVANT}`);
  console.log(`address ${pct(q.address, n)} · description ${pct(q.description, n)} · sq ft ${pct(q.sf, n)} · valuation ${pct(q.valuation, n)} · owner ${pct(q.owner, n)} · architect ${pct(q.architect, n)} · contractor ${pct(q.contractor, n)} · status ${pct(q.status, n)}`);

  const rank: Record<string, number> = { HIGH: 3, MEDIUM: 2, LOW: 1, NOT_RELEVANT: 0 };
  const top = scored
    .filter((s) => s.relevance !== "NOT_RELEVANT")
    .sort((a, b) =>
      rank[b.relevance] - rank[a.relevance] ||
      (b.record.squareFeet ?? 0) - (a.record.squareFeet ?? 0) ||
      (b.record.valuation ?? 0) - (a.record.valuation ?? 0))
    .slice(0, 5);

  console.log("strongest detected opportunities:");
  for (const s of top) {
    const r = s.record;
    console.log(`  · [${s.relevance}] ${s.label} — ${r.address ?? "address not provided"}`);
    console.log(`      permit ${r.permitNumber ?? r.recordId} · status ${r.permitStatus ?? "not provided"} · issued ${r.issuedDate ?? "n/a"}`);
    console.log(`      sq ft ${r.squareFeet?.toLocaleString() ?? "NOT PROVIDED"} · permit value ${r.valuation != null ? formatUsd(r.valuation) : "NOT PROVIDED"}`);
    console.log(`      participants: ${r.participants.map((p) => `${p.role}=${p.name}`).join("; ") || "none named in the record"}`);
    console.log(`      ${(r.description ?? "").slice(0, 120)}`);
  }
}
