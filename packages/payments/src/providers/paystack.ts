import {
    toRefundStatus,
    type CheckoutResult,
    type CreateCheckoutInput,
    type PaymentGateway,
    type RefundGateway,
    type RefundResult,
    type VerifyResult,
  } from "../types";
  
  const BASE = "https://api.paystack.co";
  
  function authHeader() {
    const key = process.env.PAYSTACK_SECRET_KEY;
    if (!key) throw new Error("PAYSTACK_SECRET_KEY is not set");
    return { Authorization: `Bearer ${key}` };
  }
  
  export class PaystackGateway implements PaymentGateway, RefundGateway {
    async createCheckout(input: CreateCheckoutInput): Promise<CheckoutResult> {
      const res = await fetch(`${BASE}/transaction/initialize`, {
        method: "POST",
        headers: {
          ...authHeader(),
          "content-type": "application/json",
        },
        body: JSON.stringify({
          email: input.customerEmail,
          amount: input.amountMinor,
          currency: input.currency,
          reference: input.reference,
          callback_url: input.returnUrl,
          metadata: { orderId: input.orderId },
        }),
      });
  
      const body = await res.json();
      if (!res.ok || !body.status) {
        throw new Error(
          `Paystack init failed: ${body.message ?? res.statusText}`,
        );
      }
  
      return {
        provider: "paystack",
        reference: input.reference,
        checkoutUrl: body.data.authorization_url,
      };
    }
  
    async verifyPayment(reference: string): Promise<VerifyResult> {
      const res = await fetch(`${BASE}/transaction/verify/${reference}`, {
        method: "GET",
        headers: authHeader(),
      });
  
      const body = await res.json();
      if (!res.ok || !body.status) {
        return {
          reference,
          status: "failed",
          amountMinor: 0,
          currency: "",
        };
      }
  
      const data = body.data;
      const status: VerifyResult["status"] =
        data.status === "success"
          ? "successful"
          : data.status === "abandoned" || data.status === "failed"
            ? "failed"
            : "pending";
  
      return {
        reference: data.reference,
        status,
        amountMinor: data.amount,
        currency: data.currency,
      };
    }
  
    async createRefund(input: {
      reference: string;
      amountMinor?: number;
      merchantNote?: string;
    }): Promise<RefundResult> {
      const res = await fetch(`${BASE}/refund`, {
        method: "POST",
        headers: { ...authHeader(), "content-type": "application/json" },
        body: JSON.stringify({
          transaction: input.reference,
          ...(input.amountMinor !== undefined ? { amount: input.amountMinor } : {}),
          ...(input.merchantNote ? { merchant_note: input.merchantNote } : {}),
        }),
      });

      const body = await res.json();
      if (!res.ok || !body.status) {
        throw new Error(`Paystack refund failed: ${body.message ?? res.statusText}`);
      }

      const data = body.data;
      return {
        providerRefundId: String(data.id),
        status: toRefundStatus(String(data.status)) ?? "pending",
        amountMinor: Number(data.amount),
        currency: String(data.currency),
      };
    }
  }
