/**
 * When to try a failed email again: 1 min, 5 min, 30 min, 2 h, 6 h after
 * each failed attempt. After MAX_EMAIL_ATTEMPTS the email is marked failed.
 */
const DELAYS_MS = [60_000, 5 * 60_000, 30 * 60_000, 2 * 3_600_000, 6 * 3_600_000];

export const MAX_EMAIL_ATTEMPTS = DELAYS_MS.length + 1;

/** How long a sender may hold a claimed email before others may retry it. */
export const SEND_LEASE_MS = 10 * 60_000;

/** Delay before the next try, or null to give up. `attempts` = tries so far. */
export function nextRetryDelayMs(attempts: number): number | null {
  if (attempts >= MAX_EMAIL_ATTEMPTS) return null;
  return DELAYS_MS[Math.max(0, attempts - 1)] ?? null;
}
