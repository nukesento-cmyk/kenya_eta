/**
 * Case workflows: which sections a case shows, in what order, and which
 * questionnaire questions belong to each. Every assistance tier shares the
 * same components and rules; only this configuration differs.
 *
 * Sections list question ids. A section shows only when at least one of its
 * questions is visible for the traveler's answers, so conditional sections
 * appear only when relevant. Questions no section claims are never lost:
 * files go to "Supporting documents", anything else to "Other details".
 */

export interface WorkflowSectionConfig {
  id: string;
  title: string;
  description?: string;
  questionIds?: string[];
  children?: WorkflowSectionConfig[];
}

export interface WorkflowConfig {
  /** Short name shown under the case title, e.g. "Guided Self-Service". */
  tierLabel: string;
  /** What happens after the traveler confirms, shown on the review step. */
  afterSubmit: string;
  sections: WorkflowSectionConfig[];
}

export const OVERVIEW_ID = "overview";
export const REVIEW_ID = "review";
export const DOCUMENTS_ID = "documents";
export const OTHER_ID = "other";

const SHARED_SECTIONS: WorkflowSectionConfig[] = [
  {
    id: "personal",
    title: "Personal details",
    description: "These must match your passport exactly.",
    questionIds: [
      "surname",
      "given_names",
      "full_name",
      "date_of_birth",
      "place_of_birth",
      "country_of_birth",
      "nationality",
      "country_of_residence",
      "email",
      "phone",
      "home_address",
    ],
  },
  {
    id: "passport",
    title: "Passport",
    description: "Valid for at least 6 months after you arrive, with at least one blank page.",
    questionIds: [
      "passport_number",
      "passport_number_confirm",
      "passport_type",
      "passport_issuing_country",
      "passport_issue_date",
      "passport_expiry_date",
      "passport_blank_page",
    ],
  },
  {
    id: "travel",
    title: "Travel details",
    children: [
      {
        id: "purpose",
        title: "Purpose of visit",
        questionIds: ["purpose_of_travel", "business_details"],
      },
      {
        id: "arrival",
        title: "Arrival & departure",
        description: "Your dates and how you'll get to and from Kenya.",
        questionIds: [
          "planned_arrival_date",
          "planned_departure_date",
          "arrival_mode",
          "arrival_flight",
          "departure_flight",
          "arrival_point",
        ],
      },
      {
        id: "accommodation",
        title: "Accommodation",
        description: "Where you'll stay while you're in Kenya.",
        questionIds: [
          "accommodation_type",
          "accommodation_booked",
          "accommodation_name",
          "host_name",
          "host_phone",
          "accommodation_address",
        ],
      },
    ],
  },
  {
    id: DOCUMENTS_ID,
    title: "Supporting documents",
    description: "Clear scans or photos. PDF, JPEG or PNG, up to 5 MB each.",
    questionIds: [
      "passport_scan",
      "photo",
      "travel_booking",
      "accommodation_confirmation",
      "invitation_letter",
      "company_registration",
      "host_id",
    ],
  },
];

/** Declarations live on the review step, after the traveler has seen everything. */
export const REVIEW_QUESTION_IDS = [
  "carrying_over_10000",
  "currency_details",
  "declaration_funds",
  "declaration_government_fee",
  "declaration_true",
];

export const WORKFLOWS: Record<string, WorkflowConfig> = {
  guided_self_service: {
    tierLabel: "Guided Self-Service",
    afterSubmit:
      "After payment, our team checks everything once and tells you if anything needs fixing. Then you submit on the official portal with our step-by-step guide.",
    sections: SHARED_SECTIONS,
  },
  assisted_preparation: {
    tierLabel: "Assisted",
    afterSubmit:
      "After payment, a reviewer goes through every answer and document with you, and helps you get each detail right before you submit on the official portal.",
    sections: SHARED_SECTIONS,
  },
  complex_coordination: {
    tierLabel: "Complex Case",
    afterSubmit:
      "After payment, a case specialist is assigned to you. Use Messages to tell them about anything unusual (previous refusals, name changes, dual nationality).",
    sections: SHARED_SECTIONS,
  },
};

export function workflowFor(serviceCode: string | null | undefined): WorkflowConfig {
  return WORKFLOWS[serviceCode ?? ""] ?? WORKFLOWS.guided_self_service;
}
