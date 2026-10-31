import { describe, expect, it } from "vitest";
import { kenyaEtaV3 } from "@etahelp/db/src/requirements/kenya-eta";
import { parseCsv } from "../src/lib/org/csv";
import { importTemplate, MAX_IMPORT_ROWS, parseImport } from "../src/lib/org/import";

const TODAY = "2026-10-30";
const HEAD = "traveler_name,traveler_email,service,surname,given_names,date_of_birth,nationality,passport_number,passport_expiry_date,planned_arrival_date";

describe("parseCsv", () => {
  it("reads quotes, escaped quotes, line breaks in quotes, CRLF and a BOM", () => {
    const rows = parseCsv('﻿a,b,c\r\n"x, y","say ""hi""","two\nlines"\r\n\r\n');
    expect(rows).toEqual([
      ["a", "b", "c"],
      ["x, y", 'say "hi"', "two\nlines"],
    ]);
  });

  it("accepts semicolons when the header uses them", () => {
    expect(parseCsv("a;b\n1;2\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });
});

describe("parseImport", () => {
  it("imports good rows and reports bad ones by line, without blocking the good ones", async () => {
    const csv = [
      HEAD,
      "Asha Marie Traveler,asha@example.com,guided,Traveler,Asha Marie,1990-05-17,gb,X1234567,2030-01-01,2026-12-01",
      "Bad Row,not-an-email,premium,,,17/05/1990,Britain,,,",
      "Juma Ali,JUMA@example.com,Assisted,,,,,,,",
    ].join("\n");
    const result = await parseImport(csv, kenyaEtaV3, TODAY);
    expect(result.fileError).toBeUndefined();
    expect(result.rows.map((r) => r.line)).toEqual([2, 4]);

    const [asha, juma] = result.rows;
    expect(asha.serviceCode).toBe("guided_self_service");
    expect(asha.answers).toMatchObject({
      surname: "Traveler",
      nationality: "GB",
      passport_number: "X1234567",
      passport_number_confirm: "X1234567",
      email: "asha@example.com",
    });
    expect(juma).toMatchObject({ travelerEmail: "juma@example.com", serviceCode: "assisted_preparation" });

    expect(result.problems).toHaveLength(1);
    const bad = result.problems[0];
    expect(bad.line).toBe(3);
    const text = bad.problems.join("\n");
    expect(text).toContain("traveler_email");
    expect(text).toContain("service");
    expect(text).toContain("date_of_birth");
    expect(text).toContain("nationality");
  });

  it("applies the questionnaire's own rules, e.g. passport validity", async () => {
    const csv = `${HEAD}\nA Traveler,a@example.com,guided,,,,,P1,2027-01-01,2026-12-01\n`;
    const result = await parseImport(csv, kenyaEtaV3, TODAY);
    expect(result.rows).toHaveLength(0);
    expect(result.problems[0].problems.join(" ")).toMatch(/passport_expiry_date: .*6 months/);
  });

  it("rejects the whole file for unknown or missing columns, empty files and too many rows", async () => {
    expect((await parseImport("traveler_name,traveler_email,service,shoe_size\n", kenyaEtaV3, TODAY)).fileError).toMatch(/Unknown column: shoe_size/);
    expect((await parseImport("traveler_name,service\nA,guided\n", kenyaEtaV3, TODAY)).fileError).toMatch(/Missing column: traveler_email/);
    expect((await parseImport("", kenyaEtaV3, TODAY)).fileError).toMatch(/empty/);
    const many = ["traveler_name,traveler_email,service", ...Array.from({ length: MAX_IMPORT_ROWS + 1 }, (_, i) => `T ${i},t${i}@example.com,guided`)].join("\n");
    expect((await parseImport(many, kenyaEtaV3, TODAY)).fileError).toMatch(/Up to 200/);
  });

  it("accepts its own template", async () => {
    const result = await parseImport(importTemplate(), kenyaEtaV3, TODAY);
    expect(result.problems).toEqual([]);
    expect(result.rows).toHaveLength(1);
  });
});
