import { Suspense } from "react";
import { connection } from "next/server";
import { PageHeader } from "@/components/page-header";
import { requireStaff } from "@/lib/auth";
import {
  PERMISSION_LABELS,
  ROLE_LABELS,
  STAFF_ROLES,
  permissionsFor,
} from "@/lib/permissions";
import { listStaff } from "@/features/admin/staff";
import { resetAuthenticatorAction, setRoleAction } from "./actions";

function RoleSelect({ value, label }: { value?: string; label: string }) {
  return (
    <select
      name="role"
      defaultValue={value}
      aria-label={label}
      className="px-2 py-1.5 rounded-md border border-[var(--color-muted)] bg-white text-sm"
    >
      {STAFF_ROLES.map((r) => (
        <option key={r} value={r}>
          {ROLE_LABELS[r]}
        </option>
      ))}
      <option value="none">Remove from staff</option>
    </select>
  );
}

async function Staff({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; done?: string }>;
}) {
  await connection();
  const [user, { error, done }] = await Promise.all([requireStaff("staff.manage"), searchParams]);
  const staff = await listStaff();

  return (
    <div className="space-y-10">
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      {done && (
        <p role="status" className="text-sm text-green-700">
          {done}
        </p>
      )}

      <section className="md:overflow-x-auto">
        <table className="stack-table w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-[var(--color-muted)] text-left">
              <th className="py-2 pr-4 font-medium">Person</th>
              <th className="py-2 pr-4 font-medium">Role</th>
              <th className="py-2 pr-4 font-medium">Authenticator</th>
              <th className="py-2 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {staff.map((s) => {
              const isMe = s.userId === user.id;
              return (
                <tr key={s.userId} className="border-b border-[var(--color-muted)] align-top">
                  <td data-label="Person" className="py-3 pr-4">
                    <p className="font-medium">{s.fullName ?? "—"}</p>
                    <p className="text-[var(--color-muted-fg)] break-all">{s.email}</p>
                  </td>
                  <td data-label="Role" className="py-3 pr-4">
                    {isMe ? (
                      <span>{ROLE_LABELS[s.role]} (you)</span>
                    ) : (
                      <form action={setRoleAction} className="flex flex-wrap gap-2">
                        <input type="hidden" name="email" value={s.email} />
                        <RoleSelect value={s.role} label={`Role for ${s.email}`} />
                        <button className="px-3 py-1.5 rounded-md border border-[var(--color-primary)]">
                          Save
                        </button>
                      </form>
                    )}
                  </td>
                  <td data-label="Authenticator" className="py-3 pr-4">{s.mfaReady ? "Set up" : "Not set up yet"}</td>
                  <td data-label="" className="py-3">
                    {!isMe && s.mfaReady && (
                      <form action={resetAuthenticatorAction}>
                        <input type="hidden" name="userId" value={s.userId} />
                        <input type="hidden" name="email" value={s.email} />
                        <button className="text-xs underline">Reset authenticator</button>
                      </form>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-[var(--color-muted-fg)]">
          You can&apos;t change your own role or reset your own authenticator; another
          admin has to. There is always at least one admin.
        </p>
      </section>

      <section className="space-y-3 max-w-xl">
        <h2 className="font-semibold">Add staff</h2>
        <p className="text-sm text-[var(--color-muted-fg)]">
          The person signs up on the site first, then you give their account a role
          here. They set up an authenticator app the first time they open the staff
          area.
        </p>
        <form action={setRoleAction} className="flex flex-wrap gap-2 text-sm">
          <input
            name="email"
            type="email"
            required
            placeholder="their account email"
            aria-label="Email of the account to add"
            className="flex-1 min-w-56 px-3 py-1.5 rounded-md border border-[var(--color-muted)] bg-white"
          />
          <RoleSelect value="reviewer" label="Role for new staff member" />
          <button className="px-3 py-1.5 rounded-md bg-[var(--color-primary)] text-[var(--color-primary-fg)] font-medium">
            Add
          </button>
        </form>
      </section>

      <section className="space-y-4">
        <h2 className="font-semibold">What each role can do</h2>
        <div className="grid md:grid-cols-2 gap-4">
          {STAFF_ROLES.map((r) => (
            <div key={r} className="p-4 rounded-lg border border-[var(--color-muted)] text-sm">
              <p className="font-medium mb-2">{ROLE_LABELS[r]}</p>
              <ul className="list-disc pl-5 space-y-1">
                {permissionsFor(r).map((p) => (
                  <li key={p}>{PERMISSION_LABELS[p]}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function AdminStaffPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; done?: string }>;
}) {
  return (
    <div>
      <PageHeader title="Staff" description="Who can use the staff area, and what they can do." />
      <Suspense fallback={<p className="text-sm text-[var(--color-muted-fg)]">Loading…</p>}>
        <Staff searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
