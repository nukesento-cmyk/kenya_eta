import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthField, AuthLink, AuthMessage, AuthPage } from "../_components/auth-ui";
import { SubmitButton } from "../_components/submit-button";
import { forgotPasswordAction } from "./actions";

export const metadata: Metadata = { title: "Reset your password" };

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
    <AuthPage
      title="Reset your password"
      intro="Enter the email you signed up with and we'll send you a link to choose a new password."
      cardFooter={
        <>
          Remembered it? <AuthLink href="/sign-in">Back to sign in</AuthLink>
        </>
      }
    >
      <h2 className="sr-only">Send a reset link</h2>
      <Suspense fallback={null}>
        <Feedback searchParams={searchParams} />
      </Suspense>
      <form action={forgotPasswordAction} className="space-y-5">
        <AuthField id="email" label="Email" name="email" type="email" required autoComplete="email" />
        <SubmitButton pendingLabel="Sending…">Send reset link</SubmitButton>
      </form>
    </AuthPage>
  );
}
