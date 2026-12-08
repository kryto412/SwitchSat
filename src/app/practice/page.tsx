"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Check,
  Clock,
  Layers,
  Loader2,
  Play,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Target,
} from "lucide-react";
import { AmbientBackdrop } from "@/components/AmbientBackdrop";
import { AppNavbar } from "@/components/AppNavbar";
import { LiquidGlassCard } from "@/components/ui/LiquidGlassCard";
import {
  getDomainsForSection,
  getSkillsForDomains,
  type SatSection,
} from "@/lib/sat-taxonomy";
import { cn } from "@/lib/utils";
import {
  CUSTOM_LEVELS,
  type CustomLength,
  type CustomLevel,
  type CustomSection,
  type CustomTiming,
} from "@/lib/custom-mock";
import { MATH_DOMAINS, RW_DOMAINS } from "@/lib/constants";
import {
  CUSTOM_LEVEL_LABELS,
  REALISTIC_CATEGORY,
  estimateEligibility,
  pickDefaultMockId,
  sortMocksRealisticFirst,
} from "@/lib/mock-ui";
import { Button, Checkbox, Combobox, Glass, SegmentedControl } from "glisse";

type LauncherMode = "topic" | "module" | "mock";
type FilterMode = "unseen" | "all" | "mistakes";
type DifficultyKey = "EASY" | "MEDIUM" | "HARD";

interface CountsResponse {
  section: SatSection;
  domainCounts: Record<string, number>;
  skillCounts: Record<string, number>;
  difficultyCounts: Record<DifficultyKey, number>;
  totalMatching: number;
}

interface ExamListItem {
  id: string;
  title: string;
  description: string;
  category?: string;
  formCode?: string | null;
  sourceLabel?: string | null;
  isDiagnostic: boolean;
  completedByMe?: boolean;
  attempts: Array<{
    id: string;
    status: string;
    currentStage: string;
    totalScore: number | null;
  }>;
}

function PracticeBuilderInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialSkill = searchParams.get("skill") ?? "";
  const initialModeParam = searchParams.get("mode") ?? "";

  const [section, setSection] = useState<SatSection>("RW");
  const [launcherMode, setLauncherMode] = useState<LauncherMode>("topic");

  // Topic Practice state
  const [selectedDomains, setSelectedDomains] = useState<string[]>(() =>
    getDomainsForSection("RW")
  );
  const [selectedSkills, setSelectedSkills] = useState<string[]>(() =>
    initialSkill ? [initialSkill] : []
  );
  const [selectedDifficulties, setSelectedDifficulties] = useState<DifficultyKey[]>([
    "EASY",
    "MEDIUM",
    "HARD",
  ]);
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [isTimed, setIsTimed] = useState<boolean>(false);
  const [filterMode, setFilterMode] = useState<FilterMode>(
    initialModeParam === "mistakes" ? "mistakes" : "unseen"
  );

  // Live counts
  const [counts, setCounts] = useState<CountsResponse | null>(null);
  const [loadingCounts, setLoadingCounts] = useState(false);

  // Module / Section Test state
  const [sectionTestFormat, setSectionTestFormat] = useState<"FULL_SECTION" | "SINGLE_MODULE">("FULL_SECTION");
  const [moduleTier, setModuleTier] = useState<"BASE" | "EASY" | "HARD">("BASE");
  const [moduleExamMode, setModuleExamMode] = useState<"STRICT" | "FLEXIBLE">("STRICT");

  // Full Mock Exam state
  const [exams, setExams] = useState<ExamListItem[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string>("");
  const [examCategoryFilter, setExamCategoryFilter] = useState<string>("ALL");
  const [mockMode, setMockMode] = useState<"ADAPTIVE" | "FIXED" | "CUSTOM">("ADAPTIVE");
  const [fixedTier, setFixedTier] = useState<"FIXED_HARD" | "FIXED_EASY">("FIXED_HARD");
  const [customLevel, setCustomLevel] = useState<CustomLevel>("STANDARD");
  const [customSection, setCustomSection] = useState<CustomSection>("BOTH");
  const [customLength, setCustomLength] = useState<CustomLength>("FULL");
  const [customTiming, setCustomTiming] = useState<CustomTiming>("STANDARD");
  const [customDomains, setCustomDomains] = useState<string[]>([]);
  const customDomainChoices: readonly string[] =
    customSection === "RW" ? RW_DOMAINS : customSection === "MATH" ? MATH_DOMAINS : [...RW_DOMAINS, ...MATH_DOMAINS];
  const mockModule2Mode: "ADAPTIVE" | "FIXED_HARD" | "FIXED_EASY" =
    mockMode === "FIXED" ? fixedTier : "ADAPTIVE";
  const [mockExamMode, setMockExamMode] = useState<"STRICT" | "FLEXIBLE">("STRICT");

  const eligibility = estimateEligibility({
    examCategory: exams.find((e) => e.id === selectedExamId)?.category ?? null,
    completedByMe: exams.find((e) => e.id === selectedExamId)?.completedByMe ?? false,
    mockMode,
    examMode: mockExamMode,
  });
  const eligibilityText = eligibility.counts
    ? "This attempt will count toward your score estimate"
    : `This attempt won't count toward your estimate: ${eligibility.reason}`;

  const [launching, setLaunching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSectionChange = (nextSec: SatSection) => {
    setSection(nextSec);
    setSelectedDomains(getDomainsForSection(nextSec));
    setSelectedSkills([]);
    setErrorMsg(null);
  };

  useEffect(() => {
    let cancelled = false;
    async function fetchCounts() {
      setLoadingCounts(true);
      const params = new URLSearchParams();
      params.set("section", section);
      if (selectedDomains.length > 0) params.set("domains", selectedDomains.join(","));
      if (selectedSkills.length > 0) params.set("skills", selectedSkills.join(","));
      params.set("filterMode", filterMode);

      const res = await fetch(`/api/practice/counts?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok && !cancelled) {
        setCounts(await res.json());
      }
      if (!cancelled) setLoadingCounts(false);
    }
    fetchCounts();
    return () => {
      cancelled = true;
    };
  }, [section, selectedDomains, selectedSkills, filterMode]);

  useEffect(() => {
    async function loadExams() {
      const res = await fetch("/api/exams", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const list = sortMocksRealisticFirst<ExamListItem>(data.exams ?? []);
        setExams(list);
        if (list.length > 0) setSelectedExamId(pickDefaultMockId(list));
      }
    }
    loadExams();
  }, []);

  const allSectionDomains = useMemo(() => getDomainsForSection(section), [section]);
  const visibleSkills = useMemo(
    () => getSkillsForDomains(section, selectedDomains),
    [section, selectedDomains]
  );

  const toggleDomain = (d: string) => {
    setSelectedDomains((prev) => {
      if (prev.includes(d)) {
        if (prev.length === 1) return prev;
        const next = prev.filter((x) => x !== d);
        const allowedSkills = new Set(getSkillsForDomains(section, next));
        setSelectedSkills((sk) => sk.filter((s) => allowedSkills.has(s)));
        return next;
      }
      return [...prev, d];
    });
  };

  const toggleSkill = (sk: string) => {
    setSelectedSkills((prev) =>
      prev.includes(sk) ? prev.filter((x) => x !== sk) : [...prev, sk]
    );
  };

  const toggleDifficulty = (diff: DifficultyKey) => {
    setSelectedDifficulties((prev) => {
      if (prev.includes(diff)) {
        if (prev.length === 1) return prev;
        return prev.filter((x) => x !== diff);
      }
      return [...prev, diff];
    });
  };

  const activeDifficultyMatching = useMemo(() => {
    if (!counts) return 0;
    return selectedDifficulties.reduce(
      (sum, d) => sum + (counts.difficultyCounts[d] ?? 0),
      0
    );
  }, [counts, selectedDifficulties]);

  const effectiveCount =
    activeDifficultyMatching > 0
      ? Math.min(questionCount, activeDifficultyMatching)
      : questionCount;

  const timedMinutes = useMemo(() => {
    return section === "RW"
      ? Math.ceil(effectiveCount * 1.25)
      : Math.ceil(effectiveCount * 1.6);
  }, [section, effectiveCount]);

  const handleLaunchTopicPractice = useCallback(async () => {
    setLaunching(true);
    setErrorMsg(null);
    const res = await fetch("/api/practice/start-drill", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        section,
        domains: selectedDomains,
        skills: selectedSkills,
        difficulties: selectedDifficulties,
        count: questionCount,
        isTimed,
        filterMode,
      }),
    });
    const data = await res.json();
    setLaunching(false);
    if (!res.ok) {
      setErrorMsg(data.error ?? "Could not start practice drill.");
      return;
    }
    router.push(`/practice/session/${data.sessionId}`);
  }, [
    section,
    selectedDomains,
    selectedSkills,
    selectedDifficulties,
    questionCount,
    isTimed,
    filterMode,
    router,
  ]);

  const handleLaunchModuleTest = async () => {
    setLaunching(true);
    setErrorMsg(null);
    const res = await fetch("/api/practice/start-module", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        format: sectionTestFormat,
        section,
        difficulty: moduleTier,
        tier: moduleTier,
        examMode: moduleExamMode,
      }),
    });
    const data = await res.json();
    setLaunching(false);
    if (!res.ok) {
      setErrorMsg(data.error ?? "Could not start test.");
      return;
    }
    router.push(`/exam/${data.attemptId}`);
  };

  const handleLaunchCustomMock = async () => {
    setLaunching(true);
    setErrorMsg(null);
    const res = await fetch("/api/attempts/custom", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        level: customLevel,
        examMode: mockExamMode,
        section: customSection,
        length: customLength,
        timing: customTiming,
        // Skill areas from a section that was switched off are dropped.
        domains: customDomains.filter((d) => customDomainChoices.includes(d)),
      }),
    });
    const data = await res.json();
    setLaunching(false);
    if (!res.ok || !data.attempt?.id) {
      setErrorMsg(data.error ?? "Could not start custom mock.");
      return;
    }
    router.push(`/exam/${data.attempt.id}`);
  };

  // Category chips: only categories that actually have exams are rendered.
  const categoryTabs = useMemo(() => {
    const all = [
      { id: REALISTIC_CATEGORY, label: "SwitchPrep realistic mocks" },
      { id: "NOVEMBER_2026", label: "November 2026 SAT (forms A–D)" },
      { id: "DECEMBER_2026", label: "December 2026 practice mock" },
      { id: "BLUEBOOK", label: "Bluebook official (4–11)" },
    ];
    return [
      { id: "ALL", label: "All mock exams" },
      ...all.filter((t) => exams.some((ex) => ex.category === t.id)),
    ];
  }, [exams]);

  const visibleExams = useMemo(
    () =>
      exams.filter(
        (ex) => examCategoryFilter === "ALL" || ex.category === examCategoryFilter
      ),
    [exams, examCategoryFilter]
  );

  const handleLaunchFullMock = async (examIdOverride?: string) => {
    const targetId = examIdOverride ?? selectedExamId;
    if (!targetId) return;
    setLaunching(true);
    setErrorMsg(null);
    const selectedExam = exams.find((e) => e.id === targetId);
    const latest = selectedExam?.attempts[0];
    const isCompleted = latest?.status === "COMPLETED";

    const res = await fetch("/api/attempts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        examId: targetId,
        forceNew: Boolean(isCompleted),
        module2Mode: mockModule2Mode,
        examMode: mockExamMode,
      }),
    });
    const data = await res.json();
    setLaunching(false);
    if (!res.ok || !data.attempt?.id) {
      setErrorMsg(data.error ?? "Could not launch mock exam.");
      return;
    }
    router.push(`/exam/${data.attempt.id}`);
  };

  return (
    <div className="relative min-h-screen">
      <AmbientBackdrop />
      <AppNavbar />

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6">
        {/* Top Header & Liquid Glass Segmented Controls (matching Dashboard) */}
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <h1 className="text-3xl font-bold tracking-[-0.025em] text-white">
              Practice hub
            </h1>
            <p className="mt-2 text-sm text-zinc-400">
              Build targeted topic drills, run single timed Bluebook modules, or launch a full adaptive mock.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-3">
            {/* Section Switcher */}
            <div className="flex">
              {launcherMode === "mock" ? (
                <Glass className="rounded-full px-4 py-1.5 text-xs font-semibold text-white">
                  {mockMode !== "CUSTOM" || customSection === "BOTH"
                    ? "Full test: Reading & Writing + Math"
                    : customSection === "RW"
                      ? "Custom: Reading & Writing only"
                      : "Custom: Math only"}
                </Glass>
              ) : (
                <SegmentedControl className="seg-wide"
                  aria-label="Section"
                  items={[
                    { value: "RW", label: "Reading & Writing" },
                    { value: "MATH", label: "Math" },
                  ]}
                  value={section}
                  onValueChange={(v) => handleSectionChange(v as "RW" | "MATH")}
                />
              )}
            </div>

            {/* Mode Switcher */}
            <div className="flex">
              <SegmentedControl className="seg-wide"
                aria-label="Practice type"
                items={[
                  { value: "topic", label: "Topic practice" },
                  { value: "module", label: "Module test" },
                  { value: "mock", label: "Full mock exam" },
                ]}
                value={launcherMode}
                onValueChange={(v) => {
                  setLauncherMode(v as typeof launcherMode);
                  setErrorMsg(null);
                }}
              />
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-300">
            {errorMsg}
          </div>
        )}

        {/* MODE 1: TOPIC PRACTICE (12-Col Bento Grid) */}
        {launcherMode === "topic" && (
          <div className="grid grid-cols-12 gap-6">
            {/* Left 8 Columns: Domains, Skills, Difficulty & Pool */}
            <div className="col-span-12 space-y-6 lg:col-span-8">
              <LiquidGlassCard>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Target className="h-4 w-4 text-white" />
                    <h2 className="text-base font-bold text-white">
                      Domains &amp; skills
                    </h2>
                  </div>
                  <Button type="button" size="sm" onClick={() => setSelectedDomains(allSectionDomains)}>
                    Select all domains
                  </Button>
                </div>

                {/* Domains */}
                <div className="mt-4 flex flex-wrap gap-2">
                  {allSectionDomains.map((d) => {
                    const active = selectedDomains.includes(d);
                    const count = counts?.domainCounts[d] ?? 0;
                    return (
                      <Button
                        key={d}
                        type="button"
                        size="sm"
                        aria-pressed={active}
                        variant={active ? "filled" : "glass"}
                        onClick={() => toggleDomain(d)}
                      >
                        {d}
                        <span className="tabular-nums opacity-60">· {count}</span>
                      </Button>
                    );
                  })}
                </div>

                {/* Skills */}
                <div className="mt-6 border-t border-white/10 pt-5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-zinc-400">
                      Skills{" "}
                      <span className="font-normal normal-case text-zinc-400">
                        (Optional — leave unselected for all skills in selected domains)
                      </span>
                    </p>
                    {selectedSkills.length > 0 && (
                      <Button type="button" size="sm" onClick={() => setSelectedSkills([])}>
                        Clear ({selectedSkills.length})
                      </Button>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {visibleSkills.map((sk) => {
                      const active = selectedSkills.includes(sk);
                      const count = counts?.skillCounts[sk] ?? 0;
                      return (
                        <Button
                          key={sk}
                          type="button"
                          size="sm"
                          aria-pressed={active}
                          variant={active ? "filled" : "glass"}
                          onClick={() => toggleSkill(sk)}
                        >
                          {sk}
                          <span className="tabular-nums opacity-60">· {count}</span>
                        </Button>
                      );
                    })}
                  </div>
                </div>
              </LiquidGlassCard>

              <LiquidGlassCard>
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-zinc-200" />
                  <h2 className="text-base font-bold text-white">
                    Difficulty &amp; question pool
                  </h2>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-3">
                  {(
                    [
                      { key: "EASY", label: "Easy" },
                      { key: "MEDIUM", label: "Medium" },
                      { key: "HARD", label: "Hard" },
                    ] as const
                  ).map((d) => {
                    const active = selectedDifficulties.includes(d.key);
                    const count = counts?.difficultyCounts[d.key] ?? 0;
                    return (
                      <Button
                        key={d.key}
                        type="button"
                        size="lg"
                        aria-pressed={active}
                        variant={active ? "filled" : "glass"}
                        className="w-full justify-center"
                        onClick={() => toggleDifficulty(d.key)}
                      >
                        {d.label}
                        <span className="tabular-nums opacity-60">· {count}</span>
                      </Button>
                    );
                  })}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
                  <span className="text-xs font-bold text-zinc-400">
                    Question pool
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { id: "unseen", label: "Unseen only (default)" },
                        { id: "all", label: "Include seen" },
                        { id: "mistakes", label: "My mistakes only" },
                      ] as const
                    ).map((chip) => (
                      <Button key={chip.id} type="button" onClick={() => setFilterMode(chip.id)} variant={filterMode === chip.id ? "filled" : "glass"} size="sm">{chip.label}</Button>
                    ))}
                  </div>
                </div>
              </LiquidGlassCard>
            </div>

            {/* Right 4 Columns: Floating Session Summary & Launch Card */}
            <div className="col-span-12 lg:col-span-4">
              <LiquidGlassCard tilt floatSlot={1} className="flex h-full flex-col justify-between space-y-6">
                <div className="space-y-6">
                  <div>
                    <p className="text-xs font-bold text-zinc-400">
                      Session builder
                    </p>
                    <p className="mt-2 text-4xl font-bold tracking-tight text-white">
                      {activeDifficultyMatching > 0 ? effectiveCount : 0}{" "}
                      <span className="text-base font-semibold text-zinc-400">
                        Questions
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-zinc-400">
                      {activeDifficultyMatching} matching questions available
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-zinc-400">
                      Question count
                    </label>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {[5, 10, 15, 20, 30].map((preset) => {
                        const active = questionCount === preset;
                        return (
                          <Button key={preset} type="button" onClick={() => setQuestionCount(preset)} variant={active ? "filled" : "glass"} size="lg">{preset}</Button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-zinc-950/70 p-4">
                    <label className="flex cursor-pointer items-center gap-3">
                      <Checkbox checked={isTimed} onCheckedChange={setIsTimed} />
                      <span className="flex items-center gap-1.5 text-sm font-bold text-white">
                        <Clock className="h-4 w-4 text-white" />
                        Timed ({timedMinutes} minutes)
                      </span>
                    </label>
                    <p className="mt-2 text-xs text-zinc-400">
                      Bluebook-style drill: select answers freely and review full explanations after you submit.
                    </p>
                  </div>
                </div>

                <Button type="button" loading={launching} disabled={loadingCounts || activeDifficultyMatching === 0} onClick={handleLaunchTopicPractice} variant="filled" size="lg" className="w-full" icon={<Play />}>
                  Start practice
                </Button>
              </LiquidGlassCard>
            </div>
          </div>
        )}

        {/* MODE 2: SECTION & MODULE TEST (Logical 2-Step Selector) */}
        {launcherMode === "module" && (
          <div className="grid grid-cols-12 gap-6">
            <div className="col-span-12 lg:col-span-8">
              <LiquidGlassCard className="h-full space-y-6">
                {/* Step A Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      Step 1: Choose test format
                    </h2>
                    <p className="text-xs text-zinc-400">
                      {section === "RW" ? "Reading & Writing Section" : "Math Section"}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-white">
                    <Layers className="h-3.5 w-3.5" />
                    Official Bluebook player
                  </span>
                </div>

                {/* Step A — Format Toggle Cards */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setSectionTestFormat("FULL_SECTION")}
                    className={cn(
                      "spring-card relative rounded-xl border p-5 text-left transition-colors",
                      sectionTestFormat === "FULL_SECTION"
                        ? "border-white bg-white text-black shadow-lg ring-2 ring-white/30"
                        : "lg-glass border-transparent text-zinc-200"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-base font-bold">
                        Full section (adaptive)
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-[10px] font-bold",
                          sectionTestFormat === "FULL_SECTION"
                            ? "bg-black/10 text-black"
                            : "bg-white/10 text-white"
                        )}
                      >
                        Real SAT mode
                      </span>
                    </div>

                    <p
                      className={cn(
                        "mt-2 text-xs font-semibold",
                        sectionTestFormat === "FULL_SECTION"
                          ? "text-zinc-700"
                          : "text-white"
                      )}
                    >
                      {section === "RW"
                        ? "2 Modules • 54 Questions • 64 Minutes • Real 200–800 Score"
                        : "2 Modules • 44 Questions • 70 Minutes • Real 200–800 Score"}
                    </p>

                    <p
                      className={cn(
                        "mt-2.5 text-xs leading-relaxed",
                        sectionTestFormat === "FULL_SECTION"
                          ? "text-zinc-600"
                          : "text-zinc-400"
                      )}
                    >
                      Take Module 1 first—Module 2 automatically adapts to easy or hard based on your performance, just like the real SAT.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSectionTestFormat("SINGLE_MODULE")}
                    className={cn(
                      "spring-card relative rounded-xl border p-5 text-left transition-colors",
                      sectionTestFormat === "SINGLE_MODULE"
                        ? "border-white bg-white text-black shadow-lg ring-2 ring-white/30"
                        : "lg-glass border-transparent text-zinc-200"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-base font-bold">
                        Single module (quick test)
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-[10px] font-bold",
                          sectionTestFormat === "SINGLE_MODULE"
                            ? "bg-black/10 text-black"
                            : "bg-white/10 text-white"
                        )}
                      >
                        Targeted
                      </span>
                    </div>

                    <p
                      className={cn(
                        "mt-2 text-xs font-semibold",
                        sectionTestFormat === "SINGLE_MODULE"
                          ? "text-zinc-700"
                          : "text-white"
                      )}
                    >
                      {section === "RW"
                        ? "1 Module • 27 Questions • 32 Minutes"
                        : "1 Module • 22 Questions • 35 Minutes"}
                    </p>

                    <p
                      className={cn(
                        "mt-2.5 text-xs leading-relaxed",
                        sectionTestFormat === "SINGLE_MODULE"
                          ? "text-zinc-600"
                          : "text-zinc-400"
                      )}
                    >
                      Practice a single timed module at your chosen challenge level. Detailed accuracy, raw score, and step-by-step explanations included.
                    </p>
                  </button>
                </div>

                {/* Step B — Difficulty Selector (Only shown for Single Module) */}
                {sectionTestFormat === "SINGLE_MODULE" ? (
                  <div className="space-y-4 border-t border-white/10 pt-4">
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        Step 2: Choose target difficulty
                      </h3>
                      <p className="text-xs text-zinc-400">
                        Select question difficulty profile for this quick module test:
                      </p>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      {(
                        [
                          {
                            tier: "EASY",
                            title: "Easy — foundations",
                            desc: "Mostly Easy & Medium questions to build speed and fundamental accuracy.",
                          },
                          {
                            tier: "BASE",
                            title: "Balanced — standard",
                            desc: "Realistic mix of Easy, Medium, and Hard questions matching test-day balance.",
                          },
                          {
                            tier: "HARD",
                            title: "Hard — 700+ challenge",
                            desc: "Mostly Medium & Hard questions designed for high-scorer mastery training.",
                          },
                        ] as const
                      ).map((opt) => {
                        const active = moduleTier === opt.tier;
                        return (
                          <button
                            key={opt.tier}
                            type="button"
                            onClick={() => setModuleTier(opt.tier)}
                            className={cn(
                              "spring-card rounded-xl border p-4 text-left transition-colors",
                              active
                                ? "border-white bg-white text-black shadow-md ring-2 ring-white/20"
                                : "lg-glass border-transparent text-zinc-200"
                            )}
                          >
                            <p className="text-sm font-bold">{opt.title}</p>
                            <p
                              className={cn(
                                "mt-2 text-xs leading-relaxed",
                                active ? "text-zinc-600" : "text-zinc-400"
                              )}
                            >
                              {opt.desc}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-xs text-white">
                    <p className="font-bold flex items-center gap-1.5 text-white">
                      <Sparkles className="h-4 w-4 text-white" />
                      Automatic multi-stage adaptive engine active
                    </p>
                    <p className="mt-1.5 leading-relaxed text-white">
                      You will take <strong>Module 1</strong> first. Scoring <strong>≥ 63%</strong> (RW) or <strong>≥ 65%</strong> (Math) routes you to the <strong>harder Module 2</strong>, where the full 800 is possible.
                    </p>
                  </div>
                )}
              </LiquidGlassCard>
            </div>

            <div className="col-span-12 lg:col-span-4">
              <LiquidGlassCard tilt floatSlot={1} className="flex h-full flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <p className="text-xs font-bold text-zinc-400">
                    Exam atmosphere
                  </p>
                  <div className="space-y-2.5">
                    {(
                      [
                        {
                          mode: "STRICT",
                          label: "Strict Bluebook mode",
                          desc: "Fullscreen & tab-switch tracking",
                        },
                        {
                          mode: "FLEXIBLE",
                          label: "Flexible mode",
                          desc: "Windowed practice",
                        },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.mode}
                        type="button"
                        onClick={() => setModuleExamMode(m.mode)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl border p-3.5 text-left transition-colors",
                          moduleExamMode === m.mode
                            ? "border-white bg-white/5 text-white"
                            : "lg-glass border-transparent text-zinc-300"
                        )}
                      >
                        <Shield className="h-4 w-4 shrink-0 text-white" />
                        <div>
                          <p className="text-xs font-bold">{m.label}</p>
                          <p className="text-[11px] text-zinc-400">{m.desc}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <Button type="button" loading={launching} onClick={handleLaunchModuleTest} variant="filled" size="lg" className="w-full" icon={<Play />}>
                  {sectionTestFormat === "FULL_SECTION" ? "Start full section" : "Start single module"}
                </Button>
              </LiquidGlassCard>
            </div>
          </div>
        )}

        {/* MODE 3: FULL MOCK EXAM (12-Col Bento Grid) */}
        {launcherMode === "mock" && (
          <div className="space-y-6">
            {/* Pre-Test Configuration Bar */}
            <LiquidGlassCard className="p-6">
              <div className="grid grid-cols-12 gap-6">
                <div className="col-span-12 lg:col-span-8">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-white" />
                    <p className="text-xs font-bold text-zinc-400">
                      Mode
                    </p>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {(
                      [
                        {
                          mode: "ADAPTIVE",
                          title: "Realistic, adaptive",
                          desc: "Adaptive Module 2, like the real test. Eligible for your score estimate.",
                          badge: "Recommended",
                        },
                        {
                          mode: "FIXED",
                          title: "Realistic, fixed Module 2",
                          desc: "Choose an Easy or Hard Module 2 regardless of Module 1 performance.",
                        },
                        {
                          mode: "CUSTOM",
                          title: "Custom difficulty",
                          desc: "A fresh mock built from the question bank at the level you pick.",
                        },
                      ] as const
                    ).map((opt) => {
                      const active = mockMode === opt.mode;
                      return (
                        <button
                          key={opt.mode}
                          type="button"
                          onClick={() => setMockMode(opt.mode)}
                          className={cn(
                            "spring-card relative rounded-xl border p-4 text-left transition-colors",
                            active
                              ? "border-white bg-white text-black shadow-md"
                              : "lg-glass border-transparent text-zinc-200"
                          )}
                        >
                          {"badge" in opt && opt.badge && (
                            <span
                              className={cn(
                                "absolute right-3 top-3 rounded-full px-2 py-0.5 text-[10px] font-bold",
                                active
                                  ? "bg-black/10 text-black"
                                  : "bg-white/5 text-white"
                              )}
                            >
                              {opt.badge}
                            </span>
                          )}
                          <p className="text-xs font-bold pr-16">{opt.title}</p>
                          <p
                            className={cn(
                              "mt-2 text-[11px] leading-relaxed",
                              active ? "text-zinc-600" : "text-zinc-400"
                            )}
                          >
                            {opt.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {mockMode === "FIXED" && (
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-zinc-400">Module 2:</span>
                      {(
                        [
                          { id: "FIXED_EASY", label: "Easy" },
                          { id: "FIXED_HARD", label: "Hard" },
                        ] as const
                      ).map((t) => (
                        <Button key={t.id} type="button" onClick={() => setFixedTier(t.id)} variant={fixedTier === t.id ? "filled" : "glass"} size="sm">{t.label}</Button>
                      ))}
                    </div>
                  )}

                  {mockMode === "CUSTOM" && (
                    <div className="mt-4 space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-zinc-400">Level:</span>
                        {CUSTOM_LEVELS.map((lvl) => (
                          <Button key={lvl} type="button" onClick={() => setCustomLevel(lvl)} variant={customLevel === lvl ? "filled" : "glass"} size="sm">{CUSTOM_LEVEL_LABELS[lvl]}</Button>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-zinc-400">Sections:</span>
                        {([["BOTH", "Both"], ["RW", "Reading & Writing"], ["MATH", "Math"]] as const).map(([id, label]) => (
                          <Button key={id} type="button" aria-pressed={customSection === id} onClick={() => setCustomSection(id)} variant={customSection === id ? "filled" : "glass"} size="sm">{label}</Button>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-zinc-400">Length:</span>
                        {([["FULL", "Full"], ["HALF", "Half"]] as const).map(([id, label]) => (
                          <Button key={id} type="button" aria-pressed={customLength === id} onClick={() => setCustomLength(id)} variant={customLength === id ? "filled" : "glass"} size="sm">{label}</Button>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-zinc-400">Timing:</span>
                        {([["STANDARD", "Standard"], ["EXTENDED", "1.5x time"], ["UNTIMED", "No timer"]] as const).map(([id, label]) => (
                          <Button key={id} type="button" aria-pressed={customTiming === id} onClick={() => setCustomTiming(id)} variant={customTiming === id ? "filled" : "glass"} size="sm">{label}</Button>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-zinc-400">Skill areas:</span>
                        <Button type="button" aria-pressed={!customDomains.some((d) => customDomainChoices.includes(d))} onClick={() => setCustomDomains([])} variant={customDomains.some((d) => customDomainChoices.includes(d)) ? "glass" : "filled"} size="sm">All</Button>
                        {customDomainChoices.map((d) => (
                          <Button key={d} type="button" aria-pressed={customDomains.includes(d)} onClick={() => setCustomDomains((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]))} variant={customDomains.includes(d) ? "filled" : "glass"} size="sm">{d}</Button>
                        ))}
                      </div>
                      <Button type="button" loading={launching} onClick={handleLaunchCustomMock} variant="filled" size="sm" icon={<Play />}>
                        Start custom mock
                      </Button>
                      <p className="text-[11px] text-zinc-400">{eligibilityText}</p>
                    </div>
                  )}

                  {mockMode !== "CUSTOM" && exams.length > 0 && (
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <label
                        htmlFor="mock-test-select"
                        className="text-xs font-bold text-zinc-400"
                      >
                        Test
                      </label>
                      <Combobox
                        id="mock-test-select"
                        size="sm"
                        className="min-w-64"
                        items={exams.map((ex) => ({
                          value: ex.id,
                          label: ex.completedByMe ? `${ex.title} (taken)` : ex.title,
                        }))}
                        value={selectedExamId || null}
                        onValueChange={(v) => setSelectedExamId(v ?? "")}
                        empty="No tests match"
                      />
                      <Button type="button" disabled={launching || !selectedExamId} onClick={() => handleLaunchFullMock()} variant="filled" size="sm" icon={<Play />}>Start selected mock</Button>
                      <p className="w-full text-[11px] text-zinc-400">{eligibilityText}</p>
                    </div>
                  )}
                </div>

                <div className="col-span-12 lg:col-span-4">
                  <div className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-white" />
                    <p className="text-xs font-bold text-zinc-400">
                      Exam atmosphere
                    </p>
                  </div>
                  <div className="mt-3 space-y-2.5">
                    {(
                      [
                        {
                          mode: "STRICT",
                          label: "Strict Bluebook mode",
                          desc: "Fullscreen & tab-switch tracking",
                        },
                        {
                          mode: "FLEXIBLE",
                          label: "Flexible mode",
                          desc: "Windowed mock practice",
                        },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.mode}
                        type="button"
                        onClick={() => setMockExamMode(m.mode)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors",
                          mockExamMode === m.mode
                            ? "border-white bg-white/5 text-white"
                            : "lg-glass border-transparent text-zinc-300"
                        )}
                      >
                        <Shield className="h-4 w-4 shrink-0 text-white" />
                        <div>
                          <p className="text-xs font-bold">{m.label}</p>
                          <p className="text-[11px] text-zinc-400">{m.desc}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </LiquidGlassCard>

            {mockMode !== "CUSTOM" && (
            <>
            {/* Catalog Filter Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div className="flex flex-wrap items-center gap-2">
                {categoryTabs.map((tab) => {
                  const active = examCategoryFilter === tab.id;
                  return (
                    <Button key={tab.id} type="button" onClick={() => setExamCategoryFilter(tab.id)} variant={active ? "filled" : "glass"} size="sm">{tab.label}</Button>
                  );
                })}
              </div>
              <span className="text-xs font-medium text-zinc-400">
                {visibleExams.length} {visibleExams.length === 1 ? "test" : "tests"} available
              </span>
            </div>

            <div className="grid grid-cols-12 gap-6">
            {visibleExams.map((ex, idx) => {
              const latest = ex.attempts[0];
              const isInProgress =
                latest && (latest.status === "IN_PROGRESS" || latest.status === "BREAK");
              const isCompleted = latest && latest.status === "COMPLETED";

              return (
                <div key={ex.id} className="col-span-12 md:col-span-6">
                  <LiquidGlassCard
                    tilt
                    floatSlot={((idx % 3) + 1) as 1 | 2 | 3}
                    className="flex h-full flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            {ex.sourceLabel && (
                              <span className="rounded-full bg-zinc-900/5 px-2.5 py-0.5 text-[10px] font-bold text-zinc-300">
                                {ex.sourceLabel}
                              </span>
                            )}
                            {ex.completedByMe && (
                              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                                Taken
                              </span>
                            )}
                            {ex.category === "NOVEMBER_2026" && (
                              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-white">
                                Real 2026 form
                              </span>
                            )}
                          </div>
                          <h3 className="mt-1 text-lg font-bold text-white">
                            {ex.title}
                          </h3>
                        </div>
                        {ex.isDiagnostic && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/10 px-3 py-1 text-[11px] font-bold text-emerald-300 shrink-0">
                            <Sparkles className="h-3 w-3" /> Free diagnostic
                          </span>
                        )}
                      </div>
                      <p className="mt-2 text-sm text-zinc-400">
                        {ex.description}
                      </p>
                    </div>

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                      {isCompleted ? (
                        <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
                          Completed • {latest.totalScore}
                        </span>
                      ) : isInProgress ? (
                        <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-300">
                          In Progress ({latest.currentStage})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400">
                          <Check className="h-3.5 w-3.5 text-white" /> 98 questions • 2h 14m
                        </span>
                      )}

                      <Button type="button" disabled={launching} onClick={() => {
                          setSelectedExamId(ex.id);
                          handleLaunchFullMock(ex.id);
                        }} variant="filled" size="sm" icon={<Play />}>{isInProgress
                          ? "Resume"
                          : isCompleted
                          ? "Retake mock"
                          : "Start mock"}</Button>
                    </div>
                  </LiquidGlassCard>
                </div>
              );
            })}

            {visibleExams.length === 0 && (
              <div className="col-span-12">
                <LiquidGlassCard className="p-8 text-center">
                  <p className="text-sm font-semibold text-zinc-300">
                    No mock exams found for this category.
                  </p>
                  <p className="mt-1 text-xs text-zinc-400">
                    Check other categories or try again later.
                  </p>
                </LiquidGlassCard>
              </div>
            )}
            </div>
            </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default function PracticePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-black">
          <Loader2 className="h-6 w-6 animate-spin text-white" />
        </div>
      }
    >
      <PracticeBuilderInner />
    </Suspense>
  );
}
