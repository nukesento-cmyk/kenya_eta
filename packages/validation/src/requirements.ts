import { z } from "zod";

export const questionTypes = [
  "text",
  "email",
  "phone",
  "date",
  "boolean",
  "select",
  "multiselect",
  "number",
  "file",
  "country",
] as const;

export const conditionOperators = [
  "eq",
  "neq",
  "in",
  "not_in",
  "answered",
] as const;

export type ConditionOperator = (typeof conditionOperators)[number];

export type Condition = {
  all?: Condition[];
  any?: Condition[];
  field?: string;
  operator?: ConditionOperator;
  value?: unknown;
};

// ─── Operator / question-type compatibility ────────────────────
//
// Single source of truth for which operators are legal against
// which question types. `Record<ConditionOperator, …>` (not
// `Record<string, …>`) so adding an operator to `conditionOperators`
// is a compile error until an entry is provided here.
//
// `evaluateCondition` relies on this at runtime for `in`/`not_in`,
// and `condition-refs.ts` re-uses it for the authoritative
// reference/compatibility pass.

export type QuestionType = (typeof questionTypes)[number];

const ALL_TYPES = new Set<QuestionType>(questionTypes);

const SINGLE_VALUE_TYPES = new Set<QuestionType>([
  "text",
  "email",
  "phone",
  "date",
  "boolean",
  "select",
  "number",
  "country",
]);

export const operatorCompatibility: Record<
  ConditionOperator,
  ReadonlySet<QuestionType>
> = {
  eq: ALL_TYPES,
  neq: ALL_TYPES,
  in: SINGLE_VALUE_TYPES,
  not_in: SINGLE_VALUE_TYPES,
  answered: ALL_TYPES,
};

export function isOperatorCompatible(
  operator: ConditionOperator,
  type: QuestionType,
): boolean {
  return operatorCompatibility[operator].has(type);
}

export const conditionSchema: z.ZodType<Condition> = z.lazy(() =>
  z
    .object({
      all: z.array(conditionSchema).optional(),
      any: z.array(conditionSchema).optional(),
      field: z.string().min(1).optional(),
      operator: z.enum(conditionOperators).optional(),
      value: z.unknown().optional(),
    })
    .strict()
    .superRefine((condition, ctx) => {
      const isGroup =
        condition.all !== undefined || condition.any !== undefined;
      const isLeaf =
        condition.field !== undefined ||
        condition.operator !== undefined;

      if (isGroup && isLeaf) {
        ctx.addIssue({
          code: "custom",
          message:
            "Use either a condition group (all/any) or a leaf condition (field/operator), not both.",
        });
        return;
      }

      if (!isGroup && !isLeaf) {
        ctx.addIssue({
          code: "custom",
          message:
            "Condition must be either a group (all/any) or a leaf (field/operator).",
        });
        return;
      }

      if (condition.all !== undefined && condition.any !== undefined) {
        ctx.addIssue({
          code: "custom",
          message: "Use 'all' or 'any', not both.",
        });
      }

      if (
        (condition.all && condition.all.length === 0) ||
        (condition.any && condition.any.length === 0)
      ) {
        ctx.addIssue({
          code: "custom",
          message: "Condition groups cannot be empty.",
        });
      }

      if (isLeaf) {
        if (!condition.field || !condition.operator) {
          ctx.addIssue({
            code: "custom",
            message: "Leaf conditions require a field and operator.",
          });
          return;
        }

        if (
          condition.operator === "answered" &&
          condition.value !== undefined
        ) {
          ctx.addIssue({
            code: "custom",
            message: "'answered' does not accept a value.",
          });
        }

        if (
          condition.operator !== "answered" &&
          condition.value === undefined
        ) {
          ctx.addIssue({
            code: "custom",
            message: "This operator requires a value.",
          });
        }

        if (
          (condition.operator === "in" ||
            condition.operator === "not_in") &&
          !Array.isArray(condition.value)
        ) {
          ctx.addIssue({
            code: "custom",
            message: "'in' and 'not_in' require an array value.",
          });
        }
      }
    }),
);

const optionSchema = z
  .object({
    value: z.string().min(1).max(100),
    label: z.string().min(1).max(200),
  })
  .strict();

const baseQuestion = z
  .object({
    id: z.string().regex(/^[a-z][a-z0-9_]{1,63}$/),
    label: z.string().min(1).max(250),
    helpText: z.string().max(1000).optional(),
    // Heading the question is shown under, e.g. "Passport". Consecutive
    // questions with the same section are grouped.
    section: z.string().min(1).max(100).optional(),
    required: z.boolean().default(false),
    visibleWhen: conditionSchema.optional(),
  })
  .strict();

const textQuestion = baseQuestion.extend({
  type: z.literal("text"),
  minLength: z.number().int().min(0).max(5000).optional(),
  maxLength: z.number().int().min(1).max(5000).optional(),
});

const emailQuestion = baseQuestion.extend({ type: z.literal("email") });
const phoneQuestion = baseQuestion.extend({ type: z.literal("phone") });

const dateQuestion = baseQuestion.extend({
  type: z.literal("date"),
  minDate: z.string().date().optional(),
  maxDate: z.string().date().optional(),
});

const booleanQuestion = baseQuestion.extend({
  type: z.literal("boolean"),
  // Declarations: only "true" (ticked) is accepted.
  mustBeTrue: z.boolean().optional(),
});

const selectQuestion = baseQuestion.extend({
  type: z.literal("select"),
  options: z.array(optionSchema).min(1).max(100),
});

const multiSelectQuestion = baseQuestion.extend({
  type: z.literal("multiselect"),
  options: z.array(optionSchema).min(1).max(100),
  minSelected: z.number().int().min(0).optional(),
  maxSelected: z.number().int().min(1).optional(),
});

const numberQuestion = baseQuestion.extend({
  type: z.literal("number"),
  min: z.number().finite().optional(),
  max: z.number().finite().optional(),
});

const fileQuestion = baseQuestion.extend({
  type: z.literal("file"),
  allowedMimeTypes: z.array(z.string().min(1)).min(1),
  maxSizeBytes: z.number().int().positive(),
  maxFiles: z.number().int().min(1).max(10).default(1),
});

const countryQuestion = baseQuestion.extend({
  type: z.literal("country"),
  allowedCountries: z
    .array(z.string().regex(/^[A-Z]{2}$/))
    .optional(),
});

export const questionSchema = z.discriminatedUnion("type", [
  textQuestion,
  emailQuestion,
  phoneQuestion,
  dateQuestion,
  booleanQuestion,
  selectQuestion,
  multiSelectQuestion,
  numberQuestion,
  fileQuestion,
  countryQuestion,
]);

export type RequirementQuestion = z.infer<typeof questionSchema>;

// ─── Cross-field rules ──────────────────────────────────────────
//
// Checks that involve more than one answer, or today's date. A rule only
// runs when every field it names is visible and has a valid answer, and
// its message is attached to `field`.

const ruleBase = {
  field: z.string().min(1),
  message: z.string().min(1).max(300),
};

export const ruleSchema = z.discriminatedUnion("type", [
  // Same text, ignoring case and surrounding spaces (e.g. "type it twice").
  z.object({ type: z.literal("same_value"), ...ruleBase, sameAs: z.string().min(1) }).strict(),
  // field >= after + offset (dates). Without an offset, the same day is fine.
  z
    .object({
      type: z.literal("date_on_or_after"),
      ...ruleBase,
      after: z.string().min(1),
      minMonths: z.number().int().min(0).max(120).optional(),
      minDays: z.number().int().min(0).max(3650).optional(),
    })
    .strict(),
  z.object({ type: z.literal("date_not_past"), ...ruleBase }).strict(),
  z.object({ type: z.literal("date_not_future"), ...ruleBase }).strict(),
]);

export type RequirementRule = z.infer<typeof ruleSchema>;

function ruleFields(rule: RequirementRule): string[] {
  if (rule.type === "same_value") return [rule.field, rule.sameAs];
  if (rule.type === "date_on_or_after") return [rule.field, rule.after];
  return [rule.field];
}

/** Adds months/days to a YYYY-MM-DD date, in UTC. */
export function addToIsoDate(iso: string, months = 0, days = 0): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  // Clamp to the month's last day (31 Aug + 6 months = 28/29 Feb).
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay) + days);
  return d.toISOString().slice(0, 10);
}

function ruleHolds(
  rule: RequirementRule,
  answers: Record<string, unknown>,
  today: string,
): boolean {
  const value = answers[rule.field];
  switch (rule.type) {
    case "same_value":
      return (
        String(value).trim().toUpperCase() ===
        String(answers[rule.sameAs]).trim().toUpperCase()
      );
    case "date_on_or_after":
      return (
        String(value).slice(0, 10) >=
        addToIsoDate(String(answers[rule.after]), rule.minMonths ?? 0, rule.minDays ?? 0)
      );
    case "date_not_past":
      return String(value).slice(0, 10) >= today;
    case "date_not_future":
      return String(value).slice(0, 10) <= today;
  }
}

export const requirementDefinitionSchema = z
  .object({
    schemaVersion: z.literal(1),
    serviceCode: z.string().min(1).max(100),
    title: z.string().min(1).max(200),
    questions: z.array(questionSchema).max(200),
    rules: z.array(ruleSchema).max(50).optional(),
  })
  .strict()
  .superRefine((definition, ctx) => {
    const ids = new Set<string>();
    const indexById = new Map<string, number>();
    const typeById = new Map<string, QuestionType>();

    definition.questions.forEach((q, i) => {
      if (!indexById.has(q.id)) {
        indexById.set(q.id, i);
        typeById.set(q.id, q.type);
      }
    });

    // Collect every field referenced by visibleWhen conditions so we can
    // validate that they point at real questions, appear strictly before,
    // and use an operator compatible with the target's type. This mirrors
    // `validateConditionReferences` in validators/condition-refs.ts — that
    // validator remains the authoritative acyclicity pass.
    const referencedFields: Array<{
      ownerId: string;
      ownerIndex: number;
      field: string;
      operator: ConditionOperator;
      path: (string | number)[];
    }> = [];

    const collectConditionFields = (
      condition: Condition,
      ownerId: string,
      ownerIndex: number,
      path: (string | number)[],
    ): void => {
      if (condition.all) {
        condition.all.forEach((c, i) =>
          collectConditionFields(c, ownerId, ownerIndex, [
            ...path,
            "all",
            i,
          ]),
        );
      }
      if (condition.any) {
        condition.any.forEach((c, i) =>
          collectConditionFields(c, ownerId, ownerIndex, [
            ...path,
            "any",
            i,
          ]),
        );
      }
      if (condition.field && condition.operator) {
        referencedFields.push({
          ownerId,
          ownerIndex,
          field: condition.field,
          operator: condition.operator,
          path,
        });
      }
    };

    for (const [index, question] of definition.questions.entries()) {
      if (ids.has(question.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["questions", index, "id"],
          message: "Question IDs must be unique.",
        });
      }
      ids.add(question.id);

      if (question.visibleWhen) {
        collectConditionFields(
          question.visibleWhen,
          question.id,
          index,
          ["questions", index, "visibleWhen"],
        );
      }

      if (
        question.type === "text" &&
        question.minLength !== undefined &&
        question.maxLength !== undefined &&
        question.minLength > question.maxLength
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["questions", index],
          message: "minLength cannot exceed maxLength.",
        });
      }

      if (
        question.type === "number" &&
        question.min !== undefined &&
        question.max !== undefined &&
        question.min > question.max
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["questions", index],
          message: "min cannot exceed max.",
        });
      }

      if (
        question.type === "date" &&
        question.minDate !== undefined &&
        question.maxDate !== undefined &&
        question.minDate > question.maxDate
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["questions", index],
          message: "minDate cannot exceed maxDate.",
        });
      }

      if (
        question.type === "select" ||
        question.type === "multiselect"
      ) {
        const values = question.options.map((o) => o.value);
        if (new Set(values).size !== values.length) {
          ctx.addIssue({
            code: "custom",
            path: ["questions", index, "options"],
            message: "Option values must be unique.",
          });
        }
      }

      if (question.type === "multiselect") {
        const { minSelected, maxSelected, options } = question;

        if (minSelected !== undefined && minSelected > options.length) {
          ctx.addIssue({
            code: "custom",
            path: ["questions", index, "minSelected"],
            message: "minSelected cannot exceed the number of options.",
          });
        }

        if (
          minSelected !== undefined &&
          maxSelected !== undefined &&
          minSelected > maxSelected
        ) {
          ctx.addIssue({
            code: "custom",
            path: ["questions", index],
            message: "minSelected cannot exceed maxSelected.",
          });
        }

        if (maxSelected !== undefined && maxSelected > options.length) {
          ctx.addIssue({
            code: "custom",
            path: ["questions", index, "maxSelected"],
            message: "maxSelected cannot exceed the number of options.",
          });
        }
      }

      if (question.type === "country" && question.allowedCountries) {
        const countries = question.allowedCountries;
        if (new Set(countries).size !== countries.length) {
          ctx.addIssue({
            code: "custom",
            path: ["questions", index, "allowedCountries"],
            message: "allowedCountries must be unique.",
          });
        }
      }
    }

    // Validate visibleWhen references: existence, ordering, and
    // operator/type compatibility. Cycle detection is delegated to
    // validateConditionReferences (called by the barrel's consumers
    // and by any code path that needs the full check).
    for (const {
      ownerIndex,
      field,
      operator,
      path,
    } of referencedFields) {
      const targetIndex = indexById.get(field);
      if (targetIndex === undefined) {
        ctx.addIssue({
          code: "custom",
          path,
          message: `visibleWhen references unknown question '${field}'.`,
        });
        continue;
      }

      const targetType = typeById.get(field)!;
      if (!isOperatorCompatible(operator, targetType)) {
        ctx.addIssue({
          code: "custom",
          path,
          message: `Operator '${operator}' is not valid for question '${field}' of type '${targetType}'.`,
        });
      }

      if (targetIndex >= ownerIndex) {
        ctx.addIssue({
          code: "custom",
          path,
          message: `visibleWhen references '${field}', which is not declared before it.`,
        });
      }
    }

    // Rules must name real questions of a type they can compare.
    (definition.rules ?? []).forEach((rule, index) => {
      for (const field of ruleFields(rule)) {
        const type = typeById.get(field);
        if (!type) {
          ctx.addIssue({
            code: "custom",
            path: ["rules", index],
            message: `Rule references unknown question '${field}'.`,
          });
        } else if (rule.type !== "same_value" && type !== "date") {
          ctx.addIssue({
            code: "custom",
            path: ["rules", index],
            message: `Rule '${rule.type}' needs date questions; '${field}' is '${type}'.`,
          });
        }
      }
    });
  });

export type RequirementDefinition = z.infer<typeof requirementDefinitionSchema>;

export const answersSchema = z.record(z.string(), z.unknown());
export type CaseAnswers = z.infer<typeof answersSchema>;

// ─── Machine-readable error codes ───────────────────────────────

export type ValidationErrorCode =
  | "UNKNOWN_QUESTION"
  | "REQUIRED"
  | "INVALID_TYPE"
  | "INVALID_OPTION"
  | "MIN_SELECTED"
  | "MAX_SELECTED"
  | "INVALID_DATE_RANGE"
  | "INVALID_COUNTRY"
  | "INVALID_FILE_COUNT"
  | "UNAUTHORIZED_FILE"
  | "NOT_ACCEPTED"
  | "RULE_FAILED";

export type ValidationIssue = {
  field: string;
  code: ValidationErrorCode;
  message: string;
};

// ─── Condition evaluation ───────────────────────────────────────

function isAnswered(value: unknown): boolean {
  if (value === undefined || value === null || value === "") return false;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((v, i) => deepEqual(v, b[i]));
  }
  if (
    typeof a === "object" &&
    a !== null &&
    typeof b === "object" &&
    b !== null
  ) {
    const ak = Object.keys(a as Record<string, unknown>);
    const bk = Object.keys(b as Record<string, unknown>);
    if (ak.length !== bk.length) return false;
    return ak.every((k) =>
      deepEqual(
        (a as Record<string, unknown>)[k],
        (b as Record<string, unknown>)[k],
      ),
    );
  }
  return false;
}

/**
 * Evaluates a condition against **raw input**, not validated answers.
 * A controlling field with an invalid value therefore still gates its
 * dependents: the controlling field's own issue surfaces, while the
 * dependent is skipped (or validated, depending on the raw value).
 *
 * Operator / question-type compatibility is enforced at schema-parse
 * time (`requirementDefinitionSchema`) and again by
 * `validateConditionReferences`; `evaluateCondition` does not re-check
 * it, but `in`/`not_in` are only safe against single-valued questions.
 */
export function evaluateCondition(
  condition: Condition,
  answers: Record<string, unknown>,
): boolean {
  if (condition.all) {
    return condition.all.every((c) => evaluateCondition(c, answers));
  }
  if (condition.any) {
    return condition.any.some((c) => evaluateCondition(c, answers));
  }
  if (!condition.field || !condition.operator) return false;

  const actual = answers[condition.field];
  const expected = condition.value;

  switch (condition.operator) {
    case "answered":
      return isAnswered(actual);
    case "eq":
      return deepEqual(actual, expected);
    case "neq":
      return !deepEqual(actual, expected);
    case "in":
      return (
        Array.isArray(expected) &&
        expected.some((v) => deepEqual(v, actual))
      );
    case "not_in":
      return (
        Array.isArray(expected) &&
        !expected.some((v) => deepEqual(v, actual))
      );
    default: {
      const _exhaustive: never = condition.operator;
      return false;
    }
  }
}

// ─── Answer validation ───────────────────────────────────────────

export interface FileLookup {
  // Returns true iff the document ID belongs to the given case and
  // has an allowed status. The DB layer supplies this.
  isAuthorizedForCase(
    documentId: string,
    caseId: string,
  ): Promise<boolean>;
}

export async function validateAnswers(
  definition: RequirementDefinition,
  input: Record<string, unknown>,
  context: {
    caseId?: string;
    fileLookup?: FileLookup;
    /** YYYY-MM-DD used by date_not_past / date_not_future. Defaults to today (UTC). */
    today?: string;
  } = {},
): Promise<{
  valid: boolean;
  issues: ValidationIssue[];
  answers: Record<string, unknown>;
}> {
  const issues: ValidationIssue[] = [];
  const cleanAnswers: Record<string, unknown> = {};
  const questions = new Map(definition.questions.map((q) => [q.id, q]));

  // Unknown-field issues are reported first. Do not rely on this
  // ordering in tests — treat `issues` as an unordered set.
  for (const key of Object.keys(input)) {
    if (!questions.has(key)) {
      issues.push({
        field: key,
        code: "UNKNOWN_QUESTION",
        message: "Unknown question.",
      });
    }
  }

  for (const question of definition.questions) {
    const visible = question.visibleWhen
      ? evaluateCondition(question.visibleWhen, input)
      : true;
    if (!visible) continue;

    const value = input[question.id];
    const missing =
      value === undefined ||
      value === null ||
      value === "" ||
      (Array.isArray(value) && value.length === 0);

    if (missing) {
      if (question.required) {
        issues.push({
          field: question.id,
          code: "REQUIRED",
          message: "This field is required.",
        });
      }
      // For non-required multiselects with minSelected > 0, an empty
      // array is treated as "not provided" — no MIN_SELECTED issue.
      continue;
    }

    // Question-specific validation. Splitting this from `safeParse`
    // lets us emit the precise codes promised by ValidationErrorCode
    // (MIN_SELECTED, MAX_SELECTED, INVALID_DATE_RANGE, INVALID_COUNTRY,
    // INVALID_FILE_COUNT) instead of collapsing everything into
    // INVALID_TYPE.
    const checked = checkQuestion(question, value);
    if (checked.issues.length > 0) {
      issues.push(
        ...checked.issues.map((i) => ({ field: question.id, ...i })),
      );
      continue;
    }

    // File authorization hook — abort the whole question if any ID is
    // unauthorized, and never write unauthorized answers to cleanAnswers.
    if (
      question.type === "file" &&
      context.fileLookup &&
      context.caseId
    ) {
      const ids = checked.data as string[];
      let authorized = true;
      for (const id of ids) {
        const ok = await context.fileLookup.isAuthorizedForCase(
          id,
          context.caseId,
        );
        if (!ok) {
          authorized = false;
          break;
        }
      }
      if (!authorized) {
        issues.push({
          field: question.id,
          code: "UNAUTHORIZED_FILE",
          message:
            "One or more documents are not authorized for this case.",
        });
        continue;
      }
    }

    cleanAnswers[question.id] = checked.data;
  }

  // Cross-field rules, only on answers that are visible and valid, and not
  // on a field that already has a problem.
  const today = context.today ?? new Date().toISOString().slice(0, 10);
  const flagged = new Set(issues.map((i) => i.field));
  for (const rule of definition.rules ?? []) {
    if (flagged.has(rule.field)) continue;
    if (!ruleFields(rule).every((f) => f in cleanAnswers)) continue;
    if (!ruleHolds(rule, cleanAnswers, today)) {
      issues.push({ field: rule.field, code: "RULE_FAILED", message: rule.message });
      flagged.add(rule.field);
    }
  }

  return {
    valid: issues.length === 0,
    issues,
    answers: cleanAnswers,
  };
}

type QuestionCheckResult =
  | { issues: []; data: unknown }
  | {
      issues: Array<Omit<ValidationIssue, "field">>;
      data?: undefined;
    };

function checkQuestion(
  question: RequirementQuestion,
  value: unknown,
): QuestionCheckResult {
  const fail = (
    code: ValidationErrorCode,
    message: string,
  ): QuestionCheckResult => ({ issues: [{ code, message }] });

  switch (question.type) {
    case "text": {
      if (typeof value !== "string") {
        return fail("INVALID_TYPE", "Expected a string.");
      }
      if (
        question.minLength !== undefined &&
        value.length < question.minLength
      ) {
        return fail(
          "INVALID_TYPE",
          `Must be at least ${question.minLength} characters.`,
        );
      }
      if (
        question.maxLength !== undefined &&
        value.length > question.maxLength
      ) {
        return fail(
          "INVALID_TYPE",
          `Must be at most ${question.maxLength} characters.`,
        );
      }
      return { issues: [], data: value };
    }
    case "email": {
      if (typeof value !== "string" || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) {
        return fail("INVALID_TYPE", "Expected an email address.");
      }
      return { issues: [], data: value };
    }
    case "phone": {
      if (typeof value !== "string" || value.length < 7 || value.length > 30) {
        return fail("INVALID_TYPE", "Expected a phone number.");
      }
      return { issues: [], data: value };
    }
    case "date": {
      if (typeof value !== "string" || Number.isNaN(Date.parse(value))) {
        return fail("INVALID_TYPE", "Expected an ISO date.");
      }
      if (
        (question.minDate !== undefined && value < question.minDate) ||
        (question.maxDate !== undefined && value > question.maxDate)
      ) {
        return fail(
          "INVALID_DATE_RANGE",
          "Date is outside the allowed range.",
        );
      }
      return { issues: [], data: value };
    }
    case "boolean": {
      if (typeof value !== "boolean") {
        return fail("INVALID_TYPE", "Expected a boolean.");
      }
      if (question.mustBeTrue && value !== true) {
        return fail("NOT_ACCEPTED", "You need to confirm this to continue.");
      }
      return { issues: [], data: value };
    }
    case "select": {
      if (typeof value !== "string") {
        return fail("INVALID_TYPE", "Expected a string.");
      }
      if (!question.options.some((o) => o.value === value)) {
        return fail("INVALID_OPTION", "Value is not an allowed option.");
      }
      return { issues: [], data: value };
    }
    case "multiselect": {
      if (!Array.isArray(value) || !value.every((v) => typeof v === "string")) {
        return fail("INVALID_TYPE", "Expected an array of strings.");
      }
      const allowed = new Set(question.options.map((o) => o.value));
      if (value.some((v) => !allowed.has(v))) {
        return fail("INVALID_OPTION", "Value is not an allowed option.");
      }
      if (new Set(value).size !== value.length) {
        return fail("INVALID_TYPE", "Duplicate selections are not allowed.");
      }
      const min = question.minSelected ?? 0;
      const max = question.maxSelected ?? question.options.length;
      if (value.length < min) {
        return fail(
          "MIN_SELECTED",
          `Select at least ${min} option(s).`,
        );
      }
      if (value.length > max) {
        return fail(
          "MAX_SELECTED",
          `Select at most ${max} option(s).`,
        );
      }
      return { issues: [], data: value };
    }
    case "number": {
      if (typeof value !== "number" || !Number.isFinite(value)) {
        return fail("INVALID_TYPE", "Expected a finite number.");
      }
      if (
        (question.min !== undefined && value < question.min) ||
        (question.max !== undefined && value > question.max)
      ) {
        return fail("INVALID_TYPE", "Number is outside the allowed range.");
      }
      return { issues: [], data: value };
    }
    case "file": {
      if (!Array.isArray(value)) {
        return fail("INVALID_TYPE", "Expected an array of file IDs.");
      }
      const uuidRe =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!value.every((v) => typeof v === "string" && uuidRe.test(v))) {
        return fail("INVALID_TYPE", "Expected an array of file IDs.");
      }
      if (value.length > question.maxFiles) {
        return fail(
          "INVALID_FILE_COUNT",
          `Attach at most ${question.maxFiles} file(s).`,
        );
      }
      return { issues: [], data: value };
    }
    case "country": {
      if (typeof value !== "string" || !/^[A-Z]{2}$/.test(value)) {
        return fail("INVALID_TYPE", "Expected a two-letter country code.");
      }
      if (
        question.allowedCountries &&
        !question.allowedCountries.includes(value)
      ) {
        return fail("INVALID_COUNTRY", "Country is not allowed.");
      }
      return { issues: [], data: value };
    }
    default: {
      const _exhaustive: never = question;
      return fail("INVALID_TYPE", "Unknown question type.");
    }
  }
}