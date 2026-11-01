import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getStaffRole } from "@/lib/permissions";
import { StaffMfa } from "@/components/staff-mfa";
import { AuthPage } from "../_components/auth-ui";

async function Gate() {
  await connection();
  const user = await requireUser();
  // Only staff need (or can use) this page.
  if (!(await getStaffRole(user.id))) redirect("/dashboard");
  return <StaffMfa />;
}

export default function StaffVerificationPage() {
  return (
    <AuthPage
      title="Staff verification"
      intro="Staff accounts need a code from an authenticator app (Google Authenticator, 1Password, Authy…) every time you sign in."
      aside={null}
    >
      <Suspense fallback={<p className="text-sm">Loading…</p>}>
        <Gate />
      </Suspense>
    </AuthPage>
  );
}
