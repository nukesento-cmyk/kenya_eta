import { connection } from "next/server";
import { getSiteLogoFile } from "@/features/settings/logo";

// Serves the logo uploaded in Staff → Appearance. URLs carry ?v=<version>, so
// each version can be cached for a long time.
export async function GET() {
  await connection();
  const logo = await getSiteLogoFile().catch(() => null);
  if (!logo) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(logo.bytes), {
    headers: {
      "Content-Type": logo.type,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      // Opened directly, an SVG is a document: never let it run anything.
      "Content-Security-Policy": "default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox",
    },
  });
}
