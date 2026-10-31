import { describe, expect, it } from "vitest";
import { answersHash, canonicalJson, consentCovers, hashToken, looksLikeToken, newToken } from "../src/lib/org/consent";
import { orgCaseStage, ORG_STAGES } from "../src/lib/org/stages";

describe("confirmation links", () => {
  it("stores only a hash of the token", () => {
    const { token, hash } = newToken();
    expect(looksLikeToken(token)).toBe(true);
    expect(hash).toBe(hashToken(token));
    expect(hash).not.toContain(token);
    expect(newToken().token).not.toBe(token);
  });

  it("ties a confirmation to the exact answers, whatever the key order", () => {
    expect(canonicalJson({ b: 1, a: { d: [1, { y: 2, x: 1 }], c: null } })).toBe('{"a":{"c":null,"d":[1,{"x":1,"y":2}]},"b":1}');
    const answers = { surname: "Traveler", given_names: "Asha" };
    const confirmed = { consentStatus: "confirmed" as const, consentAnswersHash: answersHash(answers) };
    expect(consentCovers(confirmed, { given_names: "Asha", surname: "Traveler" })).toBe(true);
    expect(consentCovers(confirmed, { ...answers, surname: "Travel" })).toBe(false);
    expect(consentCovers({ ...confirmed, consentStatus: "pending" }, answers)).toBe(false);
  });
});

describe("organisation case stages", () => {
  it("follows the traveler's confirmation while the case is a draft", () => {
    expect(orgCaseStage({ status: "draft", consentStatus: "not_requested", consentCurrent: false })).toBe("preparing");
    expect(orgCaseStage({ status: "draft", consentStatus: "pending", consentCurrent: false })).toBe("awaiting_traveler");
    expect(orgCaseStage({ status: "draft", consentStatus: "confirmed", consentCurrent: true })).toBe("ready_to_pay");
    expect(orgCaseStage({ status: "draft", consentStatus: "confirmed", consentCurrent: false })).toBe("reconfirm");
    expect(orgCaseStage({ status: "draft", consentStatus: "declined", consentCurrent: false })).toBe("traveler_declined");
  });

  it("maps later statuses and flags the ones that need the organisation", () => {
    expect(orgCaseStage({ status: "awaiting_customer", consentStatus: "confirmed", consentCurrent: true })).toBe("changes_requested");
    expect(ORG_STAGES.changes_requested.needsAction).toBe(true);
    expect(ORG_STAGES[orgCaseStage({ status: "under_review", consentStatus: "confirmed", consentCurrent: true })].needsAction).toBe(false);
  });
});
