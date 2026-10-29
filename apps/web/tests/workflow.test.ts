import { describe, expect, it } from "vitest";
import { validateAnswers, type RequirementDefinition } from "@etahelp/validation";
import { WORKFLOWS, workflowFor } from "../src/lib/workflow/config";
import { computeWorkflow, firstIncompleteStep } from "../src/lib/workflow/state";

const def: RequirementDefinition = {
  schemaVersion: 1,
  serviceCode: "kenya_eta",
  title: "Test",
  questions: [
    { id: "surname", type: "text", label: "Surname", required: true },
    { id: "passport_number", type: "text", label: "Passport number", required: true },
    {
      id: "purpose_of_travel",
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
      label: "Company",
      required: true,
      visibleWhen: { field: "purpose_of_travel", operator: "eq", value: "business" },
    },
    { id: "planned_arrival_date", type: "date", label: "Arrival", required: true },
    {
      id: "invitation_letter",
      type: "file",
      label: "Invitation letter",
      required: true,
      allowedMimeTypes: ["application/pdf"],
      maxSizeBytes: 1000,
      maxFiles: 1,
      visibleWhen: { field: "purpose_of_travel", operator: "eq", value: "business" },
    },
    { id: "favourite_colour", type: "text", label: "Unmapped question", required: false },
    { id: "declaration_true", type: "boolean", label: "True", required: true, mustBeTrue: true },
  ],
};

async function state(answers: Record<string, unknown>) {
  const { issues } = await validateAnswers(def, answers);
  return computeWorkflow(workflowFor("guided_self_service"), def, answers, issues);
}

describe("workflow engine", () => {
  it("gives every tier the same rules and falls back to guided", () => {
    expect(Object.keys(WORKFLOWS).sort()).toEqual([
      "assisted_preparation",
      "complex_coordination",
      "guided_self_service",
    ]);
    expect(workflowFor("unknown").tierLabel).toBe("Guided Self-Service");
  });

  it("shows only sections with something to ask, nested where configured", async () => {
    const s = await state({});
    expect(s.sections.map((x) => x.id)).toEqual(["personal", "passport", "travel", "other"]);
    expect(s.sections.find((x) => x.id === "travel")!.children.map((c) => c.id)).toEqual(["purpose", "arrival"]);
    // Unmapped questions are never dropped.
    expect(s.steps.find((x) => x.id === "other")!.questions.map((q) => q.id)).toEqual(["favourite_colour"]);
    // Declarations are on the review step.
    expect(s.review.questions.map((q) => q.id)).toEqual(["declaration_true"]);
  });

  it("adds conditional sections when they become relevant", async () => {
    const s = await state({ purpose_of_travel: "business" });
    expect(s.steps.map((x) => x.id)).toContain("documents");
    expect(s.steps.find((x) => x.id === "purpose")!.questions.map((q) => q.id)).toEqual([
      "purpose_of_travel",
      "business_details",
    ]);
  });

  it("takes completion from validation, not from visiting", async () => {
    const empty = await state({});
    // Every section with a required question starts as "to do".
    expect(empty.steps.filter((x) => x.id !== "other").every((x) => x.status === "pending")).toBe(true);
    expect(firstIncompleteStep(empty)).toBe("personal");

    const some = await state({ surname: "Traveler", passport_number: "A1234567" });
    expect(some.steps.find((x) => x.id === "personal")!.status).toBe("complete");
    expect(some.sections.find((x) => x.id === "travel")!.status).toBe("pending");
    expect(firstIncompleteStep(some)).toBe("purpose");
  });

  it("flags invalid answers as errors", async () => {
    const s = await state({ planned_arrival_date: "not a date" });
    expect(s.steps.find((x) => x.id === "arrival")!.status).toBe("error");
    expect(s.sections.find((x) => x.id === "travel")!.status).toBe("error");
  });

  it("completes only when everything is valid", async () => {
    const s = await state({
      surname: "Traveler",
      passport_number: "A1234567",
      purpose_of_travel: "tourism",
      planned_arrival_date: "2030-01-01",
      declaration_true: true,
    });
    expect(s.allComplete).toBe(true);
    expect(s.review.status).toBe("complete");
    expect(firstIncompleteStep(s)).toBe("review");
    expect(s.completedSteps).toBe(s.totalSteps);
  });
});
