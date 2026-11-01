import { ImageResponse } from "next/og";

// Home-screen icon (iOS). Same mark as app/icon.svg.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#1e3a5f",
          color: "#ffffff",
          fontSize: 120,
          fontWeight: 700,
          fontFamily: "Georgia, serif",
          position: "relative",
        }}
      >
        e
        <div style={{ position: "absolute", top: 34, right: 34, width: 26, height: 26, borderRadius: 13, background: "#10b981" }} />
      </div>
    ),
    size,
  );
}
