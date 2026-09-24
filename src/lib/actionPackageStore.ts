/**
 * Persistence for Action Packages, deterministic drafts and outcomes.
 *
 * Qualification and pricing run with no AI. Draft generation is deterministic
 * template assembly, so it is free — but it still happens one record, one
 * selection or one bounded batch at a time, never across the whole database.
 */
import { supabase } from "@/integrations/supabase/client";
import {
  buildActionPackage,
  type ActionPackage,
  type PackageContact,
  type PackageContext,
} from "@/lib/actionPackage";
import type { OpportunityInput } from "@/lib/opportunity";
import type { Deliverable } from "@/lib/captureRecommendation";

export const BATCH_LIMIT = 50;

type Row = Record<string, any>;

export interface GenerationStats {
  examined: number;
  actionable: number;
  needsReview: number;
  notActionable: number;
  priceReady: number;
  needsInformation: number;
  manualReview: number;
  withContact: number;
  withoutContact: number;
  draftsGenerated: number;
  aiRequests: number;
  aiCostUsd: number;
  outdatedFlagged: number;
  errors: string[];
}

export const emptyStats = (): GenerationStats => ({
  examined: 0,
  actionable: 0,
  needsReview: 0,
  notActionable: 0,
  priceReady: 0,
  needsInformation: 0,
  manualReview: 0,
  withContact: 0,
  withoutContact: 0,
  draftsGenerated: 0,
  aiRequests: 0,
  aiCostUsd: 0,
  outdatedFlagged: 0,
  errors: [],
});

const MARKET_LABELS: Record<string, string> = {
  "Washington DC": "the DC area",
  "Montgomery County MD": "the DC area",
  "Prince George's County MD": "the DC area",
  "Fairfax County VA": "the DC area",
  "New York City": "New York City",
  Miami: "South Florida",
  Houston: "the Houston area",
  "Los Angeles": "the Los Angeles area",
  Atlanta: "the Atlanta area",
};

const opportunityInput = (o: Row): OpportunityInput => ({
  kind: o.kind === "ACCOUNT" ? "ACCOUNT" : undefined,
  company: o.company ?? "",
  organizationType: o.organization_type ?? null,
  website: o.website,
  propertyName: o.property_name,
  address: o.address,
  city: o.city,
  state: o.state,
  country: o.country,
  contactName: o.contact_name,
  contactTitle: o.contact_title,
  email: o.email,
  phone: o.phone,
  source: o.source,
  sourceUrl: o.source_url,
  sourceRecordId: o.source_record_id,
  trigger: o.trigger ?? o.detail,
  triggerDate: o.trigger_date ?? o.permit_issued_date ?? o.permit_filed_date ?? o.permit_applied_date,
  squareFeet: o.square_feet == null ? null : Number(o.square_feet),
  acres: o.acres == null ? null : Number(o.acres),
  notes: o.notes,
  existingClient: Boolean(o.existing_client),
  isDemo: Boolean(o.is_demo),
  permitRelevance: (o.permit_relevance as OpportunityInput["permitRelevance"]) ?? null,
  permitValuation: o.permit_valuation == null ? null : Number(o.permit_valuation),
});

/** Builds the full evidence context for one opportunity from stored records only. */
export async function opportunityContext(o: Row): Promise<PackageContext> {
  const [property, contacts, compound] = await Promise.all([
    o.intel_property_id
      ? supabase
          .from("intel_properties")
          .select("territory_rule_result,territory_capture_tier,territory_distance_miles,building_sf,lot_acres")
          .eq("id", o.intel_property_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    o.intel_company_id
      ? supabase
          .from("intel_contacts")
          .select("id,full_name,title,email,phone,source,source_url,confidence")
          .eq("company_id", o.intel_company_id)
      : Promise.resolve({ data: [] }),
    o.intel_project_id
      ? supabase.from("compound_evidence").select("compound_type").eq("project_id", o.intel_project_id)
      : Promise.resolve({ data: [] }),
  ]);

  const prop = (property as any).data as Row | null;
  const contactRows = ((contacts as any).data ?? []) as Row[];
  const compoundRows = ((compound as any).data ?? []) as Row[];

  const packageContacts: PackageContact[] = contactRows
    .filter((c) => c.full_name || c.email)
    .map((c) => ({
      id: c.id,
      name: c.full_name ?? null,
      title: c.title ?? null,
      email: c.email ?? null,
      phone: c.phone ?? null,
      company: o.company ?? null,
      source: c.source ?? null,
      sourceUrl: c.source_url ?? null,
      confidence: c.confidence ?? null,
    }));

  // A contact retained on the opportunity record itself is evidence too.
  if (o.contact_name || o.email || o.phone) {
    packageContacts.unshift({
      id: null,
      name: o.contact_name ?? null,
      title: o.contact_title ?? null,
      email: o.email ?? null,
      phone: o.phone ?? null,
      company: o.company ?? null,
      source: o.contact_source ?? o.source ?? null,
      sourceUrl: o.source_url ?? null,
      confidence: o.confidence ?? null,
    });
  }

  const input = opportunityInput(o);
  // Only source-published building size is used; nothing is estimated.
  if (input.squareFeet == null && prop?.building_sf != null) input.squareFeet = Number(prop.building_sf);
  if (input.squareFeet == null && input.acres == null && prop?.lot_acres != null) input.acres = Number(prop.lot_acres);

  return {
    subjectType: "OPPORTUNITY",
    subjectId: o.id,
    input,
    inbound: false,
    contacts: packageContacts,
    territory: prop
      ? {
          result: prop.territory_rule_result ?? null,
          tier: prop.territory_capture_tier ?? null,
          distanceMiles: prop.territory_distance_miles == null ? null : Number(prop.territory_distance_miles),
        }
      : null,
    compound: { types: [...new Set(compoundRows.map((c) => c.compound_type))], count: compoundRows.length },
    deadline: o.response_deadline ?? null,
    signalCount: o.signal_count ?? 1,
    outreachStatus: o.outreach_status ?? null,
    funnelStage: o.funnel_stage ?? null,
    propertyId: o.intel_property_id ?? null,
    projectId: o.intel_project_id ?? null,
    companyId: o.intel_company_id ?? null,
    marketLabel: MARKET_LABELS[o.source_market ?? ""] ?? null,
  };
}

/** Inbound lead context — the customer supplied the scope themselves. */
export function leadContext(l: Row): PackageContext {
  return {
    subjectType: "LEAD",
    subjectId: l.id,
    input: {
      company: l.company_name ?? l.client_name ?? "",
      organizationType: null,
      propertyName: null,
      address: l.address,
      city: l.city,
      state: l.state,
      country: l.country,
      contactName: l.client_name,
      contactTitle: null,
      email: l.email,
      phone: l.phone,
      source: l.lead_source ?? "Inbound request",
      sourceUrl: null,
      trigger: [l.project_type, ...(l.deliverables ?? [])].filter(Boolean).join(" "),
      triggerDate: l.created_at,
      squareFeet: l.size_unit === "sf" && l.size_value != null ? Number(l.size_value) : null,
      acres: l.size_unit === "acres" && l.size_value != null ? Number(l.size_value) : null,
      notes: l.notes,
      existingClient: Boolean(l.existing_client),
      isDemo: false,
    },
    requestedDeliverables: (l.deliverables ?? []) as Deliverable[],
    projectTypeOverride: l.project_type ?? null,
    hasExistingData: l.has_existing_data ?? null,
    existingFormats: l.existing_formats ?? [],
    inbound: true,
    contacts: [],
    territory: null,
    compound: { types: [], count: 0 },
    deadline: l.target_date ?? null,
    signalCount: 1,
    funnelStage: l.funnel_stage ?? null,
    marketLabel: null,
  };
}

const subjectKey = (pkg: ActionPackage) => (pkg.subjectType === "OPPORTUNITY" ? "opportunity_id" : "lead_id");
const subjectTable = (pkg: ActionPackage) => (pkg.subjectType === "OPPORTUNITY" ? "opportunities" : "leads");

/**
 * Stores a package (new version when the evidence changed) and, when the record
 * is actionable with a recipient, a deterministic draft version.
 * Never overwrites a C4-edited or approved draft.
 */
export async function savePackage(
  pkg: ActionPackage,
  opts: { regenerateDraft?: boolean; isTest?: boolean } = {},
): Promise<{ packageId: string; draftId: string | null; created: boolean; draftCreated: boolean }> {
  const key = subjectKey(pkg);

  const { data: current } = await supabase
    .from("action_packages")
    .select("id,version,evidence_fingerprint")
    .eq(key, pkg.subjectId)
    .eq("is_current", true)
    .maybeSingle();

  const cur = current as Row | null;
  const unchanged = cur?.evidence_fingerprint === pkg.fingerprint;
  let packageId = cur?.id ?? "";
  let created = false;

  const payload: Row = {
    [key]: pkg.subjectId,
    actionability: pkg.actionability,
    actionability_reasons: pkg.actionabilityReasons,
    why_it_matters: pkg.whyItMatters,
    evidence: pkg.evidence as unknown as Row,
    package: pkg as unknown as Row,
    service_match: pkg.service.services,
    capture_method: pkg.service.captureMethod,
    service_delivery: pkg.service.delivery,
    territory_result: pkg.territory.result,
    territory_tier: pkg.territory.tier,
    territory_distance_miles: pkg.territory.distanceMiles,
    pricing_status: pkg.pricing.status,
    pricing: pkg.pricing as unknown as Row,
    pricing_missing: pkg.pricing.missing,
    recipient: (pkg.recipient ?? { status: "NONE" }) as unknown as Row,
    next_action: pkg.nextAction.action,
    next_action_reason: pkg.nextAction.reason,
    action_timing: pkg.timing.timing,
    deadline_date: pkg.timing.deadline,
    evidence_fingerprint: pkg.fingerprint,
    outdated: false,
    outdated_reasons: [],
    is_test: Boolean(opts.isTest),
    is_current: true,
  };

  if (cur && unchanged) {
    await supabase.from("action_packages").update(payload as never).eq("id", cur.id);
  } else {
    if (cur) await supabase.from("action_packages").update({ is_current: false }).eq("id", cur.id);
    const { data, error } = await supabase
      .from("action_packages")
      .insert({ ...payload, version: (cur?.version ?? 0) + 1 } as never)
      .select("id")
      .single();
    if (error) throw error;
    packageId = (data as Row).id;
    created = true;
  }

  // ---- deterministic draft ----
  let draftId: string | null = null;
  let draftCreated = false;
  const { data: draftRow } = await supabase
    .from("outreach_drafts")
    .select("id,version,status,edited_by_c4,body")
    .eq(key, pkg.subjectId)
    .eq("is_current", true)
    .maybeSingle();
  const existingDraft = draftRow as Row | null;
  const locked = existingDraft && (existingDraft.edited_by_c4 || ["APPROVED", "READY_TO_SEND"].includes(existingDraft.status));

  if (pkg.draft && (!existingDraft || opts.regenerateDraft) && !(locked && !opts.regenerateDraft)) {
    if (existingDraft) await supabase.from("outreach_drafts").update({ is_current: false }).eq("id", existingDraft.id);
    const { data, error } = await supabase
      .from("outreach_drafts")
      .insert({
        action_package_id: packageId,
        [key]: pkg.subjectId,
        version: (existingDraft?.version ?? 0) + 1,
        is_current: true,
        generator: "DETERMINISTIC_TEMPLATE",
        template_family: pkg.draft.family,
        template_version: pkg.draft.templateVersion,
        action_package_version: (cur?.version ?? 0) + 1,
        recipient_contact_id: pkg.recipient?.id ?? null,
        recipient_name: pkg.recipient?.name ?? null,
        recipient_role: pkg.recipient?.title ?? null,
        recipient_email: pkg.recipient?.email ?? null,
        subject: pkg.draft.subject,
        body: pkg.draft.body,
        evidence_snapshot: pkg.evidence as unknown as Row,
        pricing_snapshot: pkg.pricing as unknown as Row,
        status: "DRAFT_READY",
        contains_pricing: false,
        is_test: Boolean(opts.isTest),
      } as never)
      .select("id")
      .single();
    if (error) throw error;
    draftId = (data as Row).id;
    draftCreated = true;
  } else if (existingDraft) {
    draftId = existingDraft.id;
  }

  const { data: liveDraft } = await supabase
    .from("outreach_drafts")
    .select("status")
    .eq(key, pkg.subjectId)
    .eq("is_current", true)
    .maybeSingle();

  await supabase
    .from(subjectTable(pkg) as "opportunities")
    .update({
      actionability: pkg.actionability,
      actionability_reasons: pkg.actionabilityReasons,
      action_package_id: packageId,
      action_package_outdated: false,
      next_action: pkg.nextAction.action,
      next_action_reason: pkg.nextAction.reason,
      action_timing: pkg.timing.timing,
      action_deadline: pkg.timing.deadline,
      pricing_status: pkg.pricing.status,
      draft_status: (liveDraft as Row | null)?.status ?? null,
      last_activity_at: new Date().toISOString(),
    } as never)
    .eq("id", pkg.subjectId);

  return { packageId, draftId, created, draftCreated };
}

const tally = (stats: GenerationStats, pkg: ActionPackage) => {
  stats.examined++;
  if (pkg.actionability === "ACTIONABLE") stats.actionable++;
  else if (pkg.actionability === "NEEDS_REVIEW") stats.needsReview++;
  else stats.notActionable++;
  if (pkg.pricing.status === "PRICE_READY") stats.priceReady++;
  else if (pkg.pricing.status === "NEEDS_INFORMATION") stats.needsInformation++;
  else stats.manualReview++;
  if (pkg.recipient) stats.withContact++;
  else stats.withoutContact++;
};

/** One opportunity. */
export async function generateForOpportunity(id: string, opts: { regenerateDraft?: boolean } = {}) {
  const { data, error } = await supabase.from("opportunities").select("*").eq("id", id).single();
  if (error) throw error;
  const ctx = await opportunityContext(data as Row);
  const { data: draft } = await supabase
    .from("outreach_drafts")
    .select("status")
    .eq("opportunity_id", id)
    .eq("is_current", true)
    .maybeSingle();
  const pkg = buildActionPackage(ctx, {
    draftStatus: (draft as Row | null)?.status ?? null,
    proposalState: (data as Row).proposal_state ?? null,
  });
  const saved = await savePackage(pkg, opts);
  return { pkg, saved };
}

/** One lead. */
export async function generateForLead(id: string, opts: { regenerateDraft?: boolean } = {}) {
  const { data, error } = await supabase.from("leads").select("*").eq("id", id).single();
  if (error) throw error;
  const ctx = leadContext(data as Row);
  const { data: draft } = await supabase
    .from("outreach_drafts")
    .select("status")
    .eq("lead_id", id)
    .eq("is_current", true)
    .maybeSingle();
  const pkg = buildActionPackage(ctx, {
    draftStatus: (draft as Row | null)?.status ?? null,
    proposalState: (data as Row).proposal_state ?? null,
  });
  const saved = await savePackage(pkg, opts);
  return { pkg, saved };
}

/**
 * Bounded batch. Qualification + pricing for every record in the batch; drafts
 * only for actionable records with a retained recipient. AI requests: zero.
 */
export async function qualifyBatch(opts: {
  limit?: number;
  onlyUnqualified?: boolean;
  generateDrafts?: boolean;
  ids?: string[];
} = {}): Promise<GenerationStats> {
  const limit = Math.min(Math.max(opts.limit ?? 25, 1), BATCH_LIMIT);
  const stats = emptyStats();

  let query = supabase.from("opportunities").select("*").order("last_activity_at", { ascending: false }).limit(limit);
  if (opts.ids?.length) query = supabase.from("opportunities").select("*").in("id", opts.ids).limit(limit);
  else if (opts.onlyUnqualified) query = query.is("actionability", null).neq("outreach_status", "NOT_INTERESTED");

  const { data, error } = await query;
  if (error) throw error;

  for (const row of (data ?? []) as Row[]) {
    try {
      const ctx = await opportunityContext(row);
      const pkg = buildActionPackage(ctx, {
        proposalState: row.proposal_state ?? null,
        generateDraft: opts.generateDrafts !== false,
      });
      tally(stats, pkg);
      const saved = await savePackage(pkg);
      if (saved.draftCreated) stats.draftsGenerated++;
    } catch (e) {
      stats.errors.push(`${row.id}: ${(e as Error).message}`);
    }
  }
  return stats;
}

/**
 * Stale detection: re-derives the fingerprint and flags divergence instead of
 * silently replacing the stored package or draft.
 */
export async function detectOutdated(limit = 200): Promise<{ checked: number; outdated: number }> {
  // Keyset pages over every current package (previously: the same first 200 each time).
  const data: Row[] = [];
  let after = "00000000-0000-0000-0000-000000000000";
  for (;;) {
    const { data: page } = await supabase
      .from("action_packages")
      .select("id,opportunity_id,lead_id,evidence_fingerprint")
      .eq("is_current", true)
      .eq("outdated", false)
      .gt("id", after)
      .order("id")
      .limit(limit);
    const rows = (page ?? []) as Row[];
    data.push(...rows);
    if (rows.length < limit) break;
    after = rows[rows.length - 1].id;
  }

  let outdated = 0;
  let checked = 0;
  for (const row of data) {
    const isOpportunity = Boolean(row.opportunity_id);
    const table = isOpportunity ? "opportunities" : "leads";
    const subjectId = row.opportunity_id ?? row.lead_id;
    if (!subjectId) continue;
    checked++;
    const { data: subject } = await supabase.from(table).select("*").eq("id", subjectId).maybeSingle();
    if (!subject) continue;
    const ctx = isOpportunity
      ? await opportunityContext(subject as Row)
      : await leadContext(subject as Row);
    const pkg = buildActionPackage(ctx, { generateDraft: false });
    if (pkg.fingerprint !== row.evidence_fingerprint) {
      outdated++;
      await supabase
        .from("action_packages")
        .update({
          outdated: true,
          outdated_reasons: ["Material evidence changed since this package was generated — review changes before regenerating."],
        })
        .eq("id", row.id);
      // The stored draft is deliberately left untouched — C4 review is never overwritten.
      await supabase.from(table).update({ action_package_outdated: true } as never).eq("id", subjectId);
    }
  }
  return { checked, outdated };
}

/* ------------------------------------------------------------------ outcomes */

export const FUNNEL_STAGES = [
  "DISCOVERED",
  "ACTIONABLE",
  "DRAFTED",
  "APPROVED",
  "CONTACTED",
  "REPLIED",
  "CALL",
  "PROPOSAL",
  "WON",
  "LOST",
] as const;

export const LOST_REASONS = [
  "NO_RESPONSE",
  "PRICE",
  "TIMING",
  "COMPETITOR",
  "EXISTING_PROVIDER",
  "PROJECT_CANCELLED",
  "NOT_RELEVANT",
  "COULD_NOT_CONTACT",
  "OTHER",
] as const;

export async function recordOutcome(args: {
  subjectType: "OPPORTUNITY" | "LEAD";
  subjectId: string;
  stage: (typeof FUNNEL_STAGES)[number];
  lostReason?: string | null;
  revenue?: number | null;
  notes?: string | null;
  isTest?: boolean;
}) {
  const key = args.subjectType === "OPPORTUNITY" ? "opportunity_id" : "lead_id";
  const table = args.subjectType === "OPPORTUNITY" ? "opportunities" : "leads";

  // Attribution is frozen as it exists now, so later evidence cannot claim credit.
  const { data: subject } = await supabase.from(table as "opportunities").select("*").eq("id", args.subjectId).single();
  const s = (subject ?? {}) as Row;
  const attribution = {
    source: s.source ?? s.lead_source ?? null,
    source_market: s.source_market ?? null,
    service: s.recommended_service ?? s.recommended_method ?? null,
    evidence_type: s.permit_relevance ? "PERMIT" : s.notice_id ? "FEDERAL_NOTICE" : "INBOUND",
    priority: s.priority ?? null,
    actionability: s.actionability ?? null,
    captured_at: new Date().toISOString(),
  };

  const { error } = await supabase.from("opportunity_outcomes").insert({
    [key]: args.subjectId,
    stage: args.stage,
    lost_reason: args.lostReason ?? null,
    revenue: args.revenue ?? null,
    notes: args.notes ?? null,
    attribution,
    is_test: Boolean(args.isTest),
  } as never);
  if (error) throw error;

  await supabase
    .from(table as "opportunities")
    .update({
      funnel_stage: args.stage,
      funnel_updated_at: new Date().toISOString(),
      lost_reason: args.stage === "LOST" ? args.lostReason ?? null : null,
      won_revenue: args.stage === "WON" ? args.revenue ?? null : (s.won_revenue ?? null),
      last_activity_at: new Date().toISOString(),
    } as never)
    .eq("id", args.subjectId);
}
