import { Suspense } from "react";
import Link from "next/link";
import { AuthCard, AuthField, AuthLink } from "../_components/auth-ui";
import { SubmitButton } from "../_components/submit-button";
import { signUpAction } from "./actions";
import { SignUpFeedback } from "./sign-up-feedback";

export default function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  return (
    <AuthCard
      title="Create your account"
      subtitle="It takes a minute. We'll email you a link to confirm your address."
      footer={
        <>
          Already have an account? <AuthLink href="/sign-in">Sign in</AuthLink>
        </>
      }
    >
      <Suspense fallback={null}>
        <SignUpFeedback searchParams={searchParams} />
      </Suspense>

      <form action={signUpAction} className="mt-6 space-y-5">
        <AuthField id="fullName" label="Full name" name="fullName" type="text" required autoComplete="name" />
        <AuthField id="email" label="Email" name="email" type="email" required autoComplete="email" />
        <AuthField
          id="password"
          label="Password"
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          hint="At least 8 characters."
        />
        <label className="flex items-start gap-3 text-sm">
          <input name="acceptTerms" type="checkbox" required className="mt-0.5 size-4 shrink-0 accent-[var(--color-primary)]" />
          <span>
            I agree to the{" "}
            <Link href="/terms" target="_blank" className="font-medium text-[var(--color-primary)] underline underline-offset-4">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" target="_blank" className="font-medium text-[var(--color-primary)] underline underline-offset-4">
              Privacy Notice
            </Link>
            .
          </span>
        </label>
        <SubmitButton pendingLabel="Creating account…">Create account</SubmitButton>
      </form>
    </AuthCard>
  );
}
