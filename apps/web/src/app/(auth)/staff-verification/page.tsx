import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getStaffRole } from "@/lib/permissions";
import { StaffMfa } from "@/components/staff-mfa";

async function Gate() {
  await connection();
  const user = await requireUser();
  // Only staff need (or can use) this page.
  if (!(await getStaffRole(user.id))) redirect("/dashboard");
  return <StaffMfa />;
}

export default function StaffVerificationPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold">Staff verification</h1>
      <p className="mt-2 text-sm text-[var(--color-muted-fg)]">
        Staff accounts need a code from an authenticator app (Google Authenticator,
        1Password, Authy…) every time you sign in.
      </p>
      <Suspense fallback={<p className="mt-6 text-sm">Loading…</p>}>
        <Gate />
      </Suspense>
    </div>
  );
}
