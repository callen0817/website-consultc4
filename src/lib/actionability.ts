/**
 * Deterministic actionability gate (Phase 5F).
 *
 * No AI, no composite numerical score. Each record is classified from retained
 * evidence only, and every decision carries a plain-language reason.
 */
import type { ServiceMatch } from "@/lib/opportunity";

export type Actionability = "ACTIONABLE" | "NEEDS_REVIEW" | "NOT_ACTIONABLE";

export interface ActionabilityFacts {
  /** Evidence is a demo / test record. */
  isDemo?: boolean;
  /** Source relevance classification where the source publishes one. */
  relevance?: string | null;
  permitRelevance?: "HIGH" | "MEDIUM" | "LOW" | null;
  company?: string | null;
  contactName?: string | null;
  email?: string | null;
  phone?: string | null;
  /** Most recent evidence date (permit filing, notice, lead submission). */
  evidenceDate?: string | null;
  signalCount?: number;
  priority?: string | null;
  /** Territory rule outcome from the property record, when evaluated. */
  territoryResult?: string | null;
  /** True when the service match can be delivered without site capture. */
  remoteServiceable?: boolean;
  /** Inbound leads asked C4 to contact them. */
  inbound?: boolean;
  outreachStatus?: string | null;
  /** Closed / rejected records never re-enter the queue. */
  funnelStage?: string | null;
}

export interface ActionabilityResult {
  actionability: Actionability;
  reasons: string[];
  freshnessDays: number | null;
  contactable: boolean;
}

export const FRESH_DAYS = 180;
export const STALE_DAYS = 365;

const daysSince = (date?: string | null): number | null => {
  if (!date) return null;
  const t = new Date(date).getTime();
  if (Number.isNaN(t)) return null;
  return Math.floor((Date.now() - t) / 86_400_000);
};

/** Services that need no site visit can be pursued anywhere. */
export const isRemoteServiceable = (services: string[]) =>
  services.some((s) => /existing point cloud|bim production|scan-to-bim|scan-to-cad|bim|cad/i.test(s)) &&
  services.some((s) => /existing point cloud|bim production/i.test(s));

export function classifyActionability(facts: ActionabilityFacts, match: ServiceMatch): ActionabilityResult {
  const reasons: string[] = [];
  const freshnessDays = daysSince(facts.evidenceDate);
  const contactable = Boolean(facts.email || facts.phone || facts.contactName);

  const stop = (reason: string): ActionabilityResult => {
    reasons.push(reason);
    return { actionability: "NOT_ACTIONABLE", reasons, freshnessDays, contactable };
  };

  if (facts.isDemo) return stop("Demo / test record — excluded from the working queue.");
  if ((facts.relevance ?? "").toUpperCase() === "IRRELEVANT")
    return stop("Source classified this record as not relevant to C4 services.");
  if (["NOT_INTERESTED", "CONVERTED"].includes(facts.outreachStatus ?? ""))
    return stop(`Already closed out — outreach status ${facts.outreachStatus}.`);
  if (["WON", "LOST"].includes(facts.funnelStage ?? ""))
    return stop(`Funnel closed — ${facts.funnelStage}.`);
  if (match.services.length === 0)
    return stop("No C4 service match could be derived from the retained evidence.");
  if (freshnessDays != null && freshnessDays > STALE_DAYS)
    return stop(`Evidence is ${freshnessDays} days old — beyond the ${STALE_DAYS}-day working window.`);
  if (facts.permitRelevance === "LOW" && !match.strong)
    return stop("Permit scope reads as minor work and no strong service match supports outreach.");

  // Positive evidence
  if (match.trigger) reasons.push(`Service match: ${match.triggerLabel} → ${match.services.slice(0, 3).join(", ")}.`);
  else reasons.push(`Service match derived from organisation type: ${match.services.slice(0, 3).join(", ")}.`);
  if (facts.permitRelevance) reasons.push(`Source relevance classified ${facts.permitRelevance}.`);
  if (freshnessDays != null) reasons.push(`Newest evidence is ${freshnessDays} day${freshnessDays === 1 ? "" : "s"} old.`);
  else reasons.push("Source published no date for this evidence.");
  if ((facts.signalCount ?? 1) > 1) reasons.push(`${facts.signalCount} separate pieces of evidence recorded.`);
  if (facts.inbound) reasons.push("Inbound — the contact initiated the conversation.");

  const review: string[] = [];
  if (!facts.inbound) {
    if (!facts.company) review.push("No organisation is named in the retained evidence.");
    if (freshnessDays != null && freshnessDays > FRESH_DAYS)
      review.push(`Evidence is older than ${FRESH_DAYS} days — confirm the work is still live.`);
    if (freshnessDays == null) review.push("No evidence date published — timing cannot be verified.");
    const territoryOk = facts.territoryResult === "TERRITORY_RULE_MATCH";
    if (!territoryOk && !facts.remoteServiceable) {
      review.push(
        facts.territoryResult === "OUTSIDE_TERRITORY_RULES"
          ? "Outside every active service territory and the matched service needs site capture."
          : "Service territory undetermined and the matched service needs site capture.",
      );
    } else if (territoryOk) {
      reasons.push("Inside an active C4 service territory.");
    } else if (facts.remoteServiceable) {
      reasons.push("Matched service is delivered remotely — geography does not limit it.");
    }
    if (!match.strong && (facts.signalCount ?? 1) < 2 && (facts.priority ?? "LOW") === "LOW")
      review.push("Weak single-signal evidence with low priority.");
  }

  if (review.length) {
    return { actionability: "NEEDS_REVIEW", reasons: [...reasons, ...review], freshnessDays, contactable };
  }

  if (!contactable) reasons.push("No retained contact yet — contact acquisition required before outreach.");
  return { actionability: "ACTIONABLE", reasons, freshnessDays, contactable };
}
