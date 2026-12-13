/**
 * Persistence for opportunities: dedupe-aware upsert, signal evidence, and
 * promotion to a lead. All reads/writes are staff-authenticated (RLS).
 */
import { supabase } from "@/integrations/supabase/client";
import { buildOpportunity, dedupeKey, type OpportunityInput } from "@/lib/opportunity";

export interface UpsertResult {
  id: string;
  action: "created" | "enriched";
  priority: string;
  reason: string;
}

const strongerPriority = (a: string | null, b: string) => {
  const rank: Record<string, number> = { LOW: 1, MEDIUM: 2, HIGH: 3 };
  return (rank[b] ?? 0) > (rank[a ?? ""] ?? 0) ? b : (a ?? b);
};

/**
 * Creates an opportunity, or enriches the existing one when the same company /
 * property / permit is seen again. A second signal never blindly duplicates.
 */
/** Unsent states whose copy may be regenerated. Everything else is a C4 decision. */
export const DRAFT_EDITABLE = new Set(["NOT_RESEARCHED", "RESEARCHED", "CONTACT_FOUND", "DRAFT_READY", "NEEDS_REVIEW"]);

export async function upsertOpportunity(input: OpportunityInput): Promise<UpsertResult> {
  const key = dedupeKey(input);
  const built = buildOpportunity(input, key);

  const { data: existing } = await supabase
    .from("opportunities")
    .select("id,priority,priority_score,signal_count,square_feet,email,contact_name,contact_title,company,phone,contact_source,trigger,trigger_date,source_url,potential_value_low,outreach_status")
    .eq("dedupe_key", key)
    .maybeSingle();

  const title = input.propertyName || input.address || input.company;

  const record = {
    title,
    kind: built.kind,
    stage: "DISCOVERED",
    company: input.company,
    organization_type: input.organizationType ?? null,
    website: input.website ?? null,
    property_name: input.propertyName ?? null,
    address: input.address ?? null,
    city: input.city ?? null,
    state: input.state ?? null,
    country: input.country ?? null,
    contact_name: input.contactName ?? null,
    contact_title: input.contactTitle ?? null,
    contact_role_match: built.role,
    email: input.email ?? null,
    phone: input.phone ?? null,
    contact_source: input.source ?? null,
    source: input.source ?? null,
    source_url: input.sourceUrl ?? null,
    trigger: input.trigger ?? null,
    trigger_slug: built.match.trigger?.slug ?? null,
    trigger_date: input.triggerDate ?? null,
    detected_project_type: built.match.projectType,
    recommended_service: built.match.services[0] ?? null,
    recommended_services: built.match.services,
    recommended_equipment: built.match.equipment,
    square_feet: input.squareFeet ?? null,
    acres: input.acres ?? null,
    potential_value_low: built.value.low,
    potential_value_high: built.value.high,
    potential_value_basis: built.value.basis,
    pricing_mode: built.value.pricingMode,
    coverage_market: built.coverage.market,
    coverage_status: built.coverage.status,
    confidence: built.score.confidence,
    priority: built.score.priority,
    priority_score: built.score.score,
    priority_reasons: built.score.reasons,
    estimated_value: built.value.high,
    outreach_subject: built.draft.subject,
    outreach_body: built.draft.body,
    outreach_landing_page: `/${built.draft.landing}`,
    outreach_url: built.draft.url,
    campaign_slug: built.draft.landing,
    utm_content: key,
    existing_client: Boolean(input.existingClient),
    is_demo: Boolean(input.isDemo),
    dedupe_key: key,
    notes: input.notes ?? null,
    detail: input.trigger ?? null,
    last_activity_at: new Date().toISOString(),
  };

  let id: string;
  let action: UpsertResult["action"];
  let reason: string;

  if (existing) {
    // Enrich: keep the stronger priority, fill gaps, count the extra signal.
    const patch: Record<string, unknown> = {
      signal_count: (existing.signal_count ?? 1) + 1,
      last_activity_at: record.last_activity_at,
      priority: strongerPriority(existing.priority, built.score.priority),
    };
    for (const [k, v] of Object.entries(record)) {
      if (v === null || v === undefined) continue;
      if (["signal_count", "priority", "dedupe_key", "stage", "is_demo"].includes(k)) continue;
      if (["email", "contact_name", "contact_title", "phone", "contact_source"].includes(k)
        && (existing.email || (!DRAFT_EDITABLE.has(existing.outreach_status) && existing.outreach_status !== "APPROVED"))) continue;
      const current = (existing as Record<string, unknown>)[k];
      // Never overwrite a known value with a weaker one; fill unknowns and always
      // refresh derived fields.
      const derived = [
        "recommended_service", "recommended_services", "recommended_equipment", "priority_score",
        "priority_reasons", "confidence", "coverage_market", "coverage_status", "potential_value_low",
        "potential_value_high", "potential_value_basis", "pricing_mode", "contact_role_match",
        "outreach_subject", "outreach_body", "outreach_landing_page", "outreach_url", "utm_content",
        "last_activity_at", "trigger", "trigger_slug", "trigger_date", "source", "source_url", "title",
      ].includes(k);
      const copy = ["outreach_subject", "outreach_body", "outreach_landing_page", "outreach_url", "utm_content", "outreach_status"].includes(k);
      if (copy && !DRAFT_EDITABLE.has(String(existing.outreach_status ?? ""))) continue;
      if (derived || current == null || current === "") patch[k] = v;
    }
    const { error } = await supabase
      .from("opportunities")
      .update(patch as Partial<typeof record>)
      .eq("id", existing.id).eq("outreach_status", existing.outreach_status);
    if (error) throw error;
    id = existing.id;
    action = "enriched";
    reason = `Linked to the existing opportunity (${key}) — signal ${(existing.signal_count ?? 1) + 1}.`;
  } else {
    const { data, error } = await supabase.from("opportunities").insert(record).select("id").single();
    if (error) throw error;
    id = data.id;
    action = "created";
    reason = `New opportunity (${key}).`;
  }

  await supabase.from("opportunity_signals").insert({
    opportunity_id: id,
    source: input.source ?? "Manual entry",
    source_url: input.sourceUrl ?? null,
    source_record_id: input.sourceRecordId ?? null,
    trigger: input.trigger ?? null,
    trigger_slug: built.match.trigger?.slug ?? null,
    trigger_date: input.triggerDate ?? null,
    summary: built.match.reasons.join(" ") || null,
    metadata: { square_feet: input.squareFeet ?? null, acres: input.acres ?? null, notes: input.notes ?? null },
    is_demo: Boolean(input.isDemo),
  });

  return { id, action, priority: built.score.priority, reason };
}

/**
 * Runs classification, scoring and drafting over records that arrived raw from an
 * ingestion source (n8n / webhook) and have not been researched yet.
 */
export async function processNewSignals(ids?: string[]): Promise<{ processed: number }> {
  const columns =
    "id,company,organization_type,website,property_name,address,city,state,country,contact_name,contact_title,email,phone,source,source_url,trigger,trigger_date,square_feet,acres,notes,existing_client,is_demo,kind,permit_relevance,permit_valuation,outreach_status";
  // Chunked so neither a large id list nor the 1,000-row response cap truncates work.
  const data: any[] = [];
  if (ids && ids.length) {
    for (let i = 0; i < ids.length; i += 100) {
      const { data: part } = await supabase.from("opportunities").select(columns).in("id", ids.slice(i, i + 100));
      data.push(...(part ?? []));
    }
  } else {
    for (let from = 0; ; from += 500) {
      const { data: part } = await supabase
        .from("opportunities")
        .select(columns)
        .eq("outreach_status", "NOT_RESEARCHED")
        .order("id")
        .range(from, from + 499);
      data.push(...(part ?? []));
      if (!part || part.length < 500) break;
    }
  }

  let processed = 0;
  for (const r of data) {
    const input: OpportunityInput = {
      kind: r.kind === "ACCOUNT" ? "ACCOUNT" : "PROJECT",
      company: r.company ?? "",
      organizationType: (r.organization_type ?? null) as OpportunityInput["organizationType"],
      website: r.website,
      propertyName: r.property_name,
      address: r.address,
      city: r.city,
      state: r.state,
      country: r.country,
      contactName: r.contact_name,
      contactTitle: r.contact_title,
      email: r.email,
      phone: r.phone,
      source: r.source,
      sourceUrl: r.source_url,
      trigger: r.trigger,
      triggerDate: r.trigger_date,
      squareFeet: r.square_feet == null ? null : Number(r.square_feet),
      acres: r.acres == null ? null : Number(r.acres),
      notes: r.notes,
      existingClient: r.existing_client,
      isDemo: r.is_demo,
      permitRelevance: (r.permit_relevance as "HIGH" | "MEDIUM" | "LOW" | null) ?? null,
      permitValuation: r.permit_valuation == null ? null : Number(r.permit_valuation),
    };
    const built = buildOpportunity(input, r.id);
    // Classification refreshes always; copy and status change only where C4 has
    // not already decided. Approved/sent/rejected records keep their message
    // and status exactly — a new version is offered separately instead.
    const status = String(r.outreach_status ?? "NOT_RESEARCHED");
    const editable = DRAFT_EDITABLE.has(status);
    const copyFields = editable
      ? {
          outreach_subject: built.draft.subject,
          outreach_body: built.draft.body,
          outreach_landing_page: `/${built.draft.landing}`,
          outreach_url: built.draft.url,
          campaign_slug: built.draft.landing,
          // Request the same database rules as ingestion. A draft is never a decision.
          outreach_status: "NOT_RESEARCHED",
          status_change_source: "SCAN_RULES",
        }
      : {};
    const { data: updated, error } = await supabase
      .from("opportunities")
      .update({
        ...copyFields,
        kind: built.kind,
        trigger_slug: built.match.trigger?.slug ?? null,
        detected_project_type: built.match.projectType,
        recommended_service: built.match.services[0] ?? null,
        recommended_services: built.match.services,
        recommended_equipment: built.match.equipment,
        potential_value_low: built.value.low,
        potential_value_high: built.value.high,
        potential_value_basis: built.value.basis,
        pricing_mode: built.value.pricingMode,
        estimated_value: built.value.high,
        coverage_market: built.coverage.market,
        coverage_status: built.coverage.status,
        confidence: built.score.confidence,
        priority: built.score.priority,
        priority_score: built.score.score,
        priority_reasons: built.score.reasons,
        contact_role_match: built.role,
        last_activity_at: new Date().toISOString(),
      })
      .eq("id", r.id).eq("outreach_status", status).select("id").maybeSingle();
    if (error) throw error;
    if (updated) processed++;
  }
  return { processed };
}

/** Promote to a lead without duplicating the opportunity data. */
export async function promoteToLead(opportunityId: string) {
  const { data: o, error } = await supabase.from("opportunities").select("*").eq("id", opportunityId).single();
  if (error) throw error;
  if (o.promoted_lead_id) return o.promoted_lead_id as string;

  const stamp = new Date();
  const reference = `C4-${String(stamp.getFullYear()).slice(2)}${String(stamp.getMonth() + 1).padStart(2, "0")}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

  const { data: lead, error: leadError } = await supabase
    .from("leads")
    .insert({
      reference,
      status: "QUALIFIED",
      client_name: o.contact_name,
      company_name: o.company,
      email: o.email,
      phone: o.phone,
      project_type: o.detected_project_type,
      deliverables: [],
      size_value: o.square_feet ?? o.acres,
      size_unit: o.square_feet ? "sf" : o.acres ? "acres" : null,
      size_unknown: o.square_feet == null && o.acres == null,
      address: o.address,
      city: o.city,
      state: o.state,
      country: o.country,
      recommended_equipment: o.recommended_equipment,
      recommended_method: o.recommended_service,
      estimate_low: o.potential_value_low,
      estimate_high: o.potential_value_high,
      location_review_required: o.coverage_status === "REVIEW_REQUIRED",
      lead_source: "Outbound opportunity",
      campaign: o.campaign_slug,
      campaign_slug: o.campaign_slug,
      utm_source: "outbound",
      utm_medium: "email",
      utm_campaign: o.campaign_slug,
      utm_content: o.utm_content,
      existing_client: o.existing_client,
      priority: o.priority,
      priority_score: o.priority_score,
      priority_reasons: o.priority_reasons,
      notes: [o.notes, o.trigger ? `Trigger: ${o.trigger}` : null].filter(Boolean).join("\n") || null,
    })
    .select("id")
    .single();
  if (leadError) throw leadError;

  await supabase
    .from("opportunities")
    .update({
      promoted_lead_id: lead.id,
      promoted_at: stamp.toISOString(),
      outreach_status: "CONVERTED",
      stage: "PROMOTED",
      lead_id: lead.id,
      last_activity_at: stamp.toISOString(),
    })
    .eq("id", opportunityId);

  return lead.id as string;
}
