"use client";

import { useActionState } from "react";
import { CircleCheck } from "lucide-react";
import { CONTACT_TOPICS } from "@/features/contact/topics";
import { contactAction, type ContactState } from "./actions";

const INITIAL: ContactState = { status: "idle" };

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 text-sm text-amber-800">
      {message}
    </p>
  );
}

export function ContactForm() {
  const [state, action, pending] = useActionState(contactAction, INITIAL);

  if (state.status === "sent") {
    return (
      <div role="status" className="app-card flex items-start gap-4 p-6">
        <CircleCheck aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-[var(--app-green-ink)]" />
        <div>
          <h2 className="font-semibold">Message sent</h2>
          <p className="mt-1 text-sm text-[var(--color-muted-fg)]">
            Thanks. We&apos;ll reply to <strong className="text-[var(--color-fg)]">{state.email}</strong>.
          </p>
        </div>
      </div>
    );
  }

  const errors = state.status === "error" ? state.errors : {};
  const values = state.status === "error" ? state.values : undefined;
  const field = (name: keyof typeof errors) => ({
    "aria-invalid": errors[name] ? (true as const) : undefined,
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
  });

  return (
    // key: a failed attempt re-mounts the fields with what was typed.
    <form action={action} key={JSON.stringify(values ?? {})} noValidate className="app-card space-y-5 p-6">
      {state.status === "error" && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          {state.message}
        </p>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="block">
          <label htmlFor="contact-name" className="text-sm font-medium">Your name</label>
          <input id="contact-name" name="name" autoComplete="name" required maxLength={100} defaultValue={values?.name} className="app-input mt-1.5" {...field("name")} />
          <FieldError id="name-error" message={errors.name} />
        </div>
        <div className="block">
          <label htmlFor="contact-email" className="text-sm font-medium">Email</label>
          <input id="contact-email" name="email" type="email" autoComplete="email" required defaultValue={values?.email} className="app-input mt-1.5" {...field("email")} />
          <FieldError id="email-error" message={errors.email} />
        </div>
      </div>

      <div className="block">
        <label htmlFor="contact-topic" className="text-sm font-medium">What is it about?</label>
        <select id="contact-topic" name="topic" required defaultValue={values?.topic ?? ""} className="app-input mt-1.5" {...field("topic")}>
          <option value="" disabled>
            Choose a topic
          </option>
          {Object.entries(CONTACT_TOPICS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <FieldError id="topic-error" message={errors.topic} />
      </div>

      <div className="block">
        <label htmlFor="contact-caseReference" className="text-sm font-medium">Case reference (optional)</label>
        <input id="contact-caseReference" name="caseReference" maxLength={64} defaultValue={values?.caseReference} className="app-input mt-1.5" {...field("caseReference")} />
        <span className="mt-1.5 block text-xs text-[var(--color-muted-fg)]">From your receipt or the address of your case page.</span>
        <FieldError id="caseReference-error" message={errors.caseReference} />
      </div>

      <div className="block">
        <label htmlFor="contact-message" className="text-sm font-medium">Message</label>
        <textarea id="contact-message" name="message" required rows={6} maxLength={4000} defaultValue={values?.message} className="app-input mt-1.5 py-2.5" {...field("message")} />
        <span className="mt-1.5 block text-xs text-[var(--color-muted-fg)]">
          Please don&apos;t include passport numbers or card details. Upload documents in your case instead.
        </span>
        <FieldError id="message-error" message={errors.message} />
      </div>

      {/* Bots fill every field; people never see this one. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <button type="submit" className="btn-primary" disabled={pending}>
        {pending ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}
