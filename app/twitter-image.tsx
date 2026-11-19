import { ImageResponse } from "next/og";
import { BRAND, SITE_NAME } from "@/lib/site";

export const alt = "Brijesh Murugesan: portfolio";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const pins = [BRAND.red, BRAND.purple, "#f59e0b", BRAND.blue, "#22a06b", "#0f6b4f", "#64748b"];

/** Static 1200x630 share card, rendered at build time. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 90px",
          background: `linear-gradient(135deg, ${BRAND.paper} 0%, #f9e6a8 55%, #cfe2b8 100%)`,
          color: BRAND.ink,
          position: "relative",
        }}
      >
        <div style={{ position: "absolute", right: -120, top: -120, width: 460, height: 460, borderRadius: 460, background: "#8dbdea", opacity: 0.55, display: "flex" }} />
        <div style={{ position: "absolute", right: 120, bottom: -160, width: 380, height: 380, borderRadius: 380, background: "#cfe2b8", display: "flex" }} />
        <div style={{ display: "flex", fontSize: 30, letterSpacing: 10, fontWeight: 700, color: "#6d6650" }}>PORTFOLIO</div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 118, fontWeight: 800, lineHeight: 0.95, marginTop: 14 }}>
          <span style={{ display: "flex", textShadow: `6px 6px 0 ${BRAND.yellow}` }}>BRIJESH</span>
          <span style={{ display: "flex", textShadow: `6px 6px 0 ${BRAND.yellow}` }}>MURUGESAN</span>
        </div>
        <div style={{ display: "flex", fontSize: 34, marginTop: 34, maxWidth: 760, color: "#3b3628" }}>
          Medical imaging AI, satellite and radar research, and an interactive map to explore it.
        </div>
        <div style={{ display: "flex", gap: 16, marginTop: 40 }}>
          {pins.map((c, i) => (
            <div key={c} style={{ display: "flex", width: 54, height: 54, borderRadius: 54, background: c, border: "5px solid #fff", color: "#fff", fontSize: 28, fontWeight: 800, alignItems: "center", justifyContent: "center" }}>
              {i + 1}
            </div>
          ))}
        </div>
        <div style={{ position: "absolute", bottom: 36, right: 60, display: "flex", fontSize: 28, fontWeight: 700 }}>{SITE_NAME.toLowerCase().replace(" ", "")}.com</div>
      </div>
    ),
    size,
  );
}
