/**
 * Phase 5D — bounded-batch permit writer.
 *
 * Replaces the per-record round-trip writer. Identical semantics (dedupe, entity
 * resolution, provenance, identifiers, spatial eligibility, signal links,
 * opportunity behaviour) executed as set-based reads + bulk writes so a controlled
 * sample completes inside the function's execution budget.
 *
 * Order per chunk (each step is one or a few round-trips):
 *   1. properties   2. projects   3. companies + aliases + project links
 *   4. opportunities (upsert, carrying the resolved intel ids)
 *   5. permit signals   6. signal links   7. participants
 */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import type { PermitRecord } from "./permit-adapters.ts";
import { normalizeOrg, orgTypeForRole, type Classification } from "./permit-classify.ts";
import { evaluateTerritory, polygonRepresentativePoint, type Territory } from "./territory.ts";

/**
 * Coordinates the pipeline is allowed to store: those the source published directly,
 * or a representative point computed from the source's own official polygon. Never
 * geocoded. `geometrySource` records which of the two applies.
 */
function sourcePoint(r: PermitRecord): { latitude: number | null; longitude: number | null; geometrySource: string | null } {
  if (r.latitude != null && r.longitude != null) {
    return { latitude: r.latitude, longitude: r.longitude, geometrySource: r.geometrySource ?? "SOURCE_PUBLISHED_COORDINATES" };
  }
  if (r.geometry) {
    const p = polygonRepresentativePoint(r.geometry);
    if (p) {
      return {
        latitude: p.latitude, longitude: p.longitude,
        geometrySource: `${r.geometrySource ?? "SOURCE_GEOMETRY"}:REPRESENTATIVE_POINT`,
      };
    }
  }
  return { latitude: null, longitude: null, geometrySource: r.geometrySource ?? null };
}
/**
 * Amendment 1 tiers. READY: source supplied coordinates. PENDING: no geometry but
 * an authoritative parcel/building identifier (BIN / Block+Lot / APN) is preserved.
 * UNAVAILABLE: textual address only — never geocoded, never guessed.
 */
export function spatialEligibility(p: {
  latitude: number | null; longitude: number | null;
  bin: string | null; block: string | null; lot: string | null; apn: string | null;
}): "SPATIAL_MATCH_READY" | "SPATIAL_MATCH_PENDING" | "SPATIAL_MATCH_UNAVAILABLE" {
  if (p.latitude != null && p.longitude != null) return "SPATIAL_MATCH_READY";
  if (p.bin || p.apn || (p.block && p.lot)) return "SPATIAL_MATCH_PENDING";
  return "SPATIAL_MATCH_UNAVAILABLE";
}

export interface WriteItem {
  record: PermitRecord;
  classification: Classification;
}

export interface WriteStats {
  created: number;
  enriched: number;
  propertiesCreated: number;
  projectsCreated: number;
  companiesCreated: number;
  signalsCreated: number;
  companyLinks: number;
  signalLinks: number;
  spatialReady: number;
  spatialPending: number;
  spatialUnavailable: number;
  territoryRuleMatch: number;
  territoryOutside: number;
  territoryUndetermined: number;
}

export const emptyStats = (): WriteStats => ({
  created: 0, enriched: 0, propertiesCreated: 0, projectsCreated: 0, companiesCreated: 0,
  signalsCreated: 0, companyLinks: 0, signalLinks: 0,
  spatialReady: 0, spatialPending: 0, spatialUnavailable: 0,
  territoryRuleMatch: 0, territoryOutside: 0, territoryUndetermined: 0,
});

/* ------------------------------------------------------------------- keys */

const STREET: Record<string, string> = {
  street: "st", str: "st", avenue: "ave", av: "ave", boulevard: "blvd", road: "rd", drive: "dr",
  lane: "ln", court: "ct", place: "pl", terrace: "ter", parkway: "pkwy", highway: "hwy",
  north: "n", south: "s", east: "e", west: "w", suite: "", ste: "", unit: "", floor: "", fl: "",
};

/** Opportunity identity — property-first, so trade sub-permits merge as evidence. */
export const opportunityKey = (r: PermitRecord) => {
  const addr = `${r.address ?? ""} ${r.city ?? ""} ${r.state ?? ""}`
    .toLowerCase().replace(/[^a-z0-9\s]+/g, " ").split(/\s+/)
    .map((t) => (t in STREET ? STREET[t] : t)).filter(Boolean).join("-");
  if (r.address && addr) return `prop:${addr}`;
  return `rec:${normalizeOrg(r.sourceSlug) || r.sourceSlug}:${(r.recordId ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "")}`;
};

/** Property identity — must match the Phase 5A/5D entity normalization exactly. */
export const propertyKey = (r: PermitRecord) =>
  `${r.address} ${r.city ?? ""} ${r.state ?? ""}`
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").split(/\s+/).filter(Boolean).join("-");

/** Project identity — filing system namespaced; DOB NOW and legacy DOB stay distinct. */
export const projectRef = (r: PermitRecord) =>
  r.filingNumber ? `${r.filingSystem ?? r.sourceSlug}:${r.filingNumber}` : `${r.sourceSlug}:${r.recordId}`;

const ROLE_MAP: Record<string, string> = {
  owner: "OWNER", architect: "ARCHITECT", engineer: "ENGINEER",
  contractor: "CONTRACTOR", developer: "DEVELOPER", applicant: "APPLICANT",
};
const COMPANY_TYPE: Record<string, string> = {
  owner: "owner", architect: "architect", engineer: "engineer",
  contractor: "contractor", developer: "developer", applicant: "filing-professional",
};

const uniqBy = <T>(rows: T[], key: (t: T) => string) => {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const row of rows) {
    const k = key(row);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(row);
  }
  return out;
};

const chunked = <T>(rows: T[], size: number) => {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size));
  return out;
};

/** `in` filters stay bounded so no URL grows unmanageable. */
const IN_CHUNK = 150;

async function selectIn<T>(
  supabase: SupabaseClient, table: string, columns: string, column: string, values: string[],
): Promise<T[]> {
  const out: T[] = [];
  for (const part of chunked([...new Set(values)].filter(Boolean), IN_CHUNK)) {
    const { data, error } = await supabase.from(table).select(columns).in(column, part);
    if (error) throw new Error(`${table}.${column} read failed: ${error.message}`);
    out.push(...((data ?? []) as T[]));
  }
  return out;
}

/* ------------------------------------------------------------------ writer */

export async function writePermitChunk(
  supabase: SupabaseClient,
  items: WriteItem[],
  sourceLabel: string,
  stats: WriteStats,
  territories: Territory[] = [],
): Promise<void> {
  if (items.length === 0) return;
  const now = new Date().toISOString();

  /* ------------------------------------------------------------ properties */
  const withAddress = items.filter((i) => i.record.address);
  const propIds = new Map<string, string>();      // propertyKey -> id
  const binIds = new Map<string, string>();       // bin -> id

  const existingByBin = await selectIn<{ id: string; bin: string | null }>(
    supabase, "intel_properties", "id,bin", "bin",
    withAddress.map((i) => i.record.bin ?? "").filter(Boolean),
  );
  for (const p of existingByBin) if (p.bin) binIds.set(p.bin, p.id);

  const existingByAddr = await selectIn<{
    id: string; normalized_address: string; latitude: number | null; longitude: number | null;
    bin: string | null; block: string | null; lot: string | null; parcel_apn: string | null;
    spatial_eligibility: string | null;
  }>(
    supabase, "intel_properties",
    "id,normalized_address,latitude,longitude,bin,block,lot,parcel_apn,spatial_eligibility",
    "normalized_address", withAddress.map((i) => propertyKey(i.record)),
  );
  const addrRows = new Map(existingByAddr.map((p) => [p.normalized_address, p]));
  for (const p of existingByAddr) propIds.set(p.normalized_address, p.id);

  const newProps = uniqBy(
    withAddress.filter((i) => {
      const r = i.record;
      return !(r.bin && binIds.has(r.bin)) && !propIds.has(propertyKey(r));
    }),
    (i) => propertyKey(i.record),
  );
  if (newProps.length) {
    const payload = newProps.map(({ record: r }) => {
      const sp = sourcePoint(r);
      const terr = evaluateTerritory(sp.latitude, sp.longitude, territories);
      return {
        normalized_address: propertyKey(r),
        source_address: r.address, street: r.address,
        city: r.city, state: r.state, country: "USA",
        latitude: sp.latitude, longitude: sp.longitude,
        bin: r.bin, block: r.block, lot: r.lot, parcel_apn: r.apn,
        geometry: r.geometry ?? null, geometry_type: r.geometryType, geometry_source: sp.geometrySource,
        spatial_eligibility: spatialEligibility({ ...r, latitude: sp.latitude, longitude: sp.longitude }),
        source_confidence: "HIGH",
        ...terr,
        territory_evaluated_at: now,
      };
    });
    const { data, error } = await supabase.from("intel_properties").insert(payload)
      .select("id,normalized_address,bin");
    if (error) throw new Error(`intel_properties insert failed: ${error.message}`);
    for (const p of data ?? []) {
      propIds.set(p.normalized_address, p.id);
      if (p.bin) binIds.set(p.bin, p.id);
      stats.propertiesCreated++;
    }
  }

  const resolveProperty = (r: PermitRecord) =>
    (r.bin ? binIds.get(r.bin) : null) ?? propIds.get(propertyKey(r)) ?? null;

  // Gap-fill existing properties only — never overwrite a published fact with null.
  for (const [key, row] of addrRows) {
    const match = withAddress.find((i) => propertyKey(i.record) === key)?.record;
    if (!match) continue;
    const patch: Record<string, unknown> = {};
    const sp = sourcePoint(match);
    if (row.latitude == null && sp.latitude != null) {
      patch.latitude = sp.latitude;
      patch.longitude = sp.longitude;
      patch.geometry_source = sp.geometrySource;
      if (match.geometry) { patch.geometry = match.geometry; patch.geometry_type = match.geometryType; }
      const terr = evaluateTerritory(sp.latitude, sp.longitude, territories);
      Object.assign(patch, terr, { territory_evaluated_at: now });
    }
    if (!row.bin && match.bin) patch.bin = match.bin;
    if (!row.block && match.block) patch.block = match.block;
    if (!row.lot && match.lot) patch.lot = match.lot;
    if (!row.parcel_apn && match.apn) patch.parcel_apn = match.apn;
    const upgraded = spatialEligibility({
      latitude: (patch.latitude as number ?? row.latitude) ?? null,
      longitude: (patch.longitude as number ?? row.longitude) ?? null,
      bin: (patch.bin as string ?? row.bin) ?? null,
      block: (patch.block as string ?? row.block) ?? null,
      lot: (patch.lot as string ?? row.lot) ?? null,
      apn: (patch.parcel_apn as string ?? row.parcel_apn) ?? null,
    });
    if (upgraded !== row.spatial_eligibility) patch.spatial_eligibility = upgraded;
    if (Object.keys(patch).length) await supabase.from("intel_properties").update(patch).eq("id", row.id);
  }

  for (const { record: r } of items) {
    const sp = sourcePoint(r);
    const e = spatialEligibility({ ...r, latitude: sp.latitude, longitude: sp.longitude });
    if (e === "SPATIAL_MATCH_READY") stats.spatialReady++;
    else if (e === "SPATIAL_MATCH_PENDING") stats.spatialPending++;
    else stats.spatialUnavailable++;
    const terr = evaluateTerritory(sp.latitude, sp.longitude, territories);
    if (terr.territory_rule_result === "TERRITORY_RULE_MATCH") stats.territoryRuleMatch++;
    else if (terr.territory_rule_result === "OUTSIDE_TERRITORY_RULES") stats.territoryOutside++;
    else stats.territoryUndetermined++;
  }

  /* -------------------------------------------------------------- projects */
  const projIds = new Map<string, string>();
  const existingProjects = await selectIn<{ id: string; external_ref: string }>(
    supabase, "intel_projects", "id,external_ref", "external_ref",
    withAddress.map((i) => projectRef(i.record)),
  );
  for (const p of existingProjects) projIds.set(p.external_ref, p.id);

  const newProjects = uniqBy(
    withAddress.filter((i) => !projIds.has(projectRef(i.record))),
    (i) => projectRef(i.record),
  );
  if (newProjects.length) {
    const payload = newProjects.map(({ record: r }) => ({
      property_id: resolveProperty(r),
      name: `${r.permitType ?? "Permit"} — ${r.address}`,
      description: r.description,
      project_type: r.permitType,
      status: r.permitStatus,
      known_sf: r.squareFeet,
      known_construction_value: r.valuation, // permit construction value, NOT C4 revenue
      filing_date: r.filedDate,
      permit_applied_date: r.appliedDate,
      permit_issued_date: r.issuedDate,
      external_ref: projectRef(r),
      service_delivery_type: "PHYSICAL_CAPTURE",
      source_confidence: "HIGH",
    }));
    const { data, error } = await supabase.from("intel_projects").insert(payload)
      .select("id,external_ref");
    if (error) throw new Error(`intel_projects insert failed: ${error.message}`);
    for (const p of data ?? []) { projIds.set(p.external_ref, p.id); stats.projectsCreated++; }
  }

  /* ------------------------------------------------------------- companies */
  const companyIds = new Map<string, string>();
  const allParticipants = items.flatMap(({ record: r }) =>
    r.participants.map((p) => ({ record: r, p, normalized: normalizeOrg(p.name) })).filter((x) => x.normalized));

  const existingCompanies = await selectIn<{ id: string; normalized_name: string }>(
    supabase, "intel_companies", "id,normalized_name", "normalized_name",
    allParticipants.map((x) => x.normalized),
  );
  for (const c of existingCompanies) companyIds.set(c.normalized_name, c.id);

  const newCompanies = uniqBy(
    allParticipants.filter((x) => !companyIds.has(x.normalized)), (x) => x.normalized,
  );
  if (newCompanies.length) {
    const { data, error } = await supabase.from("intel_companies").insert(
      newCompanies.map((x) => ({
        canonical_name: x.p.name, normalized_name: x.normalized,
        company_type: COMPANY_TYPE[x.p.role] ?? "other", source_confidence: "HIGH",
      })),
    ).select("id,normalized_name");
    if (error) throw new Error(`intel_companies insert failed: ${error.message}`);
    for (const c of data ?? []) { companyIds.set(c.normalized_name, c.id); stats.companiesCreated++; }

    const aliases = newCompanies
      .map((x) => ({
        company_id: companyIds.get(x.normalized)!, alias: x.p.name,
        normalized_alias: x.normalized, source: sourceLabel, confidence: "HIGH",
      }))
      .filter((a) => a.company_id);
    if (aliases.length) await supabase.from("intel_company_aliases").insert(aliases);
  }

  const projectCompanies = uniqBy(
    allParticipants
      .map((x) => ({
        project_id: projIds.get(projectRef(x.record)) ?? null,
        company_id: companyIds.get(x.normalized) ?? null,
        role: ROLE_MAP[x.p.role] ?? "PARTICIPANT",
        source: sourceLabel, source_field: x.p.sourceField, source_record: x.record.recordId,
        confidence: x.p.confidence, link_method: "AUTOMATIC", review_required: false,
      }))
      .filter((l) => l.project_id && l.company_id),
    (l) => `${l.project_id}|${l.company_id}|${l.role}`,
  );
  if (projectCompanies.length) {
    const { error } = await supabase.from("intel_project_companies").upsert(projectCompanies, {
      onConflict: "project_id,company_id,role", ignoreDuplicates: true,
    });
    if (error) throw new Error(`intel_project_companies upsert failed: ${error.message}`);
    stats.companyLinks += projectCompanies.length;
  }

  /* --------------------------------------------------------- opportunities */
  // Group by dedupe key so one upsert payload never touches a row twice.
  const groups = new Map<string, WriteItem[]>();
  for (const item of items) {
    const key = opportunityKey(item.record);
    (groups.get(key) ?? groups.set(key, []).get(key)!).push(item);
  }

  // Evidence already stored for these source records. Looked up first so a re-run
  // neither re-inserts signals nor inflates signal_count.
  const evidenceKey = (recordId: string, dataset: string) => `${recordId}|${dataset}`;
  const knownSignals = await selectIn<{ id: string; source_record_id: string | null; source_dataset: string | null }>(
    supabase, "opportunity_signals", "id,source_record_id,source_dataset",
    "source_record_id", items.map((i) => i.record.recordId),
  );
  const signalIds = new Map<string, string>();
  for (const s of knownSignals) {
    if (s.source_record_id) signalIds.set(evidenceKey(s.source_record_id, s.source_dataset ?? ""), s.id);
  }

  const existingOpps = await selectIn<Record<string, unknown>>(
    supabase, "opportunities", "*", "dedupe_key", [...groups.keys()],
  );
  const oppByKey = new Map(existingOpps.map((o) => [String(o.dedupe_key), o]));

  // dedupe_key is protected by a PARTIAL unique index, which PostgREST cannot use as
  // an ON CONFLICT target, so new rows are bulk-inserted and known rows are patched.
  const inserts: Record<string, unknown>[] = [];
  const updates: { id: string; key: string; patch: Record<string, unknown> }[] = [];
  const oppIds = new Map<string, string>();

  for (const [key, group] of groups) {
    const { record: r, classification: c } = group[group.length - 1];
    const lead = r.participants.find((p) => p.role === "architect")
      ?? r.participants.find((p) => p.role === "owner")
      ?? r.participants.find((p) => p.role === "developer")
      ?? r.participants.find((p) => p.role === "contractor")
      ?? r.participants[0] ?? null;

    const fresh: Record<string, unknown> = {
      title: r.address ?? r.permitNumber ?? r.recordId,
      stage: "DISCOVERED", kind: "PROJECT",
      company: lead?.name ?? r.address ?? r.dataset,
      organization_type: lead ? orgTypeForRole(lead.role) : null,
      property_name: r.address, address: r.address, city: r.city, state: r.state, country: "USA",
      source: sourceLabel, source_url: r.recordUrl, source_record_id: r.recordId,
      source_agency: r.agency, source_dataset: r.dataset, source_market: r.market,
      source_retrieved_at: now,
      trigger: r.description, trigger_date: r.issuedDate ?? r.filedDate ?? r.appliedDate,
      square_feet: r.squareFeet,
      permit_number: r.permitNumber, permit_type: r.permitType, permit_status: r.permitStatus,
      permit_valuation: r.valuation, permit_applied_date: r.appliedDate,
      permit_filed_date: r.filedDate, permit_issued_date: r.issuedDate,
      permit_last_update: r.lastUpdate,
      permit_relevance: c.relevance, permit_category: c.category?.slug ?? null,
      recommended_services: c.services, recommended_service: c.services[0] ?? null,
      recommended_equipment: c.equipmentHint,
      notes: c.reasons.join(" "), detail: r.description,
      dedupe_key: key, outreach_status: "NOT_RESEARCHED", is_demo: false,
      last_activity_at: now,
      intel_property_id: resolveProperty(r),
      intel_project_id: projIds.get(projectRef(r)) ?? null,
      intel_company_id: r.participants.map((p) => companyIds.get(normalizeOrg(p.name) ?? "")).find(Boolean) ?? null,
    };

    const existing = oppByKey.get(key);
    if (existing) {
      // Merge: keep every stored fact, fill gaps, count the new evidence.
      // Gap-fill only: a stored fact is never replaced by a null or an empty string.
      const patch: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(fresh)) {
        if (v !== null && v !== undefined && v !== "") patch[k] = v;
      }
      delete patch.dedupe_key;
      const newEvidence = group.filter((g) => !signalIds.has(evidenceKey(g.record.recordId, g.record.dataset))).length;
      patch.signal_count = (Number(existing.signal_count) || 1) + newEvidence;
      // A later permit is evidence, never a project decision or a stage reset.
      delete patch.outreach_status;
      delete patch.stage;
      delete patch.is_demo;
      if (existing.email || existing.contact_name) {
        delete patch.company;
        delete patch.organization_type;
        delete patch.intel_company_id;
      }
      updates.push({ id: String(existing.id), key, patch });
      oppIds.set(key, String(existing.id));
      stats.enriched++;
    } else {
      inserts.push({ ...fresh, signal_count: group.length });
      stats.created++;
    }
  }

  if (inserts.length) {
    const { data, error } = await supabase.from("opportunities").insert(inserts)
      .select("id,dedupe_key");
    if (error) throw new Error(`opportunities insert failed: ${error.message}`);
    for (const o of data ?? []) oppIds.set(o.dedupe_key as string, o.id as string);
  }
  for (const part of chunked(updates, 10)) {
    const results = await Promise.all(part.map((u) =>
      supabase.from("opportunities").update(u.patch).eq("id", u.id)));
    const failed = results.find((r) => r.error);
    if (failed?.error) throw new Error(`opportunities update failed: ${failed.error.message}`);
  }

  /* --------------------------------------------------------------- signals */
  const signalPayload = items.map(({ record: r, classification: c }) => ({
    opportunity_id: oppIds.get(opportunityKey(r))!,
    source: sourceLabel, source_url: r.recordUrl, source_record_id: r.recordId,
    source_agency: r.agency, source_dataset: r.dataset,
    trigger: r.description, trigger_date: r.issuedDate ?? r.filedDate,
    permit_status: r.permitStatus, permit_valuation: r.valuation,
    relevance: c.relevance,
    intent_strength: c.relevance === "LOW" ? "PROSPECTING" : "STRONG SIGNAL",
    signal_type: "PERMIT",
    signal_date: r.issuedDate ?? r.filedDate ?? r.appliedDate ?? r.lastUpdate,
    retrieved_at: now, summary: c.reasons.join(" "),
    metadata: {
      permit_number: r.permitNumber, permit_type: r.permitType,
      square_feet: r.squareFeet, valuation: r.valuation, market: r.market,
      bin: r.bin, block: r.block, lot: r.lot, apn: r.apn, filing_number: r.filingNumber,
      filing_system: r.filingSystem, source_dataset: r.dataset,
    },
    is_demo: false,
  })).filter((s) => s.opportunity_id);

  // One signal per (source record, source dataset) — re-runs add no duplicate evidence.
  const toInsert = uniqBy(
    signalPayload.filter((s) => !signalIds.has(evidenceKey(s.source_record_id, s.source_dataset))),
    (s) => evidenceKey(s.source_record_id, s.source_dataset),
  );
  if (toInsert.length) {
    const { data, error } = await supabase.from("opportunity_signals").insert(toInsert)
      .select("id,opportunity_id,source_record_id,source_dataset");
    if (error) throw new Error(`opportunity_signals insert failed: ${error.message}`);
    for (const s of data ?? []) {
      signalIds.set(`${s.opportunity_id}|${s.source_record_id}|${s.source_dataset}`, s.id);
      stats.signalsCreated++;
    }
  }

  /* ---------------------------------------------------------- signal links */
  const links: Record<string, unknown>[] = [];
  for (const { record: r } of items) {
    const oppId = oppIds.get(opportunityKey(r));
    const signalId = oppId ? signalIds.get(`${oppId}|${r.recordId}|${r.dataset}`) : null;
    if (!signalId) continue;
    const propertyId = resolveProperty(r);
    const projectId = projIds.get(projectRef(r)) ?? null;
    if (propertyId) links.push({
      signal_id: signalId, entity_type: "PROPERTY", entity_id: propertyId,
      relationship: "OCCURS_AT", match_basis: "permit address / authoritative identifier",
      confidence: "HIGH", link_method: "AUTOMATIC", source: sourceLabel, source_record: r.recordId,
    });
    if (projectId) links.push({
      signal_id: signalId, entity_type: "PROJECT", entity_id: projectId,
      relationship: "EVIDENCE_FOR", match_basis: "permit filing number",
      confidence: "HIGH", link_method: "AUTOMATIC", source: sourceLabel, source_record: r.recordId,
    });
    for (const p of r.participants) {
      const cid = companyIds.get(normalizeOrg(p.name) ?? "");
      if (!cid) continue;
      links.push({
        signal_id: signalId, entity_type: "COMPANY", entity_id: cid,
        relationship: "NAMES_COMPANY", match_basis: "named participant on permit record",
        confidence: "MEDIUM", link_method: "AUTOMATIC", source: sourceLabel, source_record: r.recordId,
      });
    }
  }
  const uniqueLinks = uniqBy(links, (l) => `${l.signal_id}|${l.entity_type}|${l.entity_id}|${l.relationship}`);
  if (uniqueLinks.length) {
    const { error } = await supabase.from("intel_signal_links").upsert(uniqueLinks, {
      onConflict: "signal_id,entity_type,entity_id,relationship", ignoreDuplicates: true,
    });
    if (error) throw new Error(`intel_signal_links upsert failed: ${error.message}`);
    stats.signalLinks += uniqueLinks.length;
  }

  /* ---------------------------------------------------------- participants */
  const participantRows = uniqBy(
    items.flatMap(({ record: r }) => {
      const oppId = oppIds.get(opportunityKey(r));
      if (!oppId) return [];
      return r.participants.map((p) => ({
        opportunity_id: oppId, role: p.role, name: p.name,
        normalized_name: normalizeOrg(p.name), source_field: p.sourceField,
        source: sourceLabel, confidence: p.confidence,
      })).filter((p) => p.normalized_name);
    }),
    (p) => `${p.opportunity_id}|${p.role}|${p.normalized_name}`,
  );
  if (participantRows.length) {
    const { error } = await supabase.from("opportunity_participants").upsert(participantRows, {
      onConflict: "opportunity_id,role,normalized_name", ignoreDuplicates: true,
    });
    if (error) throw new Error(`opportunity_participants upsert failed: ${error.message}`);
  }
}
