import { describe, expect, it } from "vitest";
import { isLocalDatabase, sslFor } from "../ssl";

describe("sslFor", () => {
  it("requires SSL for hosted Supabase (direct and pooler)", () => {
    expect(sslFor("postgresql://postgres.ref:pw@aws-0-us-east-1.pooler.supabase.com:6543/postgres")).toBe("require");
    expect(sslFor("postgresql://postgres:pw@db.ref.supabase.co:5432/postgres")).toBe("require");
  });

  it("uses no SSL for the local Docker database", () => {
    expect(sslFor("postgresql://postgres:postgres@127.0.0.1:54322/postgres")).toBe(false);
    expect(sslFor("postgresql://postgres:postgres@localhost:54322/postgres")).toBe(false);
    expect(isLocalDatabase("postgresql://postgres:postgres@[::1]:54322/postgres")).toBe(true);
  });

  it("treats an unparseable URL as remote (fails safe: SSL on)", () => {
    expect(sslFor("not a url")).toBe("require");
  });
});
