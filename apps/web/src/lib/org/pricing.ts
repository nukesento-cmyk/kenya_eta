/**
 * eTAhelp Business pricing and invoicing rules. Pure (no database), so they're
 * unit-tested; features/org/billing.ts applies them.
 */

export interface VolumeTier {
  /** From this many cases in a calendar month (Nairobi time), this case included. */
  minCases: number;
  /** Discount on the standard price, in whole percent. */
  percentOff: number;
}

/** Starting values; admins change them on Staff → Organisations. */
export const DEFAULT_VOLUME_TIERS: VolumeTier[] = [
  { minCases: 10, percentOff: 10 },
  { minCases: 25, percentOff: 15 },
  { minCases: 50, percentOff: 20 },
];

export const MAX_PERCENT_OFF = 50;

/** Checks and normalises tiers (sorted, no duplicates, sensible ranges). Throws a readable message. */
export function normaliseTiers(input: VolumeTier[]): VolumeTier[] {
  const tiers = input
    .filter((t) => Number.isFinite(t.minCases) && Number.isFinite(t.percentOff))
    .map((t) => ({ minCases: Math.trunc(t.minCases), percentOff: Math.trunc(t.percentOff) }))
    .sort((a, b) => a.minCases - b.minCases);
  for (const t of tiers) {
    if (t.minCases < 2 || t.minCases > 10_000) throw new Error("Each tier starts from 2 to 10,000 cases.");
    if (t.percentOff < 1 || t.percentOff > MAX_PERCENT_OFF) throw new Error(`Discounts are 1–${MAX_PERCENT_OFF}%.`);
  }
  for (let i = 1; i < tiers.length; i++) {
    if (tiers[i].minCases === tiers[i - 1].minCases) throw new Error("Two tiers start at the same number of cases.");
    if (tiers[i].percentOff <= tiers[i - 1].percentOff) throw new Error("Each bigger tier needs a bigger discount.");
  }
  if (tiers.length > 6) throw new Error("Up to 6 tiers.");
  return tiers;
}

/** Tiers stored as JSON; anything unreadable falls back to the defaults. */
export function parseTiers(json: string | null | undefined): VolumeTier[] {
  if (!json) return DEFAULT_VOLUME_TIERS;
  try {
    const raw = JSON.parse(json);
    return Array.isArray(raw) ? normaliseTiers(raw as VolumeTier[]) : DEFAULT_VOLUME_TIERS;
  } catch {
    return DEFAULT_VOLUME_TIERS;
  }
}

/** The tier for the n-th case this month (1-based), or null below the first tier. */
export function tierFor(nthCase: number, tiers: VolumeTier[]): VolumeTier | null {
  let found: VolumeTier | null = null;
  for (const t of tiers) if (nthCase >= t.minCases) found = t;
  return found;
}

/** The next tier to reach, and how many more cases it takes. */
export function nextTier(casesSoFar: number, tiers: VolumeTier[]) {
  const next = tiers.find((t) => t.minCases > casesSoFar + 1);
  return next ? { tier: next, casesToGo: next.minCases - (casesSoFar + 1) } : null;
}

/** Discounted price, rounded to a whole currency unit (no cents on a KES invoice). */
export function discounted(amountMinor: number, percentOff: number): number {
  if (!percentOff) return amountMinor;
  return Math.max(100, Math.round((amountMinor * (100 - percentOff)) / 100 / 100) * 100);
}

/** Kenya is UTC+3 all year (no daylight saving). */
const NAIROBI_OFFSET_MS = 3 * 60 * 60 * 1000;

/** The calendar month (Nairobi time) a moment falls in: [start, end) as instants. */
export function nairobiMonth(at: Date): { start: Date; end: Date; label: string; key: string } {
  const local = new Date(at.getTime() + NAIROBI_OFFSET_MS);
  const y = local.getUTCFullYear();
  const m = local.getUTCMonth();
  const start = new Date(Date.UTC(y, m, 1) - NAIROBI_OFFSET_MS);
  const end = new Date(Date.UTC(y, m + 1, 1) - NAIROBI_OFFSET_MS);
  const label = new Date(Date.UTC(y, m, 1)).toLocaleString("en-KE", { month: "long", year: "numeric", timeZone: "UTC" });
  return { start, end, label, key: `${y}${String(m + 1).padStart(2, "0")}` };
}

/** Invoice number: INV-YYYYMM-XXXXX (random part avoids revealing how many customers there are). */
export function invoiceNumber(monthKey: string, random = Math.random()): string {
  const part = Math.floor(random * 36 ** 5)
    .toString(36)
    .toUpperCase()
    .padStart(5, "0");
  return `INV-${monthKey}-${part}`;
}

export const INVOICE_DUE_DAYS = 14;

/**
 * Whether a new charge fits: nothing overdue, and what's owed (open and
 * unpaid invoices) plus the new case stays within the credit limit.
 * No limit set means no credit.
 */
export function creditCheck(input: {
  owedMinor: number;
  newMinor: number;
  limitMinor: number | null;
  overdue: boolean;
}): { ok: true } | { ok: false; reason: string } {
  if (input.overdue) return { ok: false, reason: "An invoice is overdue. Pay it to add more cases to an invoice; meanwhile you can pay per case." };
  if (input.limitMinor === null || input.limitMinor <= 0) return { ok: false, reason: "Invoicing has no credit limit set yet. Pay per case, or ask us to set one." };
  if (input.owedMinor + input.newMinor > input.limitMinor) {
    return { ok: false, reason: "This case would take you over your invoice credit limit. Pay for it now, or pay your open invoice first." };
  }
  return { ok: true };
}
