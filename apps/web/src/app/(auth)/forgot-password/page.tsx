import { Suspense } from "react";
import { AuthCard, AuthField, AuthLink, AuthMessage } from "../_components/auth-ui";
import { SubmitButton } from "../_components/submit-button";
import { forgotPasswordAction } from "./actions";

// The form is built ahead of time; only the message after sending depends on
// the address (?message= / ?error=), so it's read inside Suspense.
async function Feedback({ searchParams }: { searchParams: Promise<{ message?: string; error?: string }> }) {
  const { message, error } = await searchParams;
  return <AuthMessage error={error} message={message} />;
}

export default function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string; error?: string }>;
}) {
  return (
    <AuthCard
      title="Reset password"
      subtitle="Enter your email and we'll send you a reset link."
      footer={
        <>
          Remembered it? <AuthLink href="/sign-in">Back to sign in</AuthLink>
        </>
      }
    >
      <Suspense fallback={null}>
        <Feedback searchParams={searchParams} />
      </Suspense>
      <form action={forgotPasswordAction} className="mt-6 space-y-5">
        <AuthField id="email" label="Email" name="email" type="email" required autoComplete="email" />
        <SubmitButton pendingLabel="Sending…">Send reset link</SubmitButton>
      </form>
    </AuthCard>
  );
}
