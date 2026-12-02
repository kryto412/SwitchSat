import Link from "next/link";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Calculator, BarChart3, Clock, Highlighter } from "lucide-react";
import { LandingCtas } from "@/components/LandingCtas";

/** Lightning-style "S" mark, echoing a sharp gaming-brand glyph. */
function BrandMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M14.5 2 5 13.2h5.6L8.8 22 19 9.8h-5.7L14.5 2Z" />
    </svg>
  );
}

const FEATURES = [
  {
    icon: Clock,
    title: "Adaptive Engine",
    body: "Module 1 routes you into an easy or hard Module 2, scored on the real 400–1600 scale.",
  },
  {
    icon: Calculator,
    title: "Desmos Built In",
    body: "Draggable graphing and scientific calculators plus the official reference sheet.",
  },
  {
    icon: Highlighter,
    title: "Test-Day Tools",
    body: "Highlighter with notes, line reader, answer eliminator and grid-in, like Bluebook.",
  },
  {
    icon: BarChart3,
    title: "Score Analytics",
    body: "Drill all 8 domains and 29 skills, then clear your mistake bank question by question.",
  },
];

/** The floating "product": a chrome-framed tablet showing a test question. */
function HeroDevice() {
  return (
    <div className="relative mx-auto aspect-[4/3] w-full max-w-[560px] [perspective:1400px]">
      {/* spotlight behind the device */}
      <div className="absolute inset-[-20%] rounded-full bg-[radial-gradient(closest-side,rgba(255,255,255,0.22),rgba(255,255,255,0.05)_55%,transparent)] blur-2xl" />

      <div className="landing-float absolute inset-0 [transform:rotateY(-18deg)_rotateX(8deg)_rotateZ(-4deg)] [transform-style:preserve-3d]">
        {/* chrome bezel */}
        <div className="absolute inset-0 rounded-[34px] bg-[linear-gradient(135deg,#f4f4f5_0%,#a1a1aa_22%,#3f3f46_48%,#d4d4d8_70%,#52525b_100%)] p-[10px] shadow-[0_60px_120px_-20px_rgba(0,0,0,0.9),0_0_80px_rgba(255,255,255,0.08)]">
          <div className="relative h-full w-full overflow-hidden rounded-[26px] bg-[#0b0b0d] ring-1 ring-black">
            {/* screen glare */}
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,rgba(255,255,255,0.14)_0%,transparent_35%)]" />

            {/* fake exam UI */}
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3 text-[10px] text-zinc-400">
              <span className="font-semibold text-zinc-200">Math · Module 2</span>
              <span className="rounded-full bg-white/10 px-2 py-0.5 font-mono text-zinc-100">
                24:17
              </span>
              <span>Q 14 / 22</span>
            </div>
            <div className="grid h-[calc(100%-41px)] grid-cols-2 gap-4 p-5">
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
                      l === "C" ? "border-white/70 bg-white/10" : "border-white/10"
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-full text-[8px] font-bold ${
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

      {/* floating score chip */}
      <div className="landing-float-slow absolute -bottom-4 -left-2 rounded-2xl border border-white/15 bg-black/60 px-4 py-3 backdrop-blur-md sm:-left-8">
        <p className="text-[10px] uppercase tracking-[0.2em] text-zinc-400">Predicted</p>
        <p className="bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-2xl font-bold text-transparent">
          1540
        </p>
      </div>
    </div>
  );
}

export default async function HomePage() {
  const session = await auth();
  if (session?.user) {
    redirect("/dashboard");
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-black text-white">
      {/* stage lighting: soft beam from the upper right, dark horizon below */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_70%_at_75%_35%,rgba(255,255,255,0.13),transparent_70%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-[78vh] h-[40vh] bg-[radial-gradient(ellipse_80%_100%_at_60%_0%,#27272a_0%,#09090b_45%,#000_75%)] opacity-80" />

      <header className="relative z-20">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6 lg:px-10">
          <Link href="/" className="flex items-center gap-2">
            <BrandMark className="h-6 w-6" />
            <span className="text-sm font-extrabold uppercase tracking-[0.18em]">
              SwitchPrep
              <sup className="ml-0.5 text-[8px] font-medium">®</sup>
            </span>
          </Link>
          <nav className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-full px-4 py-2 text-sm font-medium text-zinc-300 transition hover:text-white"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="rounded-full border border-white/25 px-5 py-2 text-sm font-semibold transition hover:bg-white hover:text-black"
            >
              Get Started
            </Link>
          </nav>
        </div>
      </header>

      <main className="relative z-10">
        <section className="mx-auto grid min-h-[calc(100vh-5rem)] max-w-7xl items-center gap-16 px-6 pb-24 pt-6 lg:grid-cols-[1fr_1.1fr] lg:px-10">
          <div className="landing-rise">
            <h1 className="text-5xl font-bold tracking-[-0.03em] sm:text-7xl">
              SwitchPrep{" "}
              <span className="bg-gradient-to-b from-white via-zinc-200 to-zinc-500 bg-clip-text text-transparent">
                SAT
              </span>
            </h1>
            <p className="mt-3 text-sm font-medium tracking-wide text-zinc-400 sm:text-base">
              Adaptive Digital SAT Mock Exams
            </p>
            <p className="mt-8 text-2xl font-semibold tracking-tight text-zinc-100 sm:text-3xl">
              Score First with Practice.
            </p>
            <p className="mt-4 max-w-md text-base leading-relaxed text-zinc-400">
              The real Bluebook experience: adaptive modules, built-in Desmos,
              and analytics that show you exactly where to focus.
            </p>
            <LandingCtas />
          </div>

          <HeroDevice />
        </section>

        <section className="mx-auto max-w-7xl px-6 pb-28 lg:px-10">
          <div className="mb-10 flex items-end justify-between border-b border-white/10 pb-6">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Built for test day</h2>
            <span className="hidden text-xs uppercase tracking-[0.25em] text-zinc-500 sm:block">
              Features
            </span>
          </div>
          <div className="grid gap-px overflow-hidden rounded-3xl border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <div
                key={title}
                className="group bg-black p-7 transition hover:bg-zinc-950"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-zinc-100 to-zinc-500 text-black shadow-[0_0_24px_rgba(255,255,255,0.12)]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-6 text-lg font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">{body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-white/10 py-8 text-center text-xs text-zinc-500">
        © {new Date().getFullYear()} SwitchPrep SAT
      </footer>
    </div>
  );
}
