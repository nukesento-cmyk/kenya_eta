// Creates demo accounts for LOCAL development, one per role, all with the
// same password. Safe to run again: existing users get their password and
// role reset. Refuses to run against anything but a local Supabase.
//
//   pnpm db:seed:users        (from the repo root, with local Supabase running)
//
// Credentials are listed in the README. Never run this against staging or
// production, and never reuse these passwords anywhere real.
import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";

export const SEED_PASSWORD = "eTAhelp-local-2026";

const USERS = [
  { email: "admin@example.com", fullName: "Ada Admin", role: "admin" },
  { email: "reviewer@example.com", fullName: "Rita Reviewer", role: "reviewer" },
  { email: "support@example.com", fullName: "Sam Support", role: "support" },
  { email: "finance@example.com", fullName: "Fiona Finance", role: "finance" },
  { email: "traveler@example.com", fullName: "Tom Traveler", role: null },
];

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const databaseUrl = process.env.DATABASE_URL;

function isLocal(value) {
  try {
    return ["127.0.0.1", "localhost", "::1", "[::1]"].includes(new URL(value).hostname);
  } catch {
    return false;
  }
}

if (!url || !serviceKey || !databaseUrl) {
  console.error(
    "Needs NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and DATABASE_URL in apps/web/.env.local",
  );
  process.exit(1);
}
if (!isLocal(url) || !isLocal(databaseUrl)) {
  console.error("Refusing to seed demo users: Supabase or DATABASE_URL is not local.");
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const sql = postgres(databaseUrl, { max: 1 });

try {
  const { data: list, error: listError } = await supabase.auth.admin.listUsers({ perPage: 1000 });
  if (listError) throw listError;

  for (const u of USERS) {
    const existing = list.users.find((x) => x.email?.toLowerCase() === u.email);
    let id;
    if (existing) {
      const { error } = await supabase.auth.admin.updateUserById(existing.id, {
        password: SEED_PASSWORD,
        email_confirm: true,
        user_metadata: { full_name: u.fullName },
      });
      if (error) throw error;
      id = existing.id;
    } else {
      const { data, error } = await supabase.auth.admin.createUser({
        email: u.email,
        password: SEED_PASSWORD,
        email_confirm: true,
        user_metadata: { full_name: u.fullName },
      });
      if (error) throw error;
      id = data.user.id;
    }

    // The auth trigger creates the profile; make sure the name is set.
    await sql`update profiles set full_name = ${u.fullName} where id = ${id}`;

    if (u.role) {
      await sql`
        insert into staff_members (user_id, role) values (${id}, ${u.role}::staff_role)
        on conflict (user_id) do update set role = excluded.role`;
    } else {
      await sql`delete from staff_members where user_id = ${id}`;
    }
    console.log(`${existing ? "updated" : "created"}  ${u.email.padEnd(22)} ${u.role ?? "traveler"}`);
  }
  console.log(`\nPassword for all: ${SEED_PASSWORD}  (local only)`);
} catch (err) {
  console.error("Seeding users failed:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await sql.end();
}
