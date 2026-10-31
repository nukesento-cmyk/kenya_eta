import { Suspense } from "react";
import { forgotPasswordAction } from "./actions";

// The form is built ahead of time; only the message after sending depends on
// the address (?message= / ?error=), so it's read inside Suspense.
async function Feedback({ searchParams }: { searchParams: Promise<{ message?: string; error?: string }> }) {
  const { message, error } = await searchParams;
  return (
    <>
      {error && (
        <p role="alert" className="mt-4 p-3 rounded-md bg-red-50 text-red-700 text-sm">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="mt-4 p-3 rounded-md bg-green-50 text-green-700 text-sm">
          {message}
        </p>
      )}
    </>
  );
}

export default function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string; error?: string }>;
}) {
  return (
    <div>
      <h1 className="text-2xl font-semibold">Reset password</h1>
      <p className="mt-2 text-sm text-[var(--color-muted-fg)]">
        Enter your email and we&apos;ll send you a reset link.
      </p>
      <Suspense fallback={null}>
        <Feedback searchParams={searchParams} />
      </Suspense>
      <form action={forgotPasswordAction} className="mt-6 space-y-4">
        <label className="block">
          <span className="text-sm font-medium">Email</span>
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            className="mt-1 w-full px-3 py-2 rounded-md border border-[var(--color-muted)] bg-white"
          />
        </label>
        <button
          type="submit"
          className="w-full px-4 py-2 rounded-md bg-[var(--color-primary)] text-[var(--color-primary-fg)] font-medium"
        >
          Send reset link
        </button>
      </form>
    </div>
  );
}
