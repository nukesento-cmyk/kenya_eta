import { describe, expect, it } from "vitest";
import {
  creditCheck,
  DEFAULT_VOLUME_TIERS,
  discounted,
  invoiceNumber,
  nairobiMonth,
  nextTier,
  normaliseTiers,
  parseTiers,
  tierFor,
} from "../src/lib/org/pricing";

describe("volume tiers", () => {
  it("picks the highest tier reached by the n-th case this month", () => {
    expect(tierFor(1, DEFAULT_VOLUME_TIERS)).toBeNull();
    expect(tierFor(9, DEFAULT_VOLUME_TIERS)).toBeNull();
    expect(tierFor(10, DEFAULT_VOLUME_TIERS)?.percentOff).toBe(10);
    expect(tierFor(24, DEFAULT_VOLUME_TIERS)?.percentOff).toBe(10);
    expect(tierFor(25, DEFAULT_VOLUME_TIERS)?.percentOff).toBe(15);
    expect(tierFor(500, DEFAULT_VOLUME_TIERS)?.percentOff).toBe(20);
  });

  it("says how far the next tier is", () => {
    expect(nextTier(0, DEFAULT_VOLUME_TIERS)).toEqual({ tier: { minCases: 10, percentOff: 10 }, casesToGo: 9 });
    expect(nextTier(9, DEFAULT_VOLUME_TIERS)?.tier.minCases).toBe(25);
    expect(nextTier(60, DEFAULT_VOLUME_TIERS)).toBeNull();
  });

  it("rounds discounted prices to whole shillings", () => {
    expect(discounted(250000, 0)).toBe(250000);
    expect(discounted(250000, 10)).toBe(225000);
    expect(discounted(249950, 15)).toBe(212500);
  });

  it("rejects tiers that don't make sense, and falls back when stored ones can't be read", () => {
    expect(normaliseTiers([{ minCases: 25, percentOff: 15 }, { minCases: 10, percentOff: 10 }])[0].minCases).toBe(10);
    expect(() => normaliseTiers([{ minCases: 10, percentOff: 60 }])).toThrow(/1–50%/);
    expect(() => normaliseTiers([{ minCases: 10, percentOff: 15 }, { minCases: 20, percentOff: 10 }])).toThrow(/bigger discount/);
    expect(() => normaliseTiers([{ minCases: 1, percentOff: 5 }])).toThrow(/from 2/);
    expect(parseTiers("not json")).toEqual(DEFAULT_VOLUME_TIERS);
    expect(parseTiers('[{"minCases":5,"percentOff":5}]')).toEqual([{ minCases: 5, percentOff: 5 }]);
  });
});

describe("invoices", () => {
  it("uses Nairobi calendar months", () => {
    // 31 Oct 22:30 UTC is already 1 Nov in Nairobi.
    const m = nairobiMonth(new Date("2026-10-31T22:30:00Z"));
    expect(m.key).toBe("202611");
    expect(m.start.toISOString()).toBe("2026-10-31T21:00:00.000Z");
    expect(m.end.toISOString()).toBe("2026-11-30T21:00:00.000Z");
    expect(m.label).toBe("November 2026");
    expect(nairobiMonth(new Date("2026-12-31T20:59:59Z")).key).toBe("202612");
  });

  it("numbers invoices by month", () => {
    expect(invoiceNumber("202611", 0)).toBe("INV-202611-00000");
    expect(invoiceNumber("202611", 0.5)).toMatch(/^INV-202611-[0-9A-Z]{5}$/);
  });

  it("keeps within the credit limit and stops when something is overdue", () => {
    expect(creditCheck({ owedMinor: 0, newMinor: 250000, limitMinor: 1000000, overdue: false })).toEqual({ ok: true });
    expect(creditCheck({ owedMinor: 900000, newMinor: 250000, limitMinor: 1000000, overdue: false }).ok).toBe(false);
    expect(creditCheck({ owedMinor: 0, newMinor: 250000, limitMinor: 1000000, overdue: true }).ok).toBe(false);
    expect(creditCheck({ owedMinor: 0, newMinor: 250000, limitMinor: null, overdue: false }).ok).toBe(false);
  });
});
