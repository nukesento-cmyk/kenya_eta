import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { AuthField, AuthLink, AuthPage } from "../_components/auth-ui";
import { SubmitButton } from "../_components/submit-button";
import { signUpAction } from "./actions";
import { SignUpFeedback } from "./sign-up-feedback";

export const metadata: Metadata = { title: "Create your account" };

const inlineLink = "font-medium text-[var(--color-primary)] underline underline-offset-4";

export default function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  return (
    <AuthPage
      title="Create your account"
      intro="Get a checklist built for your trip, upload documents securely and have a person check everything before you submit. We'll email you a link to confirm your address."
      cardFooter={
        <>
          Already have an account? <AuthLink href="/sign-in">Sign in</AuthLink>
        </>
      }
    >
      <h2 className="sr-only">Your details</h2>
      <Suspense fallback={null}>
        <SignUpFeedback searchParams={searchParams} />
      </Suspense>

      <form action={signUpAction} className="space-y-5">
        <AuthField
          id="fullName"
          label="Full name"
          name="fullName"
          type="text"
          required
          autoComplete="name"
        />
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
        <label className="flex items-start gap-3 text-sm leading-6">
          <input
            name="acceptTerms"
            type="checkbox"
            required
            className="mt-1 size-4 shrink-0 accent-[var(--color-primary)]"
          />
          <span>
            I agree to the{" "}
            <Link href="/terms" target="_blank" className={inlineLink}>
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" target="_blank" className={inlineLink}>
              Privacy Notice
            </Link>
            .
          </span>
        </label>
        <SubmitButton pendingLabel="Creating account…">Create account</SubmitButton>
      </form>
    </AuthPage>
  );
}
