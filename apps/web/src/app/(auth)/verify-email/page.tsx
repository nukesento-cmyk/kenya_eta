import { AuthCard, AuthLink } from "../_components/auth-ui";

export default function VerifyEmailPage() {
  return (
    <AuthCard
      title="Check your email"
      subtitle="We sent you a link to confirm your address. Open it on this device to activate your account."
      footer={
        <>
          Already confirmed? <AuthLink href="/sign-in">Sign in</AuthLink>
        </>
      }
    >
      <p className="mt-5 text-sm text-[var(--color-muted-fg)]">
        Didn&apos;t get it after a few minutes? Check your spam or promotions folder.
      </p>
    </AuthCard>
  );
}
