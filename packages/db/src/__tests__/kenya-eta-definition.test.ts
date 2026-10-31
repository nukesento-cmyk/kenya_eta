import { describe, expect, it } from "vitest";
import {
  requirementDefinitionSchema,
  validateAnswers,
  validateConditionReferences,
} from "@etahelp/validation";
import { kenyaEtaV1, kenyaEtaV2, kenyaEtaV3 } from "../requirements/kenya-eta";

describe("Kenya eTA questionnaire", () => {
  for (const [name, def] of [["v1", kenyaEtaV1], ["v2", kenyaEtaV2], ["v3", kenyaEtaV3]] as const) {
    it(`${name} is a valid definition`, () => {
      const parsed = requirementDefinitionSchema.safeParse(def);
      expect(parsed.error?.issues ?? []).toEqual([]);
      expect(validateConditionReferences(def)).toEqual([]);
    });
  }

  it("v2 accepts a complete tourist application and asks for the right extras", async () => {
    const doc = "11111111-1111-4111-8111-111111111111";
    const tourist = {
      surname: "Traveler",
      given_names: "Asha Marie",
      date_of_birth: "1990-05-17",
      place_of_birth: "Leeds",
      country_of_birth: "GB",
      nationality: "GB",
      country_of_residence: "GB",
      email: "asha@example.com",
      phone: "+447700900123",
      home_address: "1 High Street, Leeds",
      passport_number: "A1234567",
      passport_number_confirm: "A1234567",
      passport_type: "regular",
      passport_issuing_country: "GB",
      passport_issue_date: "2020-01-01",
      passport_expiry_date: "2030-01-01",
      passport_blank_page: true,
      passport_scan: [doc],
      purpose_of_travel: "tourism",
      planned_arrival_date: "2026-11-10",
      planned_departure_date: "2026-11-24",
      arrival_mode: "air",
      arrival_flight: "BA65",
      departure_flight: "BA64",
      accommodation_type: "hotel",
      accommodation_name: "Safari Lodge",
      accommodation_address: "Nairobi",
      photo: [doc],
      travel_booking: [doc],
      accommodation_confirmation: [doc],
      carrying_over_10000: false,
      declaration_funds: true,
      declaration_government_fee: true,
      declaration_true: true,
    };
    const ok = await validateAnswers(kenyaEtaV2, tourist, { today: "2026-10-29" });
    expect(ok.issues).toEqual([]);

    // A family visit needs an invitation letter and the host's ID.
    const family = await validateAnswers(
      kenyaEtaV2,
      { ...tourist, purpose_of_travel: "family" },
      { today: "2026-10-29" },
    );
    expect(family.issues.map((i) => i.field).sort()).toEqual(["host_id", "invitation_letter"]);
  });

  it("v3 is v2 without a fee amount in the government-fee declaration", () => {
    expect(kenyaEtaV3.questions.map((q) => q.id)).toEqual(kenyaEtaV2.questions.map((q) => q.id));
    const fee = kenyaEtaV3.questions.find((q) => q.id === "declaration_government_fee");
    expect(fee?.label).toMatch(/set by the Government of Kenya/);
    expect(JSON.stringify(kenyaEtaV3)).not.toMatch(/USD 3\d/);
  });
});
