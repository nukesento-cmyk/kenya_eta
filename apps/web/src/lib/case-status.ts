/** Plain-language case statuses for travelers. */
export const CASE_STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  awaiting_payment: "Awaiting payment",
  in_progress: "In progress",
  under_review: "Under review",
  awaiting_customer: "Changes requested",
  ready_for_handoff: "Ready for the official portal",
  handed_off: "Submitted on the portal",
  completed: "Completed",
  cancelled: "Cancelled",
};

export function caseStatusLabel(status: string) {
  return CASE_STATUS_LABELS[status] ?? status.replace(/_/g, " ");
}
