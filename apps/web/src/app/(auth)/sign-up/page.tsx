import { Suspense } from "react";
import Link from "next/link";
import { signUpAction } from "./actions";
import { SignUpFeedback } from "./sign-up-feedback";

export default function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  return (
    <div>
      <h1 className="text-2xl font-semibold">Create your account</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Already have one?{" "}
        <Link href="/sign-in" className="text-primary underline">
          Sign in
        </Link>
      </p>
      <Suspense fallback={null}>
        <SignUpFeedback searchParams={searchParams} />
      </Suspense>

      <form action={signUpAction} className="mt-6 space-y-4">
        <label className="block">
          <span className="text-sm font-medium">Full name</span>
          <input
            name="fullName"
            type="text"
            required
            autoComplete="name"
            className="mt-1 w-full px-3 py-2 rounded-md border border-input bg-background"
          />
        </label>
        <label className="block">
          <span className="text-sm font-medium">Email</span>
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            className="mt-1 w-full px-3 py-2 rounded-md border border-input bg-background"
          />
        </label>
        <label className="block">
          <span className="text-sm font-medium">Password</span>
          <input
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            className="mt-1 w-full px-3 py-2 rounded-md border border-input bg-background"
          />
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input name="acceptTerms" type="checkbox" required className="mt-1" />
          <span>
            I agree to the{" "}
            <Link href="/terms" target="_blank" className="text-primary underline">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" target="_blank" className="text-primary underline">
              Privacy Notice
            </Link>
            .
          </span>
        </label>
        <button
          type="submit"
          className="w-full px-4 py-2 rounded-md bg-primary text-primary-foreground font-medium"
        >
          Create account
        </button>
      </form>
    </div>
  );
}