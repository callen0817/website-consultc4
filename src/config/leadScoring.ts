/**
 * INTERNAL lead-priority rules. Transparent and editable — no opaque scoring.
 * This is operational priority only. It is never shown to the public and it is
 * NOT a decision about whether C4 accepts a project; C4 reviews every project.
 */

export const SCORING = {
  thresholds: { high: 60, medium: 35 },
  estimateValue: [
    { atLeast: 50000, points: 30, reason: "Estimated value above $50k" },
    { atLeast: 25000, points: 25, reason: "Estimated value above $25k" },
    { atLeast: 10000, points: 16, reason: "Estimated value above $10k" },
    { atLeast: 3000, points: 8, reason: "Estimated value above $3k" },
  ],
  size: [
    { atLeastSf: 25000, points: 10, reason: "Large project footprint" },
    { atLeastSf: 10000, points: 6, reason: "Mid-size project footprint" },
  ],
  timeline: {
    "As Soon As Possible": { points: 14, reason: "Needs capture immediately" },
    "Within 2 Weeks": { points: 12, reason: "Two-week timeline" },
    "Within 30 Days": { points: 7, reason: "30-day timeline" },
    "Specific Date": { points: 7, reason: "Fixed target date" },
    "Planning Ahead": { points: 2, reason: "Planning ahead" },
  } as Record<string, { points: number; reason: string }>,
  contact: {
    phoneAndEmail: { points: 8, reason: "Phone and email supplied" },
    company: { points: 6, reason: "Company supplied" },
  },
  segment: {
    commercial: { points: 8, reason: "Commercial / institutional project" },
    smallResidential: { points: -6, reason: "Small residential project" },
  },
  deliverables: {
    modeling: { points: 8, reason: "BIM or CAD modeling requested" },
    documentationOnly: { points: 2, reason: "Documentation-only scope" },
  },
  existingClient: { points: 15, reason: "Existing C4 client" },
  paidCampaign: { points: 5, reason: "Paid campaign lead" },
  locationReview: { points: -5, reason: "Outside established coverage — location review required" },
  sizeUnknown: { points: -4, reason: "Size unknown" },
  callRequested: { points: 15, reason: "Project review requested" },
} as const;
