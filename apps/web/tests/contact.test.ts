import { describe, expect, it } from "vitest";
import { validateContact, type ContactInput } from "../src/features/contact/topics";

const ok: ContactInput = {
  name: "Ada Traveler",
  email: "ada@example.com",
  topic: "payment",
  caseReference: "",
  message: "I was charged twice for my case.",
};

describe("contact form checks", () => {
  it("accepts a complete message", () => {
    expect(validateContact(ok)).toEqual({});
  });

  it("names every field that needs fixing", () => {
    const errors = validateContact({ name: "", email: "not-an-email", topic: "", caseReference: "", message: "hi" });
    expect(Object.keys(errors).sort()).toEqual(["email", "message", "name", "topic"]);
  });

  it("rejects topics that aren't on the list, including built-in object keys", () => {
    expect(validateContact({ ...ok, topic: "constructor" }).topic).toBeDefined();
    expect(validateContact({ ...ok, topic: "toString" }).topic).toBeDefined();
  });

  it("limits long messages", () => {
    expect(validateContact({ ...ok, message: "x".repeat(4001) }).message).toMatch(/4,000/);
  });
});
