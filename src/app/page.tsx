import Link from "next/link";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import {
  Calculator,
  Sparkles,
  BarChart3,
  CheckCircle2,
  ArrowRight,
  Clock,
} from "lucide-react";
import { AmbientBackdrop } from "@/components/AmbientBackdrop";
import { SwitchPrepLogo } from "@/components/SwitchPrepLogo";
import { LiquidGlassCard } from "@/components/ui/LiquidGlassCard";

export default async function HomePage() {
  const session = await auth();
  if (session?.user) {
    redirect("/dashboard");
  }

  return (
    <div className="relative min-h-screen text-slate-900">
      <AmbientBackdrop />

      <header className="liquid-glass sticky top-0 z-40 border-x-0 border-t-0">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <SwitchPrepLogo size="md" />
            <span className="text-lg font-bold tracking-tight">
              SwitchPrep SAT
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="spring-pill rounded-full px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-white/70"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="spring-pill rounded-full bg-blue-700 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-800"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-16 sm:py-24">
        <div className="mx-auto max-w-3xl text-center">
          <span className="liquid-glass inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold text-blue-800">
            <Sparkles className="h-3.5 w-3.5 text-blue-700" />
            Authentic Digital SAT Adaptive Simulation
          </span>
          <h1 className="mt-6 text-4xl font-bold tracking-[-0.025em] text-slate-900 sm:text-5xl">
            Master the Digital SAT in a true Bluebook testing environment
          </h1>
          <p className="mt-6 text-lg leading-relaxed text-slate-600">
            Practice with multistage adaptive modules, dual-mode Desmos
            graphing &amp; scientific calculators, 5-color pastel highlighting,
            and domain-level analytics.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/login"
              className="spring-pill inline-flex items-center gap-2 rounded-full bg-blue-700 px-7 py-3.5 text-base font-semibold text-white shadow-lg hover:bg-blue-800"
            >
              Launch Demo Student Account
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/register"
              className="spring-pill liquid-glass inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-base font-semibold text-slate-800"
            >
              Create Free Account
            </Link>
          </div>
        </div>

        {/* 12-Column Asymmetric Bento Grid */}
        <div className="mt-16 grid grid-cols-1 gap-6 md:grid-cols-12">
          <div className="md:col-span-7">
            <LiquidGlassCard tilt floatSlot={1} className="h-full">
              <div className="flex h-12 w-12 items-center justify-center rounded-[16px] bg-blue-700 text-white shadow-sm">
                <Clock className="h-6 w-6" />
              </div>
              <h2 className="mt-6 text-xl font-bold text-slate-900">
                Multistage Adaptive Engine
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Module 1 performance dynamically routes you into Easy or Hard
                Module 2 with realistic 400–1600 scaled scoring, strict fullscreen
                proctoring, and a 5-minute locked timer alert.
              </p>
            </LiquidGlassCard>
          </div>

          <div className="md:col-span-5">
            <LiquidGlassCard tilt floatSlot={2} className="h-full">
              <div className="flex h-12 w-12 items-center justify-center rounded-[16px] bg-indigo-700 text-white shadow-sm">
                <Calculator className="h-6 w-6" />
              </div>
              <h2 className="mt-6 text-xl font-bold text-slate-900">
                Dual-Mode Desmos &amp; Reference
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Draggable, resizable Desmos Graphing &amp; Scientific calculator
                and official geometry Reference Sheet with inline SVG figures.
              </p>
            </LiquidGlassCard>
          </div>

          <div className="md:col-span-5">
            <LiquidGlassCard tilt floatSlot={2} className="h-full">
              <div className="flex h-12 w-12 items-center justify-center rounded-[16px] bg-emerald-600 text-white shadow-sm">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h2 className="mt-6 text-xl font-bold text-slate-900">
                Bluebook Test-Day Tools
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Split-screen reader, 5-color pastel highlighter with notes, Line
                Reader, ABC option eliminator, and SPR grid-in.
              </p>
            </LiquidGlassCard>
          </div>

          <div className="md:col-span-7">
            <LiquidGlassCard tilt floatSlot={3} className="h-full">
              <div className="flex h-12 w-12 items-center justify-center rounded-[16px] bg-amber-500 text-white shadow-sm">
                <BarChart3 className="h-6 w-6" />
              </div>
              <h2 className="mt-6 text-xl font-bold text-slate-900">
                Topic Drills, Module Tests &amp; Mistake Bank
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Build targeted drills across all 8 official DSAT domains and 29
                skills with live database counts, track your progression, and
                master missed questions.
              </p>
            </LiquidGlassCard>
          </div>
        </div>
      </main>
    </div>
  );
}
