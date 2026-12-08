import {
  calculateSectionScaledScore,
  calculateTotalScore,
  determineModule2Tier,
  gradeQuestionAnswer,
  type AnswerForScoring,
  type GradableQuestion,
} from "./scoring";

export type Section = "RW" | "MATH";
export type Tier = "EASY" | "HARD";

export interface RescoreSection {
  section: Section;
  tier: Tier | null;
  questions: GradableQuestion[];
}

export interface RescoreInput {
  attemptType: string;
  singleModuleSection: string | null;
  sections: RescoreSection[];
  answers: AnswerForScoring[];
}

export type RescoreResult =
  | { ok: true; rwScore: number | null; mathScore: number | null; totalScore: number | null }
  | { ok: false; reason: string };

const BOTH_SECTION_TYPES = ["FULL_MOCK", "CUSTOM_MOCK"];
const ONE_SECTION_TYPES = ["FULL_SECTION", "SINGLE_MODULE"];

/** Recomputes stored scores with the current curves, mirroring exam.service completion. */
export function recomputeAttemptScores(input: RescoreInput): RescoreResult {
  let needed: Section[];
  const oneSectionCustom =
    input.attemptType === "CUSTOM_MOCK" &&
    (input.singleModuleSection === "RW" || input.singleModuleSection === "MATH");
  if (oneSectionCustom) needed = [input.singleModuleSection as Section];
  else if (BOTH_SECTION_TYPES.includes(input.attemptType)) needed = ["RW", "MATH"];
  else if (ONE_SECTION_TYPES.includes(input.attemptType)) {
    if (input.singleModuleSection !== "RW" && input.singleModuleSection !== "MATH") {
      return { ok: false, reason: "missing single-module section" };
    }
    needed = [input.singleModuleSection];
  } else {
    return { ok: false, reason: `unsupported attempt type ${input.attemptType}` };
  }

  const scores: Record<Section, number | null> = { RW: null, MATH: null };
  for (const section of needed) {
    const s = input.sections.find((x) => x.section === section);
    if (!s) return { ok: false, reason: `no ${section} section data` };
    if (s.tier === null) return { ok: false, reason: `missing ${section} Module 2 tier` };
    if (s.questions.length === 0) return { ok: false, reason: `no ${section} questions` };
    scores[section] = calculateSectionScaledScore(s.questions, input.answers, s.tier, section);
  }

  const total =
    scores.RW !== null && scores.MATH !== null
      ? calculateTotalScore(scores.RW, scores.MATH)
      : null;
  return { ok: true, rwScore: scores.RW, mathScore: scores.MATH, totalScore: total };
}

export interface GatherModule {
  section: string;
  moduleNumber: number;
  difficultyTier: string;
  questions: GradableQuestion[];
}

export interface AttemptIdFields {
  attemptType: string;
  singleModuleSection: string | null;
  singleModuleTier: string | null;
  customQuestionIdsJson: string | null;
  rwModule1QuestionIdsJson: string | null;
  mathModule1QuestionIdsJson: string | null;
  rwModule2QuestionIdsJson: string | null;
  mathModule2QuestionIdsJson: string | null;
  rwModule2Tier: string | null;
  mathModule2Tier: string | null;
}

export interface GatherInput extends AttemptIdFields {
  /** Exam modules (with questions); empty when the attempt has no exam. */
  modules: GatherModule[];
  /** Lookup for questions referenced by id lists. */
  questionsById: Map<string, GradableQuestion>;
  answers: AnswerForScoring[];
}

export function parseIds(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Every question id an attempt references through JSON id lists (for batch loading). */
export function referencedQuestionIds(a: AttemptIdFields): string[] {
  return [
    ...parseIds(a.customQuestionIdsJson),
    ...parseIds(a.rwModule1QuestionIdsJson),
    ...parseIds(a.mathModule1QuestionIdsJson),
    ...parseIds(a.rwModule2QuestionIdsJson),
    ...parseIds(a.mathModule2QuestionIdsJson),
  ];
}

/** Builds the `sections` input exactly as exam.service gathers questions at completion. */
export function gatherSections(
  g: GatherInput
): { ok: true; sections: RescoreSection[] } | { ok: false; reason: string } {
  const fromIds = (ids: string[]) =>
    ids.map((id) => g.questionsById.get(id)).filter((q): q is GradableQuestion => !!q);
  const examModule = (section: Section, n: number, tier: string) =>
    g.modules.find(
      (m) => m.section === section && m.moduleNumber === n && m.difficultyTier === tier
    )?.questions ?? [];
  const storedTier = (section: Section): Tier | null => {
    const t = section === "RW" ? g.rwModule2Tier : g.mathModule2Tier;
    return t === "HARD" || t === "EASY" ? t : null;
  };
  // exam.service treats any non-HARD stored tier as EASY when picking Module 2
  const m2 = (section: Section): GradableQuestion[] => {
    const json = section === "RW" ? g.rwModule2QuestionIdsJson : g.mathModule2QuestionIdsJson;
    const tier = storedTier(section) ?? "EASY";
    return json ? fromIds(parseIds(json)) : examModule(section, 2, tier);
  };

  if (g.attemptType === "SINGLE_MODULE") {
    if (!g.customQuestionIdsJson) return { ok: false, reason: "no custom question ids" };
    const section: Section = g.singleModuleSection === "MATH" ? "MATH" : "RW";
    const questions = fromIds(parseIds(g.customQuestionIdsJson));
    let tier: Tier;
    if (g.singleModuleTier === "HARD" || g.singleModuleTier === "EASY") {
      tier = g.singleModuleTier;
    } else {
      const answerMap = new Map(g.answers.map((a) => [a.questionId, a.selectedAnswer]));
      const correct = questions.filter((q) =>
        gradeQuestionAnswer(q.questionType, answerMap.get(q.id), q.correctAnswer)
      ).length;
      tier = determineModule2Tier(correct, questions.length);
    }
    return { ok: true, sections: [{ section, tier, questions }] };
  }

  if (g.attemptType === "FULL_SECTION") {
    if (!g.customQuestionIdsJson) return { ok: false, reason: "no custom question ids" };
    const section: Section = g.singleModuleSection === "MATH" ? "MATH" : "RW";
    return {
      ok: true,
      sections: [
        {
          section,
          tier: storedTier(section),
          questions: [...fromIds(parseIds(g.customQuestionIdsJson)), ...m2(section)],
        },
      ],
    };
  }

  if (g.attemptType === "FULL_MOCK" || g.attemptType === "CUSTOM_MOCK") {
    const custom = g.attemptType === "CUSTOM_MOCK";
    const m1 = (section: Section) =>
      custom
        ? fromIds(
            parseIds(section === "RW" ? g.rwModule1QuestionIdsJson : g.mathModule1QuestionIdsJson)
          )
        : examModule(section, 1, "BASE");
    return {
      ok: true,
      sections: (["RW", "MATH"] as Section[]).map((section) => ({
        section,
        tier: storedTier(section),
        questions: [...m1(section), ...m2(section)],
      })),
    };
  }

  return { ok: false, reason: `unsupported attempt type ${g.attemptType}` };
}
