import { ImageResponse } from "next/og";

const GRADIENT = "linear-gradient(135deg, #2563eb 0%, #4f46e5 55%, #6d28d9 100%)";

function Mark({ px }: { px: number }) {
  return (
    <svg width={px} height={px} viewBox="0 0 32 32" fill="none">
      <rect x="3" y="8.5" width="26" height="15" rx="7.5" stroke="#fff" strokeWidth="2.4" />
      <circle cx="21.5" cy="16" r="4.5" fill="#fff" />
      <path d="M8.5 16H13.5M11.5 13.5L14 16L11.5 18.5" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function iconImage(size: number) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: GRADIENT, borderRadius: size * 0.28 }}>
        <Mark px={Math.round(size * 0.72)} />
      </div>
    ),
    { width: size, height: size },
  );
}

export function socialImage() {
  const tags = ["Adaptive Modules", "Built-in Desmos", "AI Tutor"];
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, color: "#fff", backgroundColor: "#1e1b4b", backgroundImage: "radial-gradient(circle at 15% 10%, #3b82f6 0%, rgba(59,130,246,0) 45%), radial-gradient(circle at 90% 90%, #8b5cf6 0%, rgba(139,92,246,0) 50%)" }}>
        <div style={{ display: "flex", width: 120, height: 120, borderRadius: 34, alignItems: "center", justifyContent: "center", background: GRADIENT, border: "3px solid rgba(255,255,255,0.35)" }}>
          <Mark px={84} />
        </div>
        <div style={{ display: "flex", fontSize: 108, fontWeight: 800, letterSpacing: -3, marginTop: 40 }}>SwitchPrep SAT</div>
        <div style={{ display: "flex", fontSize: 40, marginTop: 14, color: "#c7d2fe" }}>Real Bluebook Adaptive Mock Exams &amp; Training</div>
        <div style={{ display: "flex", gap: 18, marginTop: 52 }}>
          {tags.map((t) => (
            <div key={t} style={{ display: "flex", padding: "14px 30px", borderRadius: 999, fontSize: 28, fontWeight: 600, background: "rgba(255,255,255,0.14)", border: "2px solid rgba(255,255,255,0.3)" }}>{t}</div>
          ))}
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
