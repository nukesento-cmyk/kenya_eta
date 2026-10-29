import Link from "next/link";

export default function AccountDeletedPage() {
  return (
    <section className="max-w-xl mx-auto px-4 py-24 text-center space-y-4">
      <h1 className="text-2xl font-semibold">Your account has been deleted</h1>
      <p className="text-sm text-[var(--color-muted-fg)]">
        Your documents, answers, messages and sign-in are gone. We keep anonymous
        payment records only because tax law requires it.
      </p>
      <Link href="/" className="inline-block text-sm underline">
        Back to the home page
      </Link>
    </section>
  );
}
