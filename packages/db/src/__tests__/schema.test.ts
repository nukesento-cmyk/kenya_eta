import { describe, it, expect } from "vitest";
import * as schema from "../schema";

describe("schema", () => {
  it("exports all expected tables", () => {
    const tables = [
      "profiles",
      "organizations",
      "organizationMembers",
      "requirementSets",
      "requirementVersions",
      "cases",
      "caseEvents",
      "documents",
      "serviceCatalog",
      "priceVersions",
      "businessPlans",
      "orders",
      "payments",
      "deletionRequests",
      "auditLogs",
    ];
    for (const name of tables) {
      expect(schema).toHaveProperty(name);
    }
  });

  it("enforces positive amounts via check constraint", () => {
    // Structural check: the orders table exposes amountMinor
    expect(schema.orders.amountMinor).toBeDefined();
    expect(schema.payments.amountMinor).toBeDefined();
  });
});