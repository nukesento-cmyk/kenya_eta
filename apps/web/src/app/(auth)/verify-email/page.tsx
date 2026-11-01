import type { Metadata } from "next";
import { MailCheck } from "lucide-react";
import { AuthLink, AuthPage } from "../_components/auth-ui";

export const metadata: Metadata = { title: "Check your email" };

export default function VerifyEmailPage() {
  return (
    <AuthPage
      title="Check your email"
      intro="One last step: confirm your address so we can keep you updated about your application."
      cardFooter={
        <>
          Already confirmed? <AuthLink href="/sign-in">Sign in</AuthLink>
        </>
      }
    >
      <div className="flex items-start gap-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--app-green-tint)]">
          <MailCheck aria-hidden="true" className="size-5 text-[var(--app-green-ink)]" strokeWidth={1.75} />
        </span>
        <div className="text-sm leading-6">
          <h2 className="font-medium">We&apos;ve sent you a confirmation link</h2>
          <p className="mt-1 text-[var(--color-muted-fg)]">
            Open it on this device to activate your account. It can take a minute or two to arrive. If it
            doesn&apos;t, check your spam or promotions folder.
          </p>
        </div>
      </div>
    </AuthPage>
  );
}
