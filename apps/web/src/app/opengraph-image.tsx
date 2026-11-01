import { ImageResponse } from "next/og";
import { getActiveBrand } from "@/lib/brand-resolver";

// The preview image when a page is shared (WhatsApp, LinkedIn, X, Slack…) and
// what search and AI tools show beside the site. Pages can override it.
export const alt = "eTAhelp: Kenya eTA preparation and review";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  const { config } = getActiveBrand();
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "#ffffff",
          color: "#0f172a",
          fontFamily: "Georgia, serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 44, fontWeight: 700, color: "#1e3a5f" }}>{config.displayName}</div>
          <div style={{ marginTop: 8, fontSize: 18, letterSpacing: 6, textTransform: "uppercase", color: "#64748b", fontFamily: "sans-serif" }}>
            {config.tagline}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05, maxWidth: 940 }}>Kenya eTAs, done right.</div>
          <div style={{ marginTop: 24, fontSize: 30, color: "#475569", fontFamily: "sans-serif", maxWidth: 940 }}>
            A checklist for your trip, secure document upload and human review before you submit.
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", fontSize: 22, color: "#475569", fontFamily: "sans-serif" }}>
          <div style={{ width: 14, height: 14, borderRadius: 7, background: "#10b981", marginRight: 14 }} />
          Private assistance service · Not a government website
        </div>
      </div>
    ),
    size,
  );
}
