import { forgotPasswordAction } from "./actions";

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string; error?: string }>;
}) {
  const { message, error } = await searchParams;
  return (
    <div>
      <h1 className="text-2xl font-semibold">Reset password</h1>
      <p className="mt-2 text-sm text-[var(--color-muted-fg)]">
        Enter your email and we'll send you a reset link.
      </p>
      {error && <p className="mt-4 p-3 rounded-md bg-red-50 text-red-700 text-sm">{error}</p>}
      {message && <p className="mt-4 p-3 rounded-md bg-green-50 text-green-700 text-sm">{message}</p>}
      <form action={forgotPasswordAction} className="mt-6 space-y-4">
        <input
          name="email"
          type="email"
          required
          className="w-full px-3 py-2 rounded-md border border-[var(--color-muted)] bg-white"
        />
        <button
          type="submit"
          className="w-full px-4 py-2 rounded-md bg-[var(--color-primary)] text-[var(--color-primary-fg)] font-medium"
        >
          Send reset link
        </button>
      </form>
    </div>
  );
}