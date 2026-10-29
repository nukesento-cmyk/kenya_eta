/**
 * Identifies a file by its first bytes ("magic numbers") instead of trusting
 * the name or the type the browser claims. Only the formats travelers may
 * upload are recognised; anything else returns null and is rejected.
 */
export type SniffedType = "application/pdf" | "image/png" | "image/jpeg";

const SIGNATURES: { type: SniffedType; bytes: number[] }[] = [
  { type: "application/pdf", bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] }, // %PDF-
  { type: "image/png", bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { type: "image/jpeg", bytes: [0xff, 0xd8, 0xff] },
];

export function sniffFileType(head: Uint8Array): SniffedType | null {
  for (const sig of SIGNATURES) {
    if (head.length >= sig.bytes.length && sig.bytes.every((b, i) => head[i] === b)) {
      return sig.type;
    }
  }
  return null;
}
