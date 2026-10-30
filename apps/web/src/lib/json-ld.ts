/** Serialises structured data for a <script type="application/ld+json">, safely. */
export function jsonLd(data: unknown) {
  return { __html: JSON.stringify(data).replace(/</g, "\\u003c") };
}
