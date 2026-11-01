import { Suspense } from "react";
import { AuthCard, AuthField, AuthMessage } from "../_components/auth-ui";
import { SubmitButton } from "../_components/submit-button";
import { resetPasswordAction } from "./actions";

// Reached from the reset email: /callback signs the person in, then sends them here.
async function Feedback({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return <AuthMessage error={error} />;
}

export default function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return (
    <AuthCard title="Choose a new password" subtitle="Pick something you don't use on other sites.">
      <Suspense fallback={null}>
        <Feedback searchParams={searchParams} />
      </Suspense>
      <form action={resetPasswordAction} className="mt-6 space-y-5">
        <AuthField
          id="password"
          label="New password"
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          hint="At least 8 characters."
        />
        <AuthField
          id="confirmPassword"
          label="Confirm new password"
          name="confirmPassword"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
        />
        <SubmitButton pendingLabel="Saving…">Save new password</SubmitButton>
      </form>
    </AuthCard>
  );
}
