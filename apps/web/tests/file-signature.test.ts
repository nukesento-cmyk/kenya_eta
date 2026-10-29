import { describe, it, expect } from "vitest";
import { sniffFileType } from "../src/lib/file-signature";

const bytes = (...b: number[]) => new Uint8Array(b);
const text = (s: string) => new TextEncoder().encode(s);

describe("sniffFileType", () => {
  it("recognises PDF, PNG and JPEG by their first bytes", () => {
    expect(sniffFileType(text("%PDF-1.7\n..."))).toBe("application/pdf");
    expect(sniffFileType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0))).toBe("image/png");
    expect(sniffFileType(bytes(0xff, 0xd8, 0xff, 0xe0, 0))).toBe("image/jpeg");
  });

  it("rejects files that only pretend to be documents", () => {
    expect(sniffFileType(text("<html><script>alert(1)</script>"))).toBeNull();
    expect(sniffFileType(text("MZ\x90\x00"))).toBeNull(); // Windows executable
    expect(sniffFileType(text("PK\x03\x04"))).toBeNull(); // zip / docx
    expect(sniffFileType(text("%PD"))).toBeNull(); // truncated
    expect(sniffFileType(new Uint8Array())).toBeNull();
  });
});
