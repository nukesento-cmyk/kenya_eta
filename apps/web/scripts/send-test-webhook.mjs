// Sends signed, fake Paystack webhooks to your local app, so you can test
// payments and refunds without exposing localhost to Paystack.
//
// Usage (from apps/web):
//   Payment:  node --env-file=.env.local scripts/send-test-webhook.mjs <reference> <amountMinor> [eventId] [currency]
//   Refund:   node --env-file=.env.local scripts/send-test-webhook.mjs refund <reference> <status> [amountMinor] [currency]
//             status: pending | processing | needs-attention | processed | failed
//
// Examples:
//   ... send-test-webhook.mjs ETA-abc 250000 1001          # pays the order
//   ... send-test-webhook.mjs ETA-abc 250000 1001          # duplicate → no-op
//   ... send-test-webhook.mjs ETA-xyz 100 2002             # amount mismatch → not fulfilled
//   ... send-test-webhook.mjs refund ETA-abc processed 250000
import { createHmac } from "node:crypto";

const args = process.argv.slice(2);
let payload;

if (args[0] === "refund") {
  const [, reference, status, amount = "0", currency = "KES"] = args;
  if (!reference || !status) {
    console.error("Usage: send-test-webhook.mjs refund <reference> <status> [amountMinor] [currency]");
    process.exit(1);
  }
  payload = {
    event: `refund.${status}`,
    data: { status, transaction_reference: reference, refund_reference: null, amount, currency },
  };
} else {
  const [reference, amount, eventId = String(Date.now()), currency = "KES"] = args;
  if (!reference || !amount) {
    console.error("Usage: send-test-webhook.mjs <reference> <amountMinor> [eventId] [currency]");
    process.exit(1);
  }
  payload = {
    event: "charge.success",
    data: { id: Number(eventId), reference, amount: Number(amount), currency, status: "success" },
  };
}

const secret = process.env.PAYSTACK_SECRET_KEY;
if (!secret) {
  console.error("PAYSTACK_SECRET_KEY is not set (did you pass --env-file=.env.local?)");
  process.exit(1);
}

const body = JSON.stringify(payload);
const signature = createHmac("sha512", secret).update(body).digest("hex");
const url = process.env.WEBHOOK_URL ?? "http://localhost:3000/api/webhooks/paystack";

const res = await fetch(url, {
  method: "POST",
  headers: { "content-type": "application/json", "x-paystack-signature": signature },
  body,
});
console.log(res.status, await res.text());
