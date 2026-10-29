export default function VerifyEmailPage() {
    return (
      <div className="text-center">
        <h1 className="text-2xl font-semibold">Check your email</h1>
        <p className="mt-4 text-sm text-[var(--color-muted-fg)]">
          We sent you a verification link. Click it to activate your account.
        </p>
        <p className="mt-4 text-xs text-[var(--color-muted-fg)]">
          Didn't receive it? Check spam, or request another link from the sign-in page.
        </p>
      </div>
    );
  }