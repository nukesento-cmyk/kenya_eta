import { Suspense } from "react";
import Link from "next/link";
import { signInAction } from "./actions";
import { SignInFeedback } from "./sign-in-feedback";

export default function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  return (
    <div>
      <h1 className="text-2xl font-semibold">Sign in</h1>
      <p className="mt-2 text-sm text-[var(--color-muted-fg)]">
        New here?{" "}
        <Link href="/sign-up" className="text-[var(--color-primary)] underline">
          Create an account
        </Link>
      </p>

      {/* searchParams  */}
      <Suspense fallback={null}>
        <SignInFeedback searchParams={searchParams} />
      </Suspense>

      <form action={signInAction} className="mt-6 space-y-4">
        <Suspense fallback={null}>
          <NextField searchParams={searchParams} />
        </Suspense>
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
        <label className="block">
          <span className="text-sm font-medium">Password</span>
          <input
            name="password"
            type="password"
            required
            autoComplete="current-password"
            className="mt-1 w-full px-3 py-2 rounded-md border border-[var(--color-muted)] bg-white"
          />
        </label>
        <button
          type="submit"
          className="w-full px-4 py-2 rounded-md bg-[var(--color-primary)] text-[var(--color-primary-fg)] font-medium"
        >
          Sign in
        </button>
        <p className="text-sm text-center">
          <Link href="/forgot-password" className="text-[var(--color-muted-fg)] underline">
            Forgot password?
          </Link>
        </p>
      </form>
    </div>
  );
}
/** Where to go after signing in (set by the proxy); the action checks it's a local path. */
async function NextField({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return <input type="hidden" name="next" value={next ?? ""} />;
}
