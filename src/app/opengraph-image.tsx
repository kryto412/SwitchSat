import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "SwitchPrep SAT";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          color: "#ffffff",
          backgroundColor: "#1e1b4b",
          backgroundImage:
            "radial-gradient(circle at 15% 10%, #3b82f6 0%, rgba(59,130,246,0) 45%), radial-gradient(circle at 90% 90%, #8b5cf6 0%, rgba(139,92,246,0) 50%)",
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 96,
            fontWeight: 800,
            letterSpacing: -2,
          }}
        >
          SwitchPrep SAT
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 38,
            marginTop: 20,
            color: "#c7d2fe",
          }}
        >
          Real adaptive SAT mocks. Built-in Desmos. Zero clutter.
        </div>
      </div>
    ),
    { ...size }
  );
}
