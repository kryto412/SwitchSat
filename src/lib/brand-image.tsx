import { ImageResponse } from "next/og";
import { MARK_BLADES, MARK_RING } from "@/components/SwitchPrepLogo";

const INK = "#f4f4f5";

function Mark({ px, color = INK }: { px: number; color?: string }) {
  return (
    <svg width={px} height={px} viewBox="0 0 32 32" fill="none">
      <circle
        cx={MARK_RING.cx}
        cy={MARK_RING.cy}
        r={MARK_RING.r}
        stroke={color}
        strokeWidth={MARK_RING.strokeWidth}
      />
      {MARK_BLADES.map((d) => (
        <path key={d} d={d} fill={color} />
      ))}
    </svg>
  );
}

/** Favicon / touch icon: the light mark on a black rounded tile. */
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
          background: "#000",
          borderRadius: size * 0.22,
        }}
      >
        <Mark px={Math.round(size * 0.74)} />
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
          backgroundColor: "#000",
          backgroundImage:
            "radial-gradient(ellipse 60% 75% at 80% 30%, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0) 70%)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <Mark px={56} />
          <div style={{ display: "flex", fontSize: 32, fontWeight: 500, color: "#e4e4e7" }}>
            SwitchPrep
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 112, fontWeight: 600, letterSpacing: -4 }}>
            SwitchPrep SAT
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
                border: "1.5px solid rgba(255,255,255,0.18)",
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
