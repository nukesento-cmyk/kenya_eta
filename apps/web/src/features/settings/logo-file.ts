// Pure checks for uploaded logo files (no database), so they can be unit tested.
export const LOGO_MAX_BYTES = 200 * 1024;
export const LOGO_TYPES = ["image/svg+xml", "image/png", "image/webp", "image/jpeg"] as const;

/** Checks a file's real type from its first bytes (the browser-supplied type can't be trusted). */
export function detectLogoType(bytes: Uint8Array): (typeof LOGO_TYPES)[number] | null {
  const starts = (...sig: number[]) => sig.every((b, i) => bytes[i] === b);
  if (starts(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x52, 0x49, 0x46, 0x46) && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  const head = new TextDecoder().decode(bytes.slice(0, 1024)).trimStart().toLowerCase();
  if (head.startsWith("<svg") || (head.startsWith("<?xml") && head.includes("<svg"))) return "image/svg+xml";
  return null;
}

/** SVGs can carry scripts; refuse anything active rather than trying to clean it. */
export function unsafeSvgReason(svg: string): string | null {
  const s = svg.toLowerCase();
  if (s.includes("<script")) return "scripts";
  if (/\son[a-z]+\s*=/.test(s)) return "event handlers";
  if (s.includes("javascript:")) return "javascript: links";
  if (s.includes("<foreignobject")) return "embedded HTML";
  if (/<!entity|<!doctype/.test(s)) return "XML entities";
  if (/(?:href|src)\s*=\s*["'](?!#|data:image\/)/.test(s)) return "links to outside files";
  return null;
}
