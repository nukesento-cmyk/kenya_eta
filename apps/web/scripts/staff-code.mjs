// LOCAL DEVELOPMENT ONLY: prints the current 6-digit authenticator code for
// a staff account, so you can use the staff area without a phone.
//
//   pnpm staff-code admin@example.com
//
// It reads the account's authenticator secret straight from the local
// Supabase database, which is only possible because it's your own machine.
// Refuses to run against anything that isn't local.
import { createHmac } from "node:crypto";
import postgres from "postgres";

const email = process.argv[2];
const databaseUrl = process.env.DATABASE_URL;

if (!email) {
  console.error("Usage: pnpm staff-code <email>");
  process.exit(1);
}
let host = "";
try {
  host = new URL(databaseUrl ?? "").hostname;
} catch {}
if (!["127.0.0.1", "localhost", "::1", "[::1]"].includes(host)) {
  console.error("Refusing: DATABASE_URL in apps/web/.env.local must point at your local Supabase.");
  process.exit(1);
}

/** RFC 6238 TOTP (SHA-1, 30 s, 6 digits), as authenticator apps compute it. */
function totp(base32Secret, now = Date.now()) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of base32Secret.replace(/=+$/, "").toUpperCase()) {
    const v = alphabet.indexOf(ch);
    if (v >= 0) bits += v.toString(2).padStart(5, "0");
  }
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 1000 / 30)));
  const hmac = createHmac("sha1", key).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  return String((hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

const sql = postgres(databaseUrl, { max: 1 });
try {
  const factors = await sql`
    select f.secret, f.status, f.created_at
    from auth.mfa_factors f join auth.users u on u.id = f.user_id
    where lower(u.email) = lower(${email}) and f.factor_type = 'totp'
    order by (f.status = 'verified') desc, f.created_at desc`;

  if (factors.length === 0) {
    console.error(
      `${email} has no authenticator yet. Sign in as them and open /admin first (the setup page creates one), then run this again.`,
    );
    process.exitCode = 1;
  } else {
    const secondsLeft = 30 - (Math.floor(Date.now() / 1000) % 30);
    const verified = factors.filter((f) => f.status === "verified");
    const shown = verified.length ? verified.slice(0, 1) : factors;
    if (!verified.length) {
      console.log("Setup not finished yet. Enter this on the setup page:");
    }
    for (const f of shown) {
      if (!f.secret || !/^[A-Z2-7=]+$/i.test(f.secret)) {
        console.error("The secret isn't readable (encrypted?). Use an authenticator app instead.");
        process.exitCode = 1;
        continue;
      }
      console.log(`${totp(f.secret)}   (valid for ${secondsLeft}s)`);
    }
    if (shown.length > 1) {
      console.log("Several setups are in progress; if the first code is rejected, try the next.");
    }
  }
} finally {
  await sql.end();
}
