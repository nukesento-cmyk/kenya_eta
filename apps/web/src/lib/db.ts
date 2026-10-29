import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

// Server-only. Never import this from a client component.
const client = postgres(process.env.DATABASE_URL!, { max: 1 });
export const db = drizzle(client);