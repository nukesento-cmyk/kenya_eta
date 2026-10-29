import { describe, it, expect } from "vitest";
import {
  requirementDefinitionSchema,
  validateAnswers,
  type RequirementDefinition,
} from "../requirements";

const baseDef: RequirementDefinition = {
  schemaVersion: 1,
  serviceCode: "kenya_eta",
  title: "Kenya eTA",
  questions: [
    {
      id: "full_name",
      type: "text",
      label: "Full name",
      required: true,
    },
    {
      id: "purpose",
      type: "select",
      label: "Purpose",
      required: true,
      options: [
        { value: "tourism", label: "Tourism" },
        { value: "business", label: "Business" },
      ],
    },
    {
      id: "business_details",
      type: "text",
      label: "Business details",
      required: true,
      visibleWhen: { field: "purpose", operator: "eq", value: "business" },
    },
  ],
};

describe("requirementDefinitionSchema", () => {
  it("parses a valid definition", () => {
    const result = requirementDefinitionSchema.safeParse(baseDef);
    expect(result.success).toBe(true);
  });

  it("rejects duplicate question IDs", () => {
    const bad = {
      ...baseDef,
      questions: [baseDef.questions[0], baseDef.questions[0]],
    };
    const result = requirementDefinitionSchema.safeParse(bad);
    expect(result.success).toBe(false);
  });
});

describe("validateAnswers", () => {
  it("excludes hidden field answers", async () => {
    const result = await validateAnswers(baseDef, {
      full_name: "Alice",
      purpose: "tourism",
      business_details: "should not be here",
    });
    expect(result.valid).toBe(true);
    expect(result.answers.business_details).toBeUndefined();
  });

  it("requires visible conditional field", async () => {
    const result = await validateAnswers(baseDef, {
      full_name: "Alice",
      purpose: "business",
    });
    expect(result.valid).toBe(false);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: "business_details", code: "REQUIRED" }),
      ]),
    );
  });

  it("rejects unknown fields", async () => {
    const result = await validateAnswers(baseDef, {
      full_name: "Alice",
      purpose: "tourism",
      mystery: "x",
    });
    expect(result.valid).toBe(false);
    expect(result.issues[0].code).toBe("UNKNOWN_QUESTION");
  });

  it("treats empty multiselect array as missing", async () => {
    const def: RequirementDefinition = {
      schemaVersion: 1,
      serviceCode: "x",
      title: "x",
      questions: [
        {
          id: "countries",
          type: "multiselect",
          label: "Countries",
          required: true,
          options: [
            { value: "KE", label: "Kenya" },
            { value: "UG", label: "Uganda" },
          ],
          minSelected: 1,
        },
      ],
    };
    const result = await validateAnswers(def, { countries: [] });
    expect(result.valid).toBe(false);
    expect(result.issues[0].code).toBe("REQUIRED");
  });
});