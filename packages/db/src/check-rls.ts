// Fails if any table in `public` has Row Level Security turned off.
// Every new table must be locked down (see supabase/migrations/0004_enable_rls.sql):
//   ALTER TABLE public.<name> ENABLE ROW LEVEL SECURITY;
// Run: pnpm --filter @etahelp/db db:check-rls
import "./load-env"; // reads DATABASE_URL from apps/web/.env.local if not set
import postgres from "postgres";
import { sslFor } from "./ssl";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");
  const sql = postgres(url, { max: 1, ssl: sslFor(url) });
  try {
    const rows = await sql<{ tablename: string }[]>`
      select tablename from pg_tables
      where schemaname = 'public' and not rowsecurity
      order by tablename`;
    if (rows.length > 0) {
      console.error(
        `RLS is OFF on: ${rows.map((r) => r.tablename).join(", ")}\n` +
          "Add a migration with ALTER TABLE public.<name> ENABLE ROW LEVEL SECURITY;",
      );
      process.exitCode = 1;
    } else {
      console.log("RLS is enabled on every public table.");
    }
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
