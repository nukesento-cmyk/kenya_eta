/**
 * Where an organisation's case stands, in the organisation's terms, and
 * whether someone in the organisation has to do something next.
 */
import type { ConsentStatus } from "./consent";

export type OrgStage =
  | "preparing"
  | "awaiting_traveler"
  | "traveler_declined"
  | "reconfirm"
  | "ready_to_pay"
  | "payment_started"
  | "with_our_team"
  | "changes_requested"
  | "ready_to_submit"
  | "done"
  | "cancelled";

export const ORG_STAGES: Record<OrgStage, { label: string; needsAction: boolean; help: string }> = {
  preparing: { label: "Being prepared", needsAction: true, help: "Complete the details, then ask the traveler to confirm." },
  awaiting_traveler: { label: "Waiting for traveler", needsAction: false, help: "The traveler has the confirmation link." },
  traveler_declined: { label: "Traveler declined", needsAction: true, help: "Check their reason, fix the details and ask again." },
  reconfirm: { label: "Changed since confirmation", needsAction: true, help: "The details changed after the traveler confirmed. Ask them again." },
  ready_to_pay: { label: "Ready to pay", needsAction: true, help: "The traveler confirmed. Pay to send it to our team." },
  payment_started: { label: "Payment started", needsAction: true, help: "Payment wasn't finished. Open the case to pay." },
  with_our_team: { label: "With our team", needsAction: false, help: "Paid and being reviewed." },
  changes_requested: { label: "Changes requested", needsAction: true, help: "Our team asked for changes. Open the case to see them." },
  ready_to_submit: { label: "Ready to submit", needsAction: true, help: "Checked. Submit on the official portal, then confirm on the case." },
  done: { label: "Done", needsAction: false, help: "Submitted on the official portal." },
  cancelled: { label: "Cancelled", needsAction: false, help: "" },
};

export function orgCaseStage(input: {
  status: string;
  consentStatus: ConsentStatus | null;
  /** The confirmation covers the current answers. */
  consentCurrent: boolean;
}): OrgStage {
  switch (input.status) {
    case "draft":
      if (input.consentStatus === "pending") return "awaiting_traveler";
      if (input.consentStatus === "declined") return "traveler_declined";
      if (input.consentStatus === "confirmed") return input.consentCurrent ? "ready_to_pay" : "reconfirm";
      return "preparing";
    case "awaiting_payment":
      return "payment_started";
    case "in_progress":
    case "under_review":
      return "with_our_team";
    case "awaiting_customer":
      return "changes_requested";
    case "ready_for_handoff":
      return "ready_to_submit";
    case "handed_off":
    case "completed":
      return "done";
    default:
      return "cancelled";
  }
}

export const ORG_KINDS: Record<string, string> = {
  travel_agency: "Travel agency or tour operator",
  company: "Company sending staff",
  events: "Conference or event organiser",
  education: "School or university",
  ngo: "NGO or charity",
  other: "Other",
};
