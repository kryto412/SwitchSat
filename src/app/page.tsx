import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Glass } from "glisse";
import { Calculator, ChartColumn, Highlighter, Route } from "lucide-react";
import { LandingCtas } from "@/components/LandingCtas";
import { SwitchPrepMark, SwitchPrepWordmark } from "@/components/SwitchPrepLogo";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { GlassLink } from "@/components/ui/GlassLink";

const FEATURES = [
  {
    icon: Route,
    title: "Adaptive modules",
    body: "Module 1 routes you into an easier or harder Module 2, scored on the 400–1600 scale.",
  },
  {
    icon: Calculator,
    title: "Desmos built in",
    body: "Graphing and scientific calculators you can drag and resize, plus the reference sheet.",
  },
  {
    icon: Highlighter,
    title: "Test-day tools",
    body: "Highlighter with notes, line reader, answer eliminator and grid-in entry, as in Bluebook.",
  },
  {
    icon: ChartColumn,
    title: "Skill-level results",
    body: "See accuracy across all 8 domains and 29 skills, then redo every question you missed.",
  },
];

/** The hero object: a metal-framed tablet mid-test, lit from the upper right. */
function HeroDevice() {
  return (
    <div className="relative mx-auto aspect-[4/3] w-full max-w-[560px] [perspective:1400px]">
      <div className="absolute inset-[-16%] rounded-full bg-[radial-gradient(closest-side,var(--stage-light),transparent)]" />

      {/* The tablet is a dark device in every theme. */}
      <div
        data-mode="dark"
        data-glisse-backdrop=""
        className="absolute inset-0 [transform:rotateY(-16deg)_rotateX(6deg)_rotateZ(-3deg)]"
      >
        <div className="absolute inset-0 rounded-[32px] bg-[linear-gradient(135deg,#e4e4e7_0%,#a1a1aa_22%,#3f3f46_48%,#d4d4d8_70%,#52525b_100%)] p-2 shadow-[0_48px_96px_-24px_rgba(0,0,0,0.9)]">
          <div className="relative h-full w-full overflow-hidden rounded-[24px] bg-[#0b0b0d]">
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,rgba(255,255,255,0.1)_0%,transparent_32%)]" />

            <div className="flex h-10 items-center justify-between border-b border-white/10 px-5 text-[11px] text-zinc-400">
              <span className="font-medium text-zinc-200">Math, module 2</span>
              <span className="rounded-full bg-white/10 px-2 py-0.5 font-mono tabular-nums text-zinc-100">
                24:17
              </span>
              <span className="tabular-nums">Question 14 of 22</span>
            </div>
            <div className="grid h-[calc(100%-40px)] grid-cols-2 gap-4 p-5">
              <div className="space-y-2">
                <div className="h-2 w-11/12 rounded bg-zinc-700" />
                <div className="h-2 w-10/12 rounded bg-zinc-700" />
                <div className="h-2 w-9/12 rounded bg-zinc-700" />
                <div className="mt-4 rounded-lg border border-white/10 p-2">
                  <svg viewBox="0 0 100 60" className="w-full text-zinc-300">
                    <path d="M5 55 H95 M10 58 V2" stroke="currentColor" strokeWidth="0.8" opacity="0.4" />
                    <path d="M10 50 Q40 -10 90 40" stroke="currentColor" strokeWidth="1.6" fill="none" />
                  </svg>
                </div>
              </div>
              <div className="space-y-2">
                {["A", "B", "C", "D"].map((l) => (
                  <div
                    key={l}
                    className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 ${
                      l === "C" ? "border-white/60 bg-white/10" : "border-white/10"
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-full text-[8px] font-semibold ${
                        l === "C" ? "bg-white text-black" : "border border-zinc-500 text-zinc-400"
                      }`}
                    >
                      {l}
                    </span>
                    <div className="h-1.5 flex-1 rounded bg-zinc-700" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <Glass
        className="absolute bottom-8 left-4 px-4 py-3 sm:left-6"
        style={{ borderRadius: 16 }}
      >
        <p className="text-xs text-zinc-300">Predicted score</p>
        <p className="text-2xl font-semibold tabular-nums text-white">1540</p>
      </Glass>
    </div>
  );
}

// Tells Google which URL is the real home page.
export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

// Google site-name structured data, so results show "SwitchPrep" as the site name.
const SITE_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "SwitchPrep",
  alternateName: ["SwitchPrep SAT", "Switch Prep SAT"],
  url: "https://switchprep-sat.vercel.app/",
};

export default async function HomePage() {
  const session = await auth();
  if (session?.user) {
    redirect("/dashboard");
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-black text-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_JSON_LD) }}
      />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_70%_at_75%_35%,var(--stage-light),transparent_70%),radial-gradient(ellipse_50%_60%_at_15%_90%,var(--stage-light-2),transparent_70%)]" />

      <header className="relative z-20">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6 lg:px-10">
          <Link href="/" className="flex items-center gap-3">
            <SwitchPrepMark className="h-8 w-8" />
            <SwitchPrepWordmark />
          </Link>
          <nav className="flex items-center gap-2">
            <ThemeSwitcher className="mr-1" />
            <GlassLink href="/login" size="md">Sign in</GlassLink>
            <GlassLink href="/register" size="md">Create account</GlassLink>
          </nav>
        </div>
      </header>

      <main className="relative z-10">
        <section className="mx-auto grid min-h-[calc(100vh-5rem)] max-w-7xl items-center gap-16 px-6 pb-24 pt-4 lg:grid-cols-[1fr_1.1fr] lg:px-10">
          <div className="landing-rise">
            <h1 className="text-5xl font-semibold tracking-[-0.03em] sm:text-7xl">
              Switch<span className="text-logo">Prep</span> SAT
            </h1>
            <p className="mt-3 text-base text-zinc-400">Adaptive Digital SAT mock exams</p>
            <p className="mt-8 text-2xl font-medium tracking-tight text-zinc-100 sm:text-3xl">
              Take the test before test day
            </p>
            <p className="mt-4 max-w-md text-base leading-relaxed text-zinc-400">
              Full adaptive mocks with Desmos built in, then a score report that shows
              which skills to drill next.
            </p>
            <LandingCtas />
          </div>

          <HeroDevice />
        </section>

        <section className="mx-auto max-w-7xl px-6 pb-28 lg:px-10">
          <h2 className="mb-8 border-b border-white/10 pb-6 text-2xl font-medium tracking-tight sm:text-3xl">
            Built for test day
          </h2>
          <div className="grid gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <div key={title} className="bg-black p-6 transition-colors hover:bg-zinc-950">
                <Icon className="h-[18px] w-[18px] text-zinc-400" strokeWidth={1.5} />
                <h3 className="mt-6 text-base font-medium">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">{body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-white/10 py-8 text-center text-xs text-zinc-500">
        © {new Date().getFullYear()} SwitchPrep
      </footer>
    </div>
  );
}
