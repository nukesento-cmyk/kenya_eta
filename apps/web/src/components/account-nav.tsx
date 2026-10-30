import Link from "next/link";
import { connection } from "next/server";
import { getViewer } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/permissions";
import { AccountMenu } from "./account-menu";

// Account actions, kept apart from the public site's menus. They depend on
// who's signed in, so each is rendered inside <Suspense> and per request
// (reading the session checks the clock, which can't be prerendered).

/** Right side of the header. On phones only the main action shows. */
export async function AccountNav() {
  await connection();
  const viewer = await getViewer();

  if (!viewer) {
    return (
      <>
        <Link
          href="/sign-in"
          className="rounded-full px-3.5 py-2 text-sm text-[color-mix(in_srgb,var(--color-fg)_72%,transparent)] transition-colors hover:text-[var(--color-fg)]"
        >
          Sign in
        </Link>
        <Link href="/sign-up" className="btn-primary hidden min-h-0 rounded-full px-4 py-2 sm:inline-flex lg:hidden xl:inline-flex">
          Get started
        </Link>
      </>
    );
  }

  return (
    <>
      <Link href="/dashboard" className="btn-primary min-h-0 rounded-full px-4 py-2">
        My cases
      </Link>
      <div className="hidden lg:block">
        <AccountMenu email={viewer.email} staffLabel={viewer.staffRole ? ROLE_LABELS[viewer.staffRole] : null} />
      </div>
    </>
  );
}

/** The account block at the top of the phone/tablet drawer. */
export async function DrawerAccount() {
  await connection();
  const viewer = await getViewer();

  if (!viewer) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-[var(--color-muted-fg)]">Prepare your Kenya eTA with guidance and a careful check.</p>
        <div className="flex gap-2">
          <Link href="/sign-up" className="btn-primary min-h-0 flex-1 rounded-full py-2.5">Get started</Link>
          <Link href="/sign-in" className="btn-secondary min-h-0 flex-1 rounded-full py-2.5">Sign in</Link>
        </div>
      </div>
    );
  }

  const link = "rounded-full px-3 py-1.5 text-sm transition-colors hover:bg-[var(--color-bg)]";
  return (
    <div className="space-y-3">
      <p className="truncate text-xs text-[var(--color-muted-fg)]">Signed in as {viewer.email}</p>
      <Link href="/dashboard" className="btn-primary min-h-0 w-full rounded-full py-2.5">My cases</Link>
      <div className="flex flex-wrap items-center gap-1">
        <Link href="/account" className={link}>Settings</Link>
        {viewer.staffRole && <Link href="/admin" className={link}>Staff area</Link>}
        <form action="/sign-out" method="post">
          <button className={link}>Sign out</button>
        </form>
      </div>
    </div>
  );
}

/** Keeps the space while the account actions load, so the header doesn't jump. */
export function AccountNavFallback() {
  return <span aria-hidden="true" className="inline-block h-9 w-20 sm:w-44" />;
}

/** Home page call to action: straight to a new case when signed in. */
export async function StartApplicationLink({
  className,
  label = "Start your application",
}: {
  className: string;
  label?: string;
}) {
  await connection();
  const viewer = await getViewer();
  return (
    <Link href={viewer ? "/cases/new" : "/sign-up"} className={className}>
      {label}
    </Link>
  );
}
