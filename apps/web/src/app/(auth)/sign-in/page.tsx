import { Suspense } from "react";
import { AuthCard, AuthField, AuthLink } from "../_components/auth-ui";
import { SubmitButton } from "../_components/submit-button";
import { signInAction } from "./actions";
import { SignInFeedback } from "./sign-in-feedback";

export default function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  return (
    <AuthCard
      title="Sign in"
      subtitle="Welcome back. Sign in to see your cases and messages."
      footer={
        <>
          New here? <AuthLink href="/sign-up">Create an account</AuthLink>
        </>
      }
    >
      <Suspense fallback={null}>
        <SignInFeedback searchParams={searchParams} />
      </Suspense>

      <form action={signInAction} className="mt-6 space-y-5">
        <Suspense fallback={null}>
          <NextField searchParams={searchParams} />
        </Suspense>
        <AuthField id="email" label="Email" name="email" type="email" required autoComplete="email" />
        <div>
          <AuthField
            id="password"
            label="Password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
          />
          <p className="mt-2 text-right text-sm">
            <AuthLink href="/forgot-password">Forgot password?</AuthLink>
          </p>
        </div>
        <SubmitButton pendingLabel="Signing in…">Sign in</SubmitButton>
      </form>
    </AuthCard>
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
