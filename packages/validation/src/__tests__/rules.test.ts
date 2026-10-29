import { describe, expect, it } from "vitest";
import {
  addToIsoDate,
  requirementDefinitionSchema,
  validateAnswers,
  type RequirementDefinition,
} from "../requirements";

const def: RequirementDefinition = {
  schemaVersion: 1,
  serviceCode: "test",
  title: "Rules",
  questions: [
    { id: "passport_number", type: "text", label: "Passport number", required: true },
    { id: "passport_confirm", type: "text", label: "Confirm", required: true },
    { id: "arrival", type: "date", label: "Arrival", required: true },
    { id: "departure", type: "date", label: "Departure", required: true },
    { id: "expiry", type: "date", label: "Expiry", required: true },
    { id: "issued", type: "date", label: "Issued", required: true },
    { id: "truthful", type: "boolean", label: "True", required: true, mustBeTrue: true },
  ],
  rules: [
    { type: "same_value", field: "passport_confirm", sameAs: "passport_number", message: "Passport numbers don't match." },
    { type: "date_not_past", field: "arrival", message: "Arrival can't be in the past." },
    { type: "date_on_or_after", field: "departure", after: "arrival", message: "Departure before arrival." },
    { type: "date_on_or_after", field: "expiry", after: "arrival", minMonths: 6, message: "Passport expires too soon." },
    { type: "date_not_future", field: "issued", message: "Issue date in the future." },
  ],
};

const good = {
  passport_number: "A1234567",
  passport_confirm: " a1234567 ",
  arrival: "2026-11-10",
  departure: "2026-11-20",
  expiry: "2027-05-10",
  issued: "2020-01-01",
  truthful: true,
};
const today = "2026-10-29";

async function problems(answers: Record<string, unknown>) {
  const r = await validateAnswers(def, answers, { today });
  return Object.fromEntries(r.issues.map((i) => [i.field, i.code]));
}

describe("cross-field rules", () => {
  it("parses, and accepts valid answers", async () => {
    expect(requirementDefinitionSchema.safeParse(def).success).toBe(true);
    expect(await problems(good)).toEqual({});
  });

  it("catches each broken rule on the right field", async () => {
    expect(await problems({ ...good, passport_confirm: "A1234568" })).toEqual({ passport_confirm: "RULE_FAILED" });
    expect(await problems({ ...good, arrival: "2026-10-28", departure: "2026-11-01" })).toEqual({ arrival: "RULE_FAILED" });
    expect(await problems({ ...good, departure: "2026-11-09" })).toEqual({ departure: "RULE_FAILED" });
    expect(await problems({ ...good, expiry: "2027-05-09" })).toEqual({ expiry: "RULE_FAILED" });
    expect(await problems({ ...good, issued: "2026-10-30" })).toEqual({ issued: "RULE_FAILED" });
  });

  it("skips a rule until both answers exist", async () => {
    const { departure: _, ...rest } = good;
    expect(await problems(rest)).toEqual({ departure: "REQUIRED" });
  });

  it("requires declarations to be ticked", async () => {
    expect(await problems({ ...good, truthful: false })).toEqual({ truthful: "NOT_ACCEPTED" });
  });

  it("rejects rules that point at missing or wrong-type questions", () => {
    const bad = {
      ...def,
      rules: [
        { type: "date_not_past", field: "nope", message: "x" },
        { type: "date_not_past", field: "passport_number", message: "x" },
      ],
    };
    expect(requirementDefinitionSchema.safeParse(bad).success).toBe(false);
  });
});

describe("addToIsoDate", () => {
  it("adds months and clamps to the end of short months", () => {
    expect(addToIsoDate("2026-11-10", 6)).toBe("2027-05-10");
    expect(addToIsoDate("2026-08-31", 6)).toBe("2027-02-28");
    expect(addToIsoDate("2026-12-31", 0, 1)).toBe("2027-01-01");
  });
});
