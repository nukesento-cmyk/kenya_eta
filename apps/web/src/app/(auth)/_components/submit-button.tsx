"use client";

import { useFormStatus } from "react-dom";

/** Full-width primary button that disables itself while the form is sending. */
export function SubmitButton({ children, pendingLabel }: { children: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-disabled={pending} className="btn-primary w-full">
      {pending ? pendingLabel : children}
    </button>
  );
}
