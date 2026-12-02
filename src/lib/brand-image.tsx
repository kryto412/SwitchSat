import { ImageResponse } from "next/og";
import { markSvgMarkup } from "@/components/SwitchPrepLogo";

const BG = "#030716";

/** The gradient mark as an <img>: satori renders standalone SVG more faithfully than inline gradients. */
function Mark({ px }: { px: number }) {
  const src = `data:image/svg+xml;base64,${Buffer.from(markSvgMarkup(px, BG)).toString("base64")}`;
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
  return <img src={src} width={px} height={px} />;
}

/** Favicon / touch icon: the gradient mark on a navy rounded tile. */
export function iconImage(size: number) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: BG,
          borderRadius: size * 0.22,
        }}
      >
        <Mark px={Math.round(size * 0.82)} />
      </div>
    ),
    { width: size, height: size },
  );
}

/** Link preview (Open Graph / Twitter): the landing hero as a 1200×630 card. */
export function socialImage() {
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
          color: "#fff",
          backgroundColor: BG,
          backgroundImage:
            "radial-gradient(ellipse 60% 75% at 85% 20%, rgba(34,211,238,0.22) 0%, rgba(34,211,238,0) 70%), radial-gradient(ellipse 50% 60% at 10% 100%, rgba(139,92,246,0.22) 0%, rgba(139,92,246,0) 70%)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <Mark px={64} />
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 36, fontWeight: 600 }}>
            <div style={{ display: "flex" }}>
              <span style={{ color: "#f4f4f5" }}>Switch</span>
              <span style={{ color: "#a78bfa" }}>Prep</span>
            </div>
            <div style={{ display: "flex", fontSize: 22, padding: "2px 12px", borderRadius: 999, color: "#22d3ee", border: "2px solid rgba(34,211,238,0.45)", background: "rgba(34,211,238,0.1)" }}>
              SAT
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 112, fontWeight: 600, letterSpacing: -4 }}>
            <span>Switch</span>
            <span style={{ color: "#a78bfa" }}>Prep</span>
            <span style={{ marginLeft: 28 }}>SAT</span>
          </div>
          <div style={{ display: "flex", fontSize: 36, marginTop: 12, color: "#a1a1aa" }}>
            Adaptive Digital SAT mock exams
          </div>
          <div style={{ display: "flex", fontSize: 48, fontWeight: 500, marginTop: 44, color: "#f4f4f5" }}>
            Take the test before test day
          </div>
        </div>

        <div style={{ display: "flex", gap: 16, fontSize: 26, color: "#a1a1aa" }}>
          {["Adaptive modules", "Desmos built in", "Skill-level results"].map((t) => (
            <div
              key={t}
              style={{
                display: "flex",
                padding: "10px 24px",
                borderRadius: 999,
                border: "1.5px solid rgba(125,211,252,0.25)",
              }}
            >
              {t}
            </div>
          ))}
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
