"use server";

import { after } from "next/server";
import { sendOutboxEmail } from "@/features/notifications/outbox";
import { submitContact, validateContact, type ContactErrors, type ContactInput } from "@/features/contact/service";

export type ContactState =
  | { status: "idle" }
  | { status: "sent"; email: string }
  | { status: "error"; message: string; errors: ContactErrors; values: ContactInput };

export async function contactAction(_prev: ContactState, formData: FormData): Promise<ContactState> {
  const values: ContactInput = {
    name: String(formData.get("name") ?? "").trim(),
    email: String(formData.get("email") ?? "").trim(),
    topic: String(formData.get("topic") ?? ""),
    caseReference: String(formData.get("caseReference") ?? "").trim(),
    message: String(formData.get("message") ?? "").trim(),
  };

  // Hidden field people never see; bots fill it. Pretend it worked.
  if (String(formData.get("website") ?? "") !== "") return { status: "sent", email: values.email };

  const errors = validateContact(values);
  if (Object.keys(errors).length > 0) {
    return { status: "error", message: "Please fix the highlighted fields.", errors, values };
  }

  const result = await submitContact(values);
  if ("limited" in result) {
    return {
      status: "error",
      message: "We've received several messages from you recently. We'll reply to those first; please try again in an hour.",
      errors: {},
      values,
    };
  }

  // Send after the response; if it fails, the outbox retries it.
  after(async () => {
    try {
      await sendOutboxEmail(result.id);
    } catch (err) {
      console.error("[contact] send failed:", err instanceof Error ? err.message : err);
    }
  });
  return { status: "sent", email: values.email };
}
