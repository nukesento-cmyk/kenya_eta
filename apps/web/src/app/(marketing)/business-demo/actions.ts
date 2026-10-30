"use server";

import { after } from "next/server";
import { sendOutboxEmail } from "@/features/notifications/outbox";
import { submitDemoRequest, validateDemo, type DemoErrors, type DemoInput } from "@/features/contact/demo";

export type DemoState =
  | { status: "idle" }
  | { status: "sent"; email: string }
  | { status: "error"; message: string; errors: DemoErrors; values: DemoInput };

export async function demoAction(_prev: DemoState, formData: FormData): Promise<DemoState> {
  const values: DemoInput = {
    name: String(formData.get("name") ?? "").trim(),
    email: String(formData.get("email") ?? "").trim(),
    organisation: String(formData.get("organisation") ?? "").trim(),
    type: String(formData.get("type") ?? ""),
    volume: String(formData.get("volume") ?? ""),
    message: String(formData.get("message") ?? "").trim(),
  };
  if (String(formData.get("website") ?? "") !== "") return { status: "sent", email: values.email };

  const errors = validateDemo(values);
  if (Object.keys(errors).length > 0) {
    return { status: "error", message: "Please fix the highlighted fields.", errors, values };
  }
  const result = await submitDemoRequest(values);
  if ("limited" in result) {
    return { status: "error", message: "We've already received your request. We'll be in touch soon.", errors: {}, values };
  }
  after(async () => {
    try {
      await sendOutboxEmail(result.id);
    } catch (err) {
      console.error("[demo] send failed:", err instanceof Error ? err.message : err);
    }
  });
  return { status: "sent", email: values.email };
}
