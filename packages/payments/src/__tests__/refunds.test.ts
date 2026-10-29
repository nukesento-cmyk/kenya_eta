import { describe, it, expect } from "vitest";
import { toRefundStatus } from "../types";

describe("toRefundStatus", () => {
  it("maps Paystack refund statuses", () => {
    expect(toRefundStatus("pending")).toBe("pending");
    expect(toRefundStatus("processing")).toBe("processing");
    expect(toRefundStatus("processed")).toBe("processed");
    expect(toRefundStatus("failed")).toBe("failed");
    expect(toRefundStatus("needs-attention")).toBe("needs_attention");
  });

  it("rejects unknown statuses", () => {
    expect(toRefundStatus("reversed")).toBeNull();
    expect(toRefundStatus("")).toBeNull();
  });
});
