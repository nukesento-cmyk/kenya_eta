import { cache } from "react";
import { cookies } from "next/headers";
import { after } from "next/server";
import { and, asc, desc, eq, gt, isNull, sql } from "drizzle-orm";
import {
  auditLogs,
  cases,
  organizationInvites,
  organizationMembers,
  organizations,
  profiles,
} from "@etahelp/db";
import { db } from "@/lib/db";
import { getActiveBrand } from "@/lib/brand-resolver";
import { absoluteUrl } from "@/lib/site-url";
import { slugify } from "@/lib/blog/schema";
import { hashToken, INVITE_LINK_DAYS, looksLikeToken, newToken } from "@/lib/org/consent";
import { ORG_KINDS } from "@/lib/org/stages";
import { getBrandIdBySlug } from "@/features/cases/service";
import { enqueueEmail, sendOutboxEmail } from "@/features/notifications/outbox";

export class OrgError extends Error {}

export type OrgRole = "owner" | "member";

export interface Membership {
  userId: string;
  organizationId: string;
  name: string;
  kind: string | null;
  role: OrgRole;
  suspended: boolean;
  createdAt: Date;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DAY_MS = 24 * 60 * 60 * 1000;
/** Invitations an organisation can send per day (stops the form being used to spam). */
const INVITES_PER_DAY = 30;

/** Remembers which organisation someone is working in, when they're in several. */
export const ORG_COOKIE = "etahelp_org";

/** Every organisation someone belongs to, oldest membership first. Cached per request. */
export const getMemberships = cache(async (userId: string): Promise<Membership[]> => {
  const rows = await db
    .select({
      organizationId: organizations.id,
      name: organizations.name,
      kind: organizations.kind,
      role: organizationMembers.role,
      suspendedAt: organizations.suspendedAt,
      createdAt: organizations.createdAt,
    })
    .from(organizationMembers)
    .innerJoin(organizations, eq(organizationMembers.organizationId, organizations.id))
    .where(eq(organizationMembers.userId, userId))
    .orderBy(asc(organizationMembers.createdAt));
  return rows.map(({ suspendedAt, ...row }) => ({ ...row, userId, suspended: !!suspendedAt }));
});

/**
 * The organisation someone is working in: the one they last switched to, or
 * their first. Null if they're in none. Every organisation page and action
 * uses this, so switching changes everything at once.
 */
export const getMembership = cache(async (userId: string): Promise<Membership | null> => {
  const all = await getMemberships(userId);
  if (all.length === 0) return null;
  const chosen = (await cookies()).get(ORG_COOKIE)?.value;
  return all.find((m) => m.organizationId === chosen) ?? all[0];
});

/** Switch to another of your organisations (the caller sets the cookie). */
export async function assertMemberOf(userId: string, organizationId: string) {
  const all = await getMemberships(userId);
  if (!all.some((m) => m.organizationId === organizationId)) throw new OrgError("You're not in that organisation.");
}

/** Throws unless the member may change things (the organisation isn't suspended). */
export function assertActive(m: Membership) {
  if (m.suspended) {
    throw new OrgError("Your organisation's account is paused. Contact us to restore it; your cases are still here to view.");
  }
}

export function assertOwner(m: Membership) {
  if (m.role !== "owner") throw new OrgError("Only an owner of the organisation can do that.");
}

async function audit(actorUserId: string, action: string, organizationId: string, metadata: Record<string, unknown> = {}) {
  await db.insert(auditLogs).values({ actorUserId, action, targetType: "organization", targetId: organizationId, metadata });
}

function queue(to: string, subject: string, text: string, kind: string) {
  return enqueueEmail({ to, subject, text }, { kind }).then((id) =>
    after(async () => {
      try {
        await sendOutboxEmail(id);
      } catch (err) {
        console.error(`[org] ${kind} email failed:`, err instanceof Error ? err.message : err);
      }
    }),
  );
}

/** Self-serve: anyone signed in who isn't in an organisation yet can create one and becomes its owner. */
export async function createOrganization(userId: string, input: { name: string; kind: string }) {
  const name = input.name.trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 120) throw new OrgError("Enter your organisation's name (2–120 characters).");
  if (!Object.hasOwn(ORG_KINDS, input.kind)) throw new OrgError("Choose what kind of organisation it is.");
  if ((await getMemberships(userId)).length >= 10) throw new OrgError("You can be in up to 10 organisations.");

  const brandId = await getBrandIdBySlug(getActiveBrand().slug);
  if (!brandId) throw new Error("The brand isn't in the database. Run pnpm db:seed:all.");
  const base = (slugify(name).slice(0, 50).replace(/-+$/, "") || "org").padEnd(2, "0");
  const slug = `${base}-${Math.random().toString(36).slice(2, 7)}`;

  const id = await db.transaction(async (tx) => {
    const [org] = await tx
      .insert(organizations)
      .values({ brandId, name, slug, kind: input.kind, createdByUserId: userId })
      .returning({ id: organizations.id });
    await tx.insert(organizationMembers).values({ organizationId: org.id, userId, role: "owner" });
    await tx.insert(auditLogs).values({
      actorUserId: userId,
      action: "org.created",
      targetType: "organization",
      targetId: org.id,
      metadata: { name, kind: input.kind },
    });
    return org.id;
  });
  return id;
}

export async function listMembers(organizationId: string) {
  return db
    .select({
      userId: organizationMembers.userId,
      role: organizationMembers.role,
      joinedAt: organizationMembers.createdAt,
      email: profiles.email,
      fullName: profiles.fullName,
    })
    .from(organizationMembers)
    .innerJoin(profiles, eq(organizationMembers.userId, profiles.id))
    .where(eq(organizationMembers.organizationId, organizationId))
    .orderBy(asc(organizationMembers.createdAt));
}

const openInvite = (now = new Date()) =>
  and(isNull(organizationInvites.acceptedAt), isNull(organizationInvites.revokedAt), gt(organizationInvites.expiresAt, now));

export async function listPendingInvites(organizationId: string) {
  return db
    .select({
      id: organizationInvites.id,
      email: organizationInvites.email,
      role: organizationInvites.role,
      createdAt: organizationInvites.createdAt,
      expiresAt: organizationInvites.expiresAt,
    })
    .from(organizationInvites)
    .where(and(eq(organizationInvites.organizationId, organizationId), openInvite()))
    .orderBy(desc(organizationInvites.createdAt));
}

/** Owners invite people by email. Inviting the same address again replaces the earlier link. */
export async function inviteMember(actorUserId: string, input: { email: string; role: string }) {
  const m = await getMembership(actorUserId);
  if (!m) throw new OrgError("You're not in an organisation.");
  assertOwner(m);
  assertActive(m);
  const email = input.email.trim().toLowerCase();
  if (!EMAIL.test(email) || email.length > 254) throw new OrgError("Enter a valid email address.");
  const role: OrgRole = input.role === "owner" ? "owner" : "member";

  const members = await listMembers(m.organizationId);
  if (members.some((x) => x.email.toLowerCase() === email)) throw new OrgError(`${email} is already in your organisation.`);
  const [{ sent }] = await db
    .select({ sent: sql<number>`count(*)::int` })
    .from(organizationInvites)
    .where(and(eq(organizationInvites.organizationId, m.organizationId), gt(organizationInvites.createdAt, new Date(Date.now() - DAY_MS))));
  if (sent >= INVITES_PER_DAY) throw new OrgError(`You can send up to ${INVITES_PER_DAY} invitations a day. Try again tomorrow.`);

  const { token, hash } = newToken();
  await db.transaction(async (tx) => {
    await tx
      .update(organizationInvites)
      .set({ revokedAt: new Date() })
      .where(and(eq(organizationInvites.organizationId, m.organizationId), eq(organizationInvites.email, email), openInvite()));
    await tx.insert(organizationInvites).values({
      organizationId: m.organizationId,
      email,
      role,
      tokenHash: hash,
      invitedByUserId: actorUserId,
      expiresAt: new Date(Date.now() + INVITE_LINK_DAYS * DAY_MS),
    });
  });
  await audit(actorUserId, "org.member_invited", m.organizationId, { email, role });

  const brand = getActiveBrand().config.displayName;
  const link = absoluteUrl(`/org/invite/${token}`);
  await queue(
    email,
    `You're invited to ${m.name} on ${brand}`,
    [
      `You've been invited to join ${m.name} on ${brand}, to prepare Kenya eTA applications together.`,
      "",
      `Accept the invitation: ${link}`,
      "",
      `Sign in, or create an account, with this email address (${email}). The link works for ${INVITE_LINK_DAYS} days.`,
      "If you weren't expecting this, you can ignore it.",
      "",
      `— ${brand}`,
    ].join("\n"),
    "org_invite",
  );
}

export async function revokeInvite(actorUserId: string, inviteId: string) {
  const m = await getMembership(actorUserId);
  if (!m) throw new OrgError("You're not in an organisation.");
  assertOwner(m);
  const revoked = await db
    .update(organizationInvites)
    .set({ revokedAt: new Date() })
    .where(and(eq(organizationInvites.id, inviteId), eq(organizationInvites.organizationId, m.organizationId), openInvite()))
    .returning({ email: organizationInvites.email });
  if (revoked.length) await audit(actorUserId, "org.invite_revoked", m.organizationId, { email: revoked[0].email });
}

/** Open invitations for an email address (shown on /org, so a new account can join without the link). */
export async function invitesForEmail(email: string, exceptOrganizationIds: string[] = []) {
  const rows = await db
    .select({ id: organizationInvites.id, organizationId: organizations.id, organizationName: organizations.name, role: organizationInvites.role })
    .from(organizationInvites)
    .innerJoin(organizations, eq(organizationInvites.organizationId, organizations.id))
    .where(and(eq(organizationInvites.email, email.trim().toLowerCase()), openInvite(), isNull(organizations.suspendedAt)))
    .orderBy(desc(organizationInvites.createdAt));
  return rows.filter((r) => !exceptOrganizationIds.includes(r.organizationId));
}

/** An invitation from its link, for the accept page. */
export async function getInviteByToken(token: string) {
  if (!looksLikeToken(token)) return null;
  const [row] = await db
    .select({
      id: organizationInvites.id,
      email: organizationInvites.email,
      role: organizationInvites.role,
      expiresAt: organizationInvites.expiresAt,
      acceptedAt: organizationInvites.acceptedAt,
      revokedAt: organizationInvites.revokedAt,
      organizationName: organizations.name,
    })
    .from(organizationInvites)
    .innerJoin(organizations, eq(organizationInvites.organizationId, organizations.id))
    .where(eq(organizationInvites.tokenHash, hashToken(token)))
    .limit(1);
  return row ?? null;
}

/**
 * Joins an organisation. The invitation must be open and addressed to the
 * signed-in account's (verified) email, and the person must not already be
 * in that organisation (being in others is fine).
 */
export async function acceptInvite(user: { id: string; email: string }, inviteId: string) {
  const [invite] = await db
    .select()
    .from(organizationInvites)
    .where(and(eq(organizationInvites.id, inviteId), openInvite()))
    .limit(1);
  if (!invite) throw new OrgError("This invitation has expired or was withdrawn. Ask for a new one.");
  if (invite.email !== user.email.trim().toLowerCase()) {
    throw new OrgError(`This invitation is for ${invite.email}. Sign in with that address to accept it.`);
  }
  if ((await getMemberships(user.id)).some((m) => m.organizationId === invite.organizationId)) {
    throw new OrgError("You're already in this organisation.");
  }

  await db.transaction(async (tx) => {
    await tx.insert(organizationMembers).values({ organizationId: invite.organizationId, userId: user.id, role: invite.role });
    await tx.update(organizationInvites).set({ acceptedAt: new Date() }).where(eq(organizationInvites.id, invite.id));
    await tx.insert(auditLogs).values({
      actorUserId: user.id,
      action: "org.member_joined",
      targetType: "organization",
      targetId: invite.organizationId,
      metadata: { email: invite.email, role: invite.role },
    });
  });
  return invite.organizationId;
}

async function ownerCount(organizationId: string) {
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(organizationMembers)
    .where(and(eq(organizationMembers.organizationId, organizationId), eq(organizationMembers.role, "owner")));
  return n;
}

/**
 * Removes someone (an owner removing a member, or anyone leaving). Cases the
 * person started stay with the organisation: they pass to the owner doing the
 * removing, or to another owner when someone leaves.
 */
export async function removeMember(actorUserId: string, userId: string) {
  const m = await getMembership(actorUserId);
  if (!m) throw new OrgError("You're not in an organisation.");
  const leaving = actorUserId === userId;
  if (!leaving) assertOwner(m);

  const [target] = await db
    .select({ role: organizationMembers.role, email: profiles.email })
    .from(organizationMembers)
    .innerJoin(profiles, eq(organizationMembers.userId, profiles.id))
    .where(and(eq(organizationMembers.organizationId, m.organizationId), eq(organizationMembers.userId, userId)))
    .limit(1);
  if (!target) throw new OrgError("That person isn't in your organisation.");
  if (target.role === "owner" && (await ownerCount(m.organizationId)) <= 1) {
    throw new OrgError("An organisation needs at least one owner. Make someone else an owner first.");
  }

  let heir = actorUserId;
  if (leaving) {
    const [other] = await db
      .select({ userId: organizationMembers.userId })
      .from(organizationMembers)
      .where(
        and(
          eq(organizationMembers.organizationId, m.organizationId),
          eq(organizationMembers.role, "owner"),
          sql`${organizationMembers.userId} <> ${userId}`,
        ),
      )
      .orderBy(asc(organizationMembers.createdAt))
      .limit(1);
    if (!other) throw new OrgError("An organisation needs at least one owner. Make someone else an owner first.");
    heir = other.userId;
  }

  await db.transaction(async (tx) => {
    const moved = await tx
      .update(cases)
      .set({ ownerUserId: heir, updatedAt: new Date() })
      .where(and(eq(cases.organizationId, m.organizationId), eq(cases.ownerUserId, userId)))
      .returning({ id: cases.id });
    await tx
      .delete(organizationMembers)
      .where(and(eq(organizationMembers.organizationId, m.organizationId), eq(organizationMembers.userId, userId)));
    await tx.insert(auditLogs).values({
      actorUserId,
      action: leaving ? "org.member_left" : "org.member_removed",
      targetType: "organization",
      targetId: m.organizationId,
      metadata: { email: target.email, casesMoved: moved.length },
    });
  });
}

export async function changeMemberRole(actorUserId: string, userId: string, role: string) {
  const m = await getMembership(actorUserId);
  if (!m) throw new OrgError("You're not in an organisation.");
  assertOwner(m);
  const next: OrgRole = role === "owner" ? "owner" : "member";
  const [target] = await db
    .select({ role: organizationMembers.role, email: profiles.email })
    .from(organizationMembers)
    .innerJoin(profiles, eq(organizationMembers.userId, profiles.id))
    .where(and(eq(organizationMembers.organizationId, m.organizationId), eq(organizationMembers.userId, userId)))
    .limit(1);
  if (!target) throw new OrgError("That person isn't in your organisation.");
  if (target.role === next) return;
  if (target.role === "owner" && (await ownerCount(m.organizationId)) <= 1) {
    throw new OrgError("An organisation needs at least one owner. Make someone else an owner first.");
  }
  await db
    .update(organizationMembers)
    .set({ role: next })
    .where(and(eq(organizationMembers.organizationId, m.organizationId), eq(organizationMembers.userId, userId)));
  await audit(actorUserId, "org.role_changed", m.organizationId, { email: target.email, role: next });
}
