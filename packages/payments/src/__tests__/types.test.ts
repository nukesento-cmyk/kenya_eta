import { describe, it, expect } from "vitest";
import type { PaymentGateway, PaymentProvider } from "../types";

describe("payment types", () => {
  it("accepts a well-formed gateway implementation", () => {
    const providers: PaymentProvider[] = ["paystack", "flutterwave", "stripe"];
    expect(providers).toHaveLength(3);

    const gateway: PaymentGateway = {
      async createCheckout(input) {
        return {
          provider: "paystack",
          reference: input.reference,
          checkoutUrl: "https://example.test/checkout",
        };
      },
      async verifyPayment(reference) {
        return {
          reference,
          status: "successful",
          amountMinor: 100,
          currency: "KES",
        };
      },
    };
    expect(typeof gateway.createCheckout).toBe("function");
  });
});