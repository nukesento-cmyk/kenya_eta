/** Choices on the business demo form. No database: safe in the browser. */
export const ORGANISATION_TYPES = {
  agency: "Travel agency or tour operator",
  school: "School or university",
  recruiter: "Recruiter",
  company: "Company sending staff",
  events: "Conference or event organiser",
  other: "Something else",
} as const;

export const VOLUMES = ["1–10", "11–50", "51–200", "More than 200"] as const;
