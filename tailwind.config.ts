import type { Config } from "tailwindcss";
import defaultColors from "tailwindcss/colors";

// Theme modes (light / dark / neon / violet) redefine these as CSS variables of
// "r g b" channels in globals.css, so every existing class follows the active mode.
const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;
const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
const ramp = (name: string) => Object.fromEntries(SHADES.map((n) => [n, v(`${name}-${n}`)]));
// Status hues: only the light text shades are themed (light mode swaps them for darker ones).
const hexToRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(" ");
const status = (name: "emerald" | "red" | "rose" | "amber") => ({
  ...defaultColors[name],
  ...Object.fromEntries(
    ([200, 300, 400] as const).map((n) => [
      n,
      `rgb(var(--${name}-${n}, ${hexToRgb(defaultColors[name][n])}) / <alpha-value>)`,
    ])
  ),
});

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          '"SF Pro Display"',
          '"Inter"',
          "sans-serif",
        ],
        serif: ["Georgia", "Cambria", "Times New Roman", "Times", "serif"],
        mono: ['"JetBrains Mono"', "Consolas", "Monaco", "monospace"],
      },
      colors: {
        white: v("c-white"),
        black: v("c-black"),
        zinc: ramp("zinc"),
        emerald: status("emerald"),
        red: status("red"),
        rose: status("rose"),
        amber: status("amber"),
        logo: v("logo-accent"),
        brand: {
          violet: v("brand-violet"),
          blue: v("brand-blue"),
          cyan: v("brand-cyan"),
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  plugins: [],
};

export default config;
