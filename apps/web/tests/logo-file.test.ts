import { describe, expect, it } from "vitest";
import { detectLogoType, unsafeSvgReason } from "../src/features/settings/logo-file";

const bytes = (...b: number[]) => new Uint8Array([...b, ...new Array(16).fill(0)]);
const text = (s: string) => new TextEncoder().encode(s);

describe("detectLogoType", () => {
  it("recognises real image files by their first bytes", () => {
    expect(detectLogoType(bytes(0x89, 0x50, 0x4e, 0x47))).toBe("image/png");
    expect(detectLogoType(bytes(0xff, 0xd8, 0xff))).toBe("image/jpeg");
    expect(detectLogoType(text("RIFF\0\0\0\0WEBPVP8 "))).toBe("image/webp");
    expect(detectLogoType(text('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBe("image/svg+xml");
    expect(detectLogoType(text('<?xml version="1.0"?>\n<svg></svg>'))).toBe("image/svg+xml");
  });

  it("rejects anything else, whatever its name or claimed type", () => {
    expect(detectLogoType(text("<html><script>alert(1)</script></html>"))).toBeNull();
    expect(detectLogoType(text("GIF89a"))).toBeNull();
    expect(detectLogoType(new Uint8Array())).toBeNull();
  });
});

describe("unsafeSvgReason", () => {
  it("accepts a plain SVG, including internal references and inline images", () => {
    expect(
      unsafeSvgReason(
        '<svg><defs><linearGradient id="g"/></defs><rect fill="url(#g)"/><use href="#g"/><image href="data:image/png;base64,AAAA"/></svg>',
      ),
    ).toBeNull();
  });

  it.each([
    ["<svg><script>alert(1)</script></svg>", "scripts"],
    ['<svg onload="alert(1)"></svg>', "event handlers"],
    ['<svg><a href="javascript:alert(1)"><text>x</text></a></svg>', "javascript: links"],
    ["<svg><foreignObject><div/></foreignObject></svg>", "embedded HTML"],
    ['<!DOCTYPE svg [<!ENTITY x "y">]><svg/>', "XML entities"],
    ['<svg><image href="https://evil.example/x.png"/></svg>', "links to outside files"],
  ])("refuses %s", (svg, reason) => {
    expect(unsafeSvgReason(svg)).toBe(reason);
  });
});
