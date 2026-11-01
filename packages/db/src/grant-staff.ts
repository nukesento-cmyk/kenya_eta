// Grants (or changes) a platform staff role for an existing user.
// The user must have signed up first so their profile exists.
//
//   pnpm --filter @etahelp/db db:grant-staff you@example.com admin
//   pnpm --filter @etahelp/db db:grant-staff reviewer@example.com reviewer
//   pnpm --filter @etahelp/db db:grant-staff someone@example.com none   # revoke
import "./load-env"; // reads DATABASE_URL from apps/web/.env.local if not set
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { sslFor } from "./ssl";
import { eq } from "drizzle-orm";
import { auditLogs, profiles, staffMembers, staffRoleEnum } from "./schema";

type StaffRole = (typeof staffRoleEnum.enumValues)[number];

async function main() {
  const [email, role] = process.argv.slice(2);
  const roles = [...staffRoleEnum.enumValues, "none"];
  if (!email || !role || !roles.includes(role)) {
    console.error(`Usage: db:grant-staff <email> <${roles.join("|")}>`);
    process.exit(1);
  }

  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");
  const client = postgres(url, { max: 1, ssl: sslFor(url) });
  const db = drizzle(client);

  try {
    const [profile] = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(eq(profiles.email, email.toLowerCase()))
      .limit(1);
    if (!profile) {
      throw new Error(`No profile for ${email}. Sign up with that email first.`);
    }

    if (role === "none") {
      await db.delete(staffMembers).where(eq(staffMembers.userId, profile.id));
    } else {
      await db
        .insert(staffMembers)
        .values({ userId: profile.id, role: role as StaffRole })
        .onConflictDoUpdate({
          target: staffMembers.userId,
          set: { role: role as StaffRole },
        });
    }

    await db.insert(auditLogs).values({
      action: role === "none" ? "staff.revoked" : "staff.granted",
      targetType: "profile",
      targetId: profile.id,
      metadata: { role, via: "cli" },
    });

    console.log(`${email}: staff role → ${role}`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
