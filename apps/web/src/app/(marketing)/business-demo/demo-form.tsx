"use client";

import { useActionState } from "react";
import { CircleCheck } from "lucide-react";
import { ORGANISATION_TYPES, VOLUMES } from "@/features/contact/demo-options";
import { demoAction, type DemoState } from "./actions";

const INITIAL: DemoState = { status: "idle" };

export function DemoForm() {
  const [state, action, pending] = useActionState(demoAction, INITIAL);

  if (state.status === "sent") {
    return (
      <div role="status" className="app-card flex items-start gap-4 p-6">
        <CircleCheck aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-[var(--app-green-ink)]" />
        <div>
          <h2 className="font-semibold">Thanks, we&apos;ll be in touch</h2>
          <p className="mt-1 text-sm text-[var(--color-muted-fg)]">
            We&apos;ll write to <strong className="text-[var(--color-fg)]">{state.email}</strong> to arrange a time.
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
  const Err = ({ name }: { name: keyof typeof errors }) =>
    errors[name] ? (
      <p id={`${name}-error`} className="mt-1.5 text-sm text-amber-800">
        {errors[name]}
      </p>
    ) : null;

  return (
    <form action={action} key={JSON.stringify(values ?? {})} noValidate className="app-card space-y-5 p-6">
      {state.status === "error" && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          {state.message}
        </p>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="block">
          <label htmlFor="demo-name" className="text-sm font-medium">Your name</label>
          <input id="demo-name" name="name" autoComplete="name" defaultValue={values?.name} className="app-input mt-1.5" {...field("name")} />
          <Err name="name" />
        </div>
        <div className="block">
          <label htmlFor="demo-email" className="text-sm font-medium">Work email</label>
          <input id="demo-email" name="email" type="email" autoComplete="email" defaultValue={values?.email} className="app-input mt-1.5" {...field("email")} />
          <Err name="email" />
        </div>
      </div>
      <div className="block">
        <label htmlFor="demo-organisation" className="text-sm font-medium">Organisation</label>
        <input id="demo-organisation" name="organisation" autoComplete="organization" defaultValue={values?.organisation} className="app-input mt-1.5" {...field("organisation")} />
        <Err name="organisation" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="block">
          <label htmlFor="demo-type" className="text-sm font-medium">Type of organisation</label>
          <select id="demo-type" name="type" defaultValue={values?.type ?? ""} className="app-input mt-1.5" {...field("type")}>
            <option value="" disabled>
              Choose one
            </option>
            {Object.entries(ORGANISATION_TYPES).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <Err name="type" />
        </div>
        <div className="block">
          <label htmlFor="demo-volume" className="text-sm font-medium">Travelers to Kenya a month</label>
          <select id="demo-volume" name="volume" defaultValue={values?.volume ?? ""} className="app-input mt-1.5" {...field("volume")}>
            <option value="" disabled>
              Roughly
            </option>
            {VOLUMES.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
          <Err name="volume" />
        </div>
      </div>
      <div className="block">
        <label htmlFor="demo-message" className="text-sm font-medium">Anything we should know? (optional)</label>
        <textarea id="demo-message" name="message" rows={4} maxLength={2000} defaultValue={values?.message} className="app-input mt-1.5 py-2.5" {...field("message")} />
        <Err name="message" />
      </div>
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <button type="submit" className="btn-primary" disabled={pending}>
        {pending ? "Sending…" : "Request a demo"}
      </button>
    </form>
  );
}
