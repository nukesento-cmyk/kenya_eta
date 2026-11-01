import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthField, AuthLink, AuthPage } from "../_components/auth-ui";
import { SubmitButton } from "../_components/submit-button";
import { signInAction } from "./actions";
import { SignInFeedback } from "./sign-in-feedback";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  return (
    <AuthPage
      title="Welcome back"
      intro="Sign in to pick up your application where you left off, check messages from your reviewer and see your case status."
      cardFooter={
        <>
          New here? <AuthLink href="/sign-up">Create an account</AuthLink>
        </>
      }
    >
      <h2 className="sr-only">Sign in</h2>
      <Suspense fallback={null}>
        <SignInFeedback searchParams={searchParams} />
      </Suspense>

      <form action={signInAction} className="space-y-5">
        <Suspense fallback={null}>
          <NextField searchParams={searchParams} />
        </Suspense>
        <AuthField id="email" label="Email" name="email" type="email" required autoComplete="email" />
        <AuthField
          id="password"
          label="Password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          labelAction={<AuthLink href="/forgot-password">Forgot password?</AuthLink>}
        />
        <SubmitButton pendingLabel="Signing in…">Sign in</SubmitButton>
      </form>
    </AuthPage>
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
