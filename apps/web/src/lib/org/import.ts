/**
 * Bulk import for organisations: one CSV row per traveler. Every row is
 * checked; good rows become draft cases, bad rows are reported with the line
 * number and what to fix. Pure (no database), so it's unit-tested.
 */
import { validateAnswers, type RequirementDefinition } from "@etahelp/validation";
import { csvField, parseCsv } from "./csv";

export const MAX_IMPORT_ROWS = 200;
export const MAX_IMPORT_BYTES = 512 * 1024;

/** Assistance tiers, by the names people are likely to type. */
export const SERVICE_ALIASES: Record<string, string> = {
  guided: "guided_self_service",
  guided_self_service: "guided_self_service",
  "guided self-service": "guided_self_service",
  assisted: "assisted_preparation",
  assisted_preparation: "assisted_preparation",
  complex: "complex_coordination",
  complex_coordination: "complex_coordination",
  "complex case": "complex_coordination",
};

/** Columns that identify the traveler and the service. */
const REQUIRED = ["traveler_name", "traveler_email", "service"] as const;

/**
 * Optional columns that pre-fill the questionnaire (question ids). Anything
 * left out is filled in later on the case, by the organisation.
 */
export const PREFILL_COLUMNS = [
  "surname",
  "given_names",
  "date_of_birth",
  "nationality",
  "passport_number",
  "passport_expiry_date",
  "purpose_of_travel",
  "planned_arrival_date",
  "planned_departure_date",
] as const;

export const IMPORT_COLUMNS = [...REQUIRED, ...PREFILL_COLUMNS];

export const COLUMN_HELP: Record<(typeof IMPORT_COLUMNS)[number], string> = {
  traveler_name: "Full name, as on the passport (required)",
  traveler_email: "Where the traveler gets the confirmation link (required)",
  service: "guided, assisted or complex (required)",
  surname: "Family name, as on the passport",
  given_names: "Given names, as on the passport",
  date_of_birth: "YYYY-MM-DD",
  nationality: "Two-letter country code, e.g. GB, US, IN",
  passport_number: "As printed in the passport",
  passport_expiry_date: "YYYY-MM-DD",
  purpose_of_travel: "tourism, business, transit or family",
  planned_arrival_date: "YYYY-MM-DD",
  planned_departure_date: "YYYY-MM-DD",
};

export interface ImportRow {
  /** Line in the file (the header is line 1). */
  line: number;
  travelerName: string;
  travelerEmail: string;
  serviceCode: string;
  answers: Record<string, unknown>;
}

export interface ImportProblem {
  line: number;
  problems: string[];
}

export interface ImportResult {
  rows: ImportRow[];
  problems: ImportProblem[];
  /** A problem with the whole file (no rows are imported). */
  fileError?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const normaliseHeader = (h: string) => h.trim().toLowerCase().replace(/[\s-]+/g, "_");

/** A template with the header row and one example line. */
export function importTemplate(): string {
  const example: Record<string, string> = {
    traveler_name: "Amina Wanjiru Otieno",
    traveler_email: "amina@example.com",
    service: "guided",
    surname: "Otieno",
    given_names: "Amina Wanjiru",
    date_of_birth: "1990-05-17",
    nationality: "GB",
    passport_number: "",
    passport_expiry_date: "",
    purpose_of_travel: "business",
    planned_arrival_date: "",
    planned_departure_date: "",
  };
  return [IMPORT_COLUMNS.join(","), IMPORT_COLUMNS.map((c) => csvField(example[c] ?? "")).join(",")].join("\r\n") + "\r\n";
}

export async function parseImport(
  text: string,
  definition: RequirementDefinition,
  today = new Date().toISOString().slice(0, 10),
): Promise<ImportResult> {
  if (text.length > MAX_IMPORT_BYTES) {
    return { rows: [], problems: [], fileError: `The file is too large (max ${MAX_IMPORT_BYTES / 1024} KB).` };
  }
  const table = parseCsv(text);
  if (table.length === 0) return { rows: [], problems: [], fileError: "The file is empty." };

  const header = table[0].map(normaliseHeader);
  const unknown = header.filter((h) => h && !(IMPORT_COLUMNS as readonly string[]).includes(h));
  if (unknown.length) {
    return { rows: [], problems: [], fileError: `Unknown column${unknown.length === 1 ? "" : "s"}: ${unknown.join(", ")}. Use the template's column names.` };
  }
  const missing = REQUIRED.filter((c) => !header.includes(c));
  if (missing.length) {
    return { rows: [], problems: [], fileError: `Missing column${missing.length === 1 ? "" : "s"}: ${missing.join(", ")}.` };
  }
  const repeated = header.filter((h, i) => h && header.indexOf(h) !== i);
  if (repeated.length) return { rows: [], problems: [], fileError: `Column listed twice: ${repeated[0]}.` };

  const body = table.slice(1);
  if (body.length === 0) return { rows: [], problems: [], fileError: "The file has a header but no travelers." };
  if (body.length > MAX_IMPORT_ROWS) {
    return { rows: [], problems: [], fileError: `Up to ${MAX_IMPORT_ROWS} travelers per file; this one has ${body.length}. Split it into smaller files.` };
  }
  const known = new Set(definition.questions.map((q) => q.id));

  const rows: ImportRow[] = [];
  const problems: ImportProblem[] = [];
  for (let i = 0; i < body.length; i++) {
    const line = i + 2;
    const cell = (name: string) => {
      const at = header.indexOf(name);
      return at === -1 ? "" : (body[i][at] ?? "").trim();
    };
    const errs: string[] = [];
    if (body[i].length > header.length && body[i].slice(header.length).some((v) => v.trim())) {
      errs.push("has more values than there are columns (check for an unquoted comma)");
    }

    const travelerName = cell("traveler_name").replace(/\s+/g, " ");
    const travelerEmail = cell("traveler_email").toLowerCase();
    const service = SERVICE_ALIASES[cell("service").toLowerCase()];
    if (travelerName.length < 2 || travelerName.length > 120) errs.push("traveler_name: enter the traveler's full name");
    if (!EMAIL.test(travelerEmail) || travelerEmail.length > 254) errs.push("traveler_email: enter a valid email address");
    if (!service) errs.push("service: use guided, assisted or complex");

    // Pre-fill: only columns with a value, and only questions this questionnaire has.
    const answers: Record<string, unknown> = {};
    for (const col of PREFILL_COLUMNS) {
      const v = cell(col);
      if (!v) continue;
      if (!known.has(col)) {
        errs.push(`${col}: not used by the current questionnaire; leave it empty`);
        continue;
      }
      answers[col] = col === "nationality" ? v.toUpperCase() : col === "purpose_of_travel" ? v.toLowerCase() : v;
    }
    if (typeof answers.passport_number === "string" && known.has("passport_number_confirm")) {
      answers.passport_number_confirm = answers.passport_number;
    }
    if (known.has("email") && EMAIL.test(travelerEmail)) answers.email = travelerEmail;

    const checked = await validateAnswers(definition, answers, { today });
    for (const issue of checked.issues) {
      // Missing answers are fine (they're filled in later); wrong ones aren't.
      if (issue.code === "REQUIRED" || !(issue.field in answers)) continue;
      if (issue.field === "passport_number_confirm" || issue.field === "email") continue;
      errs.push(`${issue.field}: ${issue.message}`);
    }

    if (errs.length) problems.push({ line, problems: errs });
    else rows.push({ line, travelerName, travelerEmail, serviceCode: service!, answers: checked.answers });
  }
  return { rows, problems };
}
