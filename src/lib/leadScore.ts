import { SCORING } from "@/config/leadScoring";
import { squareFeet, type ProjectInput } from "@/lib/captureRecommendation";
import type { EstimateResult } from "@/lib/estimate";

export type Priority = "HIGH" | "MEDIUM" | "LOW";

export interface LeadScore {
  priority: Priority;
  score: number;
  reasons: string[];
}

interface ScoreContext {
  input: ProjectInput;
  estimate: EstimateResult;
  contact: { name: string; company: string; email: string; phone: string };
  existingClient: boolean;
  paidCampaign: boolean;
  callRequested?: boolean;
}

export function scoreLead(ctx: ScoreContext): LeadScore {
  const reasons: string[] = [];
  let score = 0;
  const add = (points: number, reason: string) => {
    score += points;
    reasons.push(`${points >= 0 ? "+" : ""}${points} · ${reason}`);
  };

  const mid =
    ctx.estimate.low != null && ctx.estimate.high != null
      ? (ctx.estimate.low + ctx.estimate.high) / 2
      : 0;
  const valueBand = SCORING.estimateValue.find((b) => mid >= b.atLeast);
  if (valueBand) add(valueBand.points, valueBand.reason);

  const sf = squareFeet(ctx.input);
  const sizeBand = sf != null ? SCORING.size.find((b) => sf >= b.atLeastSf) : undefined;
  if (sizeBand) add(sizeBand.points, sizeBand.reason);
  if (ctx.input.sizeUnknown) add(SCORING.sizeUnknown.points, SCORING.sizeUnknown.reason);

  const t = SCORING.timeline[ctx.input.timeline];
  if (t) add(t.points, t.reason);

  if (ctx.contact.phone && ctx.contact.email)
    add(SCORING.contact.phoneAndEmail.points, SCORING.contact.phoneAndEmail.reason);
  if (ctx.contact.company) add(SCORING.contact.company.points, SCORING.contact.company.reason);

  const commercialTypes = ["commercial", "interior", "facade", "infrastructure", "site"];
  if (ctx.input.projectType && commercialTypes.includes(ctx.input.projectType))
    add(SCORING.segment.commercial.points, SCORING.segment.commercial.reason);
  if (ctx.input.projectType === "home" && (sf == null || sf < 6000))
    add(SCORING.segment.smallResidential.points, SCORING.segment.smallResidential.reason);

  const modeling = ctx.input.deliverables.some((d) => d === "3d-model" || d === "cad-floor-plans");
  if (modeling) add(SCORING.deliverables.modeling.points, SCORING.deliverables.modeling.reason);
  else add(SCORING.deliverables.documentationOnly.points, SCORING.deliverables.documentationOnly.reason);

  if (ctx.existingClient) add(SCORING.existingClient.points, SCORING.existingClient.reason);
  if (ctx.paidCampaign) add(SCORING.paidCampaign.points, SCORING.paidCampaign.reason);
  if (ctx.estimate.locationReviewRequired)
    add(SCORING.locationReview.points, SCORING.locationReview.reason);
  if (ctx.callRequested) add(SCORING.callRequested.points, SCORING.callRequested.reason);

  const priority: Priority =
    score >= SCORING.thresholds.high ? "HIGH" : score >= SCORING.thresholds.medium ? "MEDIUM" : "LOW";

  return { priority, score, reasons };
}
