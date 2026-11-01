import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { sslFor } from "@etahelp/db";

// Server-only. Never import this from a client component.
//
// One connection per server instance. On Netlify every function instance has
// its own, so hosted environments must use Supabase's transaction pooler
// (port 6543), which can't keep prepared statements: switch them off there.
// Idle connections close quickly, since paused instances can't use them.
// Never use `db` inside a `db.transaction(...)`: pass `tx` (see features/org/billing.ts).
const url = process.env.DATABASE_URL!;
const client = postgres(url, {
  max: 1,
  prepare: !/:6543\//.test(url),
  idle_timeout: 20,
  connect_timeout: 10,
  // Hosted Supabase refuses unencrypted connections; local Docker has no SSL.
  ssl: sslFor(url),
});
export const db = drizzle(client);