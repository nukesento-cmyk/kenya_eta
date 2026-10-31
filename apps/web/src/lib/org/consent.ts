import { createHash, randomBytes } from "node:crypto";

/**
 * Tokens for links we email (traveler confirmations, team invitations).
 * The link carries the token; the database keeps only its SHA-256 hash, so a
 * leaked database can't be used to open anyone's link.
 */
export function newToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** A token as it appears in a URL: 43 base64url characters. */
export function looksLikeToken(value: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(value);
}

/** JSON with object keys sorted at every level, so equal answers always serialise the same way. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
  }
  return JSON.stringify(value ?? null);
}

/** Fingerprint of a case's answers; a traveler's confirmation is tied to it. */
export function answersHash(answers: Record<string, unknown>): string {
  return createHash("sha256").update(canonicalJson(answers), "utf8").digest("hex");
}

export type ConsentStatus = "not_requested" | "pending" | "confirmed" | "declined";

/**
 * Whether a traveler's confirmation still covers the case: it must be
 * confirmed, and the answers must be the ones they confirmed.
 */
export function consentCovers(
  traveler: { consentStatus: ConsentStatus; consentAnswersHash: string | null },
  answers: Record<string, unknown>,
): boolean {
  return traveler.consentStatus === "confirmed" && traveler.consentAnswersHash === answersHash(answers);
}

export const CONSENT_LINK_DAYS = 14;
export const INVITE_LINK_DAYS = 14;
