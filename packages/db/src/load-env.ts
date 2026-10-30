// Lets the database scripts find DATABASE_URL without `export` first: if it
// isn't already set, read it from apps/web/.env.local (the same file the web
// app uses). A value set in the shell or by CI always wins.
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const envFile = resolve(dirname(fileURLToPath(import.meta.url)), "../../../apps/web/.env.local");

if (!process.env.DATABASE_URL && existsSync(envFile)) {
  // Node 20.12+; older versions just skip this and ask for DATABASE_URL.
  (process as unknown as { loadEnvFile?: (path: string) => void }).loadEnvFile?.(envFile);
}
