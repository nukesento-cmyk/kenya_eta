import { describe, it, expect } from "vitest";
import { validateConditionReferences } from "../validators/condition-refs";
import type { RequirementDefinition } from "../requirements";
import * as condRefs from "../validators/condition-refs";
console.log("cond-refs module:", condRefs);
console.log("typeof:", typeof condRefs.validateConditionReferences);

function def(questions: RequirementDefinition["questions"]): RequirementDefinition {
  return { schemaVersion: 1, serviceCode: "x", title: "x", questions };
}

describe("validateConditionReferences", () => {
  it("accepts a valid reference", () => {
    const issues = validateConditionReferences(
      def([
        { id: "purpose", type: "select", label: "Purpose", required: true,
          options: [{ value: "a", label: "A" }] },
        { id: "detail", type: "text", label: "Detail", required: false,
          visibleWhen: { field: "purpose", operator: "eq", value: "a" } },
      ]),
    );
    expect(issues).toEqual([]);
  });

  it("rejects a missing field", () => {
    const issues = validateConditionReferences(
      def([
        { id: "detail", type: "text", label: "Detail", required: false,
          visibleWhen: { field: "nope", operator: "eq", value: "a" } },
      ]),
    );
    expect(issues.some((i) => i.code === "MISSING_FIELD")).toBe(true);
  });

  it("rejects a forward reference", () => {
    const issues = validateConditionReferences(
      def([
        { id: "detail", type: "text", label: "Detail", required: false,
          visibleWhen: { field: "purpose", operator: "eq", value: "a" } },
        { id: "purpose", type: "select", label: "Purpose", required: true,
          options: [{ value: "a", label: "A" }] },
      ]),
    );
    expect(issues.some((i) => i.code === "FORWARD_REF")).toBe(true);
  });

  it("rejects a cycle", () => {
    const issues = validateConditionReferences(
      def([
        { id: "a", type: "text", label: "A", required: false,
          visibleWhen: { field: "b", operator: "answered" } },
        { id: "b", type: "text", label: "B", required: false,
          visibleWhen: { field: "a", operator: "answered" } },
      ]),
    );
    expect(issues.some((i) => i.code === "CYCLE")).toBe(true);
  });
});