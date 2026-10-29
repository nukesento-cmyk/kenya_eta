export type PaymentProvider = "paystack" | "flutterwave" | "stripe";

export interface CreateCheckoutInput {
  orderId: string;
  reference: string;
  amountMinor: number;
  currency: "KES" | "USD";
  customerEmail: string;
  returnUrl: string;
}

export interface CheckoutResult {
  provider: PaymentProvider;
  reference: string;
  checkoutUrl: string;
}

export interface VerifyResult {
  reference: string;
  status: "successful" | "pending" | "failed";
  amountMinor: number;
  currency: string;
}

export interface PaymentGateway {
  createCheckout(input: CreateCheckoutInput): Promise<CheckoutResult>;
  verifyPayment(reference: string): Promise<VerifyResult>;
}
export type RefundStatus =
  | "pending"
  | "processing"
  | "needs_attention"
  | "processed"
  | "failed";

export interface RefundResult {
  providerRefundId: string;
  status: RefundStatus;
  amountMinor: number;
  currency: string;
}

export interface RefundGateway {
  /** Full refund when amountMinor is omitted. */
  createRefund(input: {
    reference: string;
    amountMinor?: number;
    merchantNote?: string;
  }): Promise<RefundResult>;
}

/** Maps Paystack's refund status strings ("needs-attention") to ours. */
export function toRefundStatus(value: string): RefundStatus | null {
  switch (value) {
    case "pending":
    case "processing":
    case "processed":
    case "failed":
      return value;
    case "needs-attention":
      return "needs_attention";
    default:
      return null;
  }
}
