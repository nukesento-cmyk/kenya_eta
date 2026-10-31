import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { formatWhen } from "@/lib/format-when";
import { getMembership, listMembers, listPendingInvites } from "@/features/org/organizations";
import { OrgFrame } from "@/components/org/org-frame";
import { changeRoleAction, inviteMemberAction, removeMemberAction, revokeInviteAction } from "../actions";
import { PageLoader } from "@/components/approval-loader";

type Params = { error?: string; done?: string };

async function Team({ searchParams }: { searchParams: Promise<Params> }) {
  await connection();
  const [user, params] = await Promise.all([requireUser(), searchParams]);
  const membership = await getMembership(user.id);
  if (!membership) redirect("/org");
  const owner = membership.role === "owner";
  const [members, invites] = await Promise.all([
    listMembers(membership.organizationId),
    owner ? listPendingInvites(membership.organizationId) : Promise.resolve([]),
  ]);

  return (
    <OrgFrame membership={membership} params={params}>
      {owner && !membership.suspended && (
        <form action={inviteMemberAction} className="app-card space-y-4 p-6">
          <div>
            <h2 className="font-semibold">Invite someone</h2>
            <p className="mt-1 text-sm text-[var(--color-muted-fg)]">
              Members start and manage the organisation&apos;s cases and pay for them. Owners can also invite and remove people.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="sm:flex-1">
              <label htmlFor="invite-email" className="text-sm font-medium">
                Email
              </label>
              <input id="invite-email" name="email" type="email" required maxLength={254} className="app-input mt-1.5" />
            </div>
            <div>
              <label htmlFor="invite-role" className="text-sm font-medium">
                Role
              </label>
              <select id="invite-role" name="role" defaultValue="member" className="app-input mt-1.5 sm:w-40">
                <option value="member">Member</option>
                <option value="owner">Owner</option>
              </select>
            </div>
            <button className="btn-primary">Send invitation</button>
          </div>
        </form>
      )}

      <section aria-labelledby="members-title" className="space-y-3">
        <h2 id="members-title" className="font-semibold">
          Members ({members.length})
        </h2>
        <div className="app-card px-4 md:px-0">
          <table className="stack-table w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--app-line)] text-left">
                <th className="px-4 py-3 font-medium">Person</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Joined</th>
                <th className="px-4 py-3 font-medium">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => {
                const me = m.userId === user.id;
                return (
                  <tr key={m.userId} className="border-b border-[var(--app-line)] align-top last:border-0">
                    <td data-label="Person" className="px-4 py-3">
                      <span className="font-medium">{m.fullName ?? m.email}</span>
                      {me && <span className="text-[var(--color-muted-fg)]"> (you)</span>}
                      {m.fullName && <span className="block break-all text-xs text-[var(--color-muted-fg)]">{m.email}</span>}
                    </td>
                    <td data-label="Role" className="px-4 py-3">
                      {owner && !me ? (
                        <form action={changeRoleAction} className="flex items-center gap-2">
                          <input type="hidden" name="userId" value={m.userId} />
                          <select name="role" defaultValue={m.role} aria-label={`Role for ${m.email}`} className="app-input !min-h-9 !py-1 sm:w-32">
                            <option value="member">Member</option>
                            <option value="owner">Owner</option>
                          </select>
                          <button className="btn-secondary !min-h-9 !px-3">Save</button>
                        </form>
                      ) : m.role === "owner" ? (
                        "Owner"
                      ) : (
                        "Member"
                      )}
                    </td>
                    <td data-label="Joined" className="whitespace-nowrap px-4 py-3 text-[var(--color-muted-fg)]">
                      {formatWhen(m.joinedAt)}
                    </td>
                    <td data-label="" className="px-4 py-3">
                      {(owner || me) && (
                        <form action={removeMemberAction}>
                          <input type="hidden" name="userId" value={m.userId} />
                          <button className="text-sm text-red-700 underline">{me ? "Leave organisation" : "Remove"}</button>
                        </form>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-[var(--color-muted-fg)]">
          When someone leaves or is removed, the cases they started stay with the organisation (they move to an owner).
        </p>
      </section>

      {owner && invites.length > 0 && (
        <section aria-labelledby="invites-title" className="space-y-3">
          <h2 id="invites-title" className="font-semibold">
            Invitations waiting ({invites.length})
          </h2>
          <ul className="app-card divide-y divide-[var(--app-line)]">
            {invites.map((i) => (
              <li key={i.id} className="flex flex-col gap-2 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
                <span className="break-all">
                  {i.email} · {i.role === "owner" ? "Owner" : "Member"}
                  <span className="block text-xs text-[var(--color-muted-fg)]">Link valid until {formatWhen(i.expiresAt)}</span>
                </span>
                <form action={revokeInviteAction}>
                  <input type="hidden" name="inviteId" value={i.id} />
                  <button className="text-sm underline">Withdraw</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}
    </OrgFrame>
  );
}

export default function OrgTeamPage({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <Suspense fallback={<PageLoader label="Loading your organisation…" />}>
      <Team searchParams={searchParams} />
    </Suspense>
  );
}
