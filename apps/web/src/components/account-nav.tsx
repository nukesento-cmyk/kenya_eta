import Link from "next/link";
import { getViewer } from "@/lib/auth";

/**
 * Right-hand side of the public header. Reads the session, so it's rendered
 * inside <Suspense> by PublicHeader.
 */
export async function AccountNav() {
  const viewer = await getViewer();

  if (!viewer) {
    return (
      <>
        <Link
          href="/sign-in"
          className="px-3 py-1.5 rounded-md border border-[var(--color-primary)]"
        >
          Sign in
        </Link>
        <Link
          href="/sign-up"
          className="px-3 py-1.5 rounded-md bg-[var(--color-primary)] text-[var(--color-primary-fg)]"
        >
          Get started
        </Link>
      </>
    );
  }

  return (
    <>
      {viewer.staffRole && (
        <Link href="/admin" className="hover:opacity-70">
          Staff area
        </Link>
      )}
      <Link
        href="/dashboard"
        className="px-3 py-1.5 rounded-md bg-[var(--color-primary)] text-[var(--color-primary-fg)]"
      >
        My cases
      </Link>
      <form action="/sign-out" method="post">
        <button className="hover:opacity-70" title={viewer.email}>
          Sign out
        </button>
      </form>
    </>
  );
}

/** Same width as the signed-out buttons, so the header doesn't jump. */
export function AccountNavFallback() {
  return <span aria-hidden="true" className="inline-block w-44 h-8" />;
}

/** Home page call to action: straight to a new case when signed in. */
export async function StartApplicationLink({ className }: { className: string }) {
  const viewer = await getViewer();
  return (
    <Link href={viewer ? "/cases/new" : "/sign-up"} className={className}>
      Start your application
    </Link>
  );
}
