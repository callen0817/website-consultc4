// One project decision. The database moves an approved project between
// APPROVED (needs email) and READY_TO_SEND as contact information changes.
export const UNREVIEWED = ["NOT_RESEARCHED", "RESEARCHED", "CONTACT_FOUND", "DRAFT_READY", "NEEDS_REVIEW"];
export const REVIEWABLE = [...UNREVIEWED, "APPROVED", "READY_TO_SEND", "NOT_INTERESTED"];
export const REVIEW_FILTERS = [
  ["ALL", "All opportunities"],
  ["NOT_RESEARCHED", "Unreviewed"],
  ["APPROVED", "Approved"],
  ["READY_TO_SEND", "Ready to Send"],
  ["NOT_INTERESTED", "Not approved"],
] as const;

export const reviewLabel = (status: string | null) => {
  if (!status || UNREVIEWED.includes(status)) return "—";
  return REVIEW_FILTERS.find(([value]) => value === status)?.[1] ?? status.replace(/_/g, " ");
};

export function canReview(row: {
  outreach_status: string;
  outreach_sent_at?: string | null;
  archived_at?: string | null;
  promoted_lead_id?: string | null;
  is_demo: boolean;
}) {
  return REVIEWABLE.includes(row.outreach_status) && !row.outreach_sent_at &&
    !row.archived_at && !row.promoted_lead_id && !row.is_demo;
}
