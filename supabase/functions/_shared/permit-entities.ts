/**
 * Phase 5D — permit records -> intel entity layer.
 *
 * Every relevant permit creates/matches the same three entities the Phase 5A
 * migration established, using only facts the source published:
 *
 *   PERMIT SIGNAL -> PROPERTY (real address / authoritative identifiers only)
 *                 -> PROJECT  (deduped by filing system + filing number)
 *                 -> COMPANY  (named participants only) -> project link
 *
 * Properties are classified for spatial eligibility (Amendment 1):
 *   READY       source supplied coordinates
 *   PENDING     no geometry, but authoritative identifier (BIN / Block+Lot / APN)
 *   UNAVAILABLE textual address only — never geocoded, never guessed
 */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import type { PermitRecord } from "./permit-adapters.ts";
import { normalizeOrg } from "./permit-classify.ts";

const normText = (t: string) =>
  t.toLowerCase().replace(/[^a-z0-9\s]+/g, " ").split(/\s+/).filter(Boolean).join("-");

const ROLE_MAP: Record<string, string> = {
  owner: "OWNER",
  architect: "ARCHITECT",
  engineer: "ENGINEER",
  contractor: "CONTRACTOR",
  developer: "DEVELOPER",
  applicant: "APPLICANT",
};

const COMPANY_TYPE: Record<string, string> = {
  owner: "owner",
  architect: "architect",
  engineer: "engineer",
  contractor: "contractor",
  developer: "developer",
  applicant: "filing-professional",
};

export function spatialEligibility(p: {
  latitude: number | null; longitude: number | null;
  bin: string | null; block: string | null; lot: string | null; apn: string | null;
}): "SPATIAL_MATCH_READY" | "SPATIAL_MATCH_PENDING" | "SPATIAL_MATCH_UNAVAILABLE" {
  if (p.latitude != null && p.longitude != null) return "SPATIAL_MATCH_READY";
  if (p.bin || p.apn || (p.block && p.lot)) return "SPATIAL_MATCH_PENDING";
  return "SPATIAL_MATCH_UNAVAILABLE";
}

export interface EntityResult {
  propertyId: string | null;
  projectId: string | null;
  companyIds: string[];
  propertyCreated: boolean;
  projectCreated: boolean;
  companiesCreated: number;
}

export async function upsertPermitEntities(
  supabase: SupabaseClient,
  r: PermitRecord,
  signalId: string | null,
  sourceLabel: string,
): Promise<EntityResult> {
  const out: EntityResult = {
    propertyId: null, projectId: null, companyIds: [],
    propertyCreated: false, projectCreated: false, companiesCreated: 0,
  };
  if (!r.address) return out; // no real address -> no property, ever

  /* -------------------------------------------------------------- property */
  const normalizedAddress = normText(`${r.address} ${r.city ?? ""} ${r.state ?? ""}`);
  const eligibility = spatialEligibility(r);

  // BIN is the strongest match key when present; otherwise normalized address.
  let existingProp = null as { id: string } | null;
  if (r.bin) {
    const { data } = await supabase.from("intel_properties").select("id").eq("bin", r.bin).maybeSingle();
    existingProp = data;
  }
  if (!existingProp) {
    const { data } = await supabase.from("intel_properties").select("id").eq("normalized_address", normalizedAddress).maybeSingle();
    existingProp = data;
  }

  if (existingProp) {
    out.propertyId = existingProp.id;
    // Fill gaps only — never overwrite existing facts with nulls.
    const patch: Record<string, unknown> = {};
    const current = await supabase.from("intel_properties")
      .select("latitude,longitude,bin,block,lot,parcel_apn,spatial_eligibility")
      .eq("id", existingProp.id).maybeSingle();
    const c = current.data ?? {};
    if (c.latitude == null && r.latitude != null) { patch.latitude = r.latitude; patch.longitude = r.longitude; }
    if (!c.bin && r.bin) patch.bin = r.bin;
    if (!c.block && r.block) { patch.block = r.block; }
    if (!c.lot && r.lot) { patch.lot = r.lot; }
    if (!c.parcel_apn && r.apn) patch.parcel_apn = r.apn;
    const upgraded = spatialEligibility({
      latitude: (patch.latitude as number | null) ?? c.latitude ?? null,
      longitude: (patch.longitude as number | null) ?? c.longitude ?? null,
      bin: (patch.bin as string) ?? c.bin ?? null,
      block: (patch.block as string) ?? c.block ?? null,
      lot: (patch.lot as string) ?? c.lot ?? null,
      apn: (patch.parcel_apn as string) ?? c.parcel_apn ?? null,
    });
    if (upgraded !== c.spatial_eligibility) patch.spatial_eligibility = upgraded;
    if (Object.keys(patch).length) {
      await supabase.from("intel_properties").update(patch).eq("id", existingProp.id);
    }
  } else {
    const { data } = await supabase.from("intel_properties").insert({
      normalized_address: normalizedAddress,
      source_address: r.address,
      street: r.address,
      city: r.city, state: r.state, country: "USA",
      latitude: r.latitude, longitude: r.longitude,
      bin: r.bin, block: r.block, lot: r.lot, parcel_apn: r.apn,
      spatial_eligibility: eligibility,
      source_confidence: "HIGH",
    }).select("id").single();
    out.propertyId = data?.id ?? null;
    out.propertyCreated = Boolean(data?.id);
  }

  /* --------------------------------------------------------------- project */
  // Cross-dataset dedupe: one Project per filing system + filing number. A job
  // seen in both NYC datasets resolves to the same Property via BIN/address.
  const externalRef = r.filingNumber
    ? `${r.filingSystem ?? r.sourceSlug}:${r.filingNumber}`
    : `${r.sourceSlug}:${r.recordId}`;
  const { data: existingProject } = await supabase.from("intel_projects")
    .select("id").eq("external_ref", externalRef).maybeSingle();
  if (existingProject) {
    out.projectId = existingProject.id;
  } else {
    const { data } = await supabase.from("intel_projects").insert({
      property_id: out.propertyId,
      name: `${r.permitType ?? "Permit"} — ${r.address}`,
      description: r.description,
      project_type: r.permitType,
      status: r.permitStatus,
      known_sf: r.squareFeet,
      known_construction_value: r.valuation, // permit construction value, NOT C4 revenue
      filing_date: r.filedDate,
      permit_applied_date: r.appliedDate,
      permit_issued_date: r.issuedDate,
      external_ref: externalRef,
      service_delivery_type: "PHYSICAL_CAPTURE",
      source_confidence: "HIGH",
    }).select("id").single();
    out.projectId = data?.id ?? null;
    out.projectCreated = Boolean(data?.id);
  }

  /* ------------------------------------------------------------- companies */
  for (const p of r.participants) {
    const normalized = normalizeOrg(p.name);
    if (!normalized) continue;
    let companyId: string | null = null;
    const { data: found } = await supabase.from("intel_companies")
      .select("id").eq("normalized_name", normalized).maybeSingle();
    if (found) companyId = found.id;
    else {
      const { data } = await supabase.from("intel_companies").insert({
        canonical_name: p.name, normalized_name: normalized,
        company_type: COMPANY_TYPE[p.role] ?? "other", source_confidence: "HIGH",
      }).select("id").single();
      companyId = data?.id ?? null;
      if (companyId) {
        out.companiesCreated++;
        await supabase.from("intel_company_aliases").insert({
          company_id: companyId, alias: p.name, normalized_alias: normText(p.name),
          source: sourceLabel, confidence: "HIGH",
        });
      }
    }
    if (!companyId) continue;
    out.companyIds.push(companyId);
    if (out.projectId) {
      await supabase.from("intel_project_companies").upsert({
        project_id: out.projectId, company_id: companyId,
        role: ROLE_MAP[p.role] ?? "PARTICIPANT",
        source: sourceLabel, source_field: p.sourceField, source_record: r.recordId,
        confidence: p.confidence, link_method: "AUTOMATIC", review_required: false,
      }, { onConflict: "project_id,company_id,role", ignoreDuplicates: true });
    }
  }

  /* --------------------------------------------------------- signal links */
  if (signalId) {
    const links: Record<string, unknown>[] = [];
    if (out.propertyId) links.push({
      signal_id: signalId, entity_type: "property", entity_id: out.propertyId,
      relationship: "OCCURS_AT", match_basis: "permit address / authoritative identifier",
      confidence: "HIGH", link_method: "AUTOMATIC", source: sourceLabel, source_record: r.recordId,
    });
    if (out.projectId) links.push({
      signal_id: signalId, entity_type: "project", entity_id: out.projectId,
      relationship: "EVIDENCE_FOR", match_basis: "permit filing number",
      confidence: "HIGH", link_method: "AUTOMATIC", source: sourceLabel, source_record: r.recordId,
    });
    for (const companyId of out.companyIds) links.push({
      signal_id: signalId, entity_type: "company", entity_id: companyId,
      relationship: "NAMES_COMPANY", match_basis: "named participant on permit record",
      confidence: "MEDIUM", link_method: "AUTOMATIC", source: sourceLabel, source_record: r.recordId,
    });
    for (const link of links) {
      await supabase.from("intel_signal_links").upsert(link, {
        onConflict: "signal_id,entity_type,entity_id,relationship", ignoreDuplicates: true,
      });
    }
  }

  return out;
}
