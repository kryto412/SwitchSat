export const ACTIVE_QUESTION_SELECT = {
  id: true,
  orderInModule: true,
  section: true,
  domain: true,
  skill: true,
  difficulty: true,
  questionType: true,
  passageText: true,
  imageUrl: true,
  promptText: true,
  optionsJson: true,
} as const;

export interface ActiveQuestionPayload {
  id: string;
  orderInModule: number | null;
  section: string;
  domain: string;
  skill: string;
  difficulty: string;
  questionType: string;
  passageText: string | null;
  imageUrl: string | null;
  promptText: string;
  optionsJson: string | null;
}

/**
 * Strips any sensitive grading/solution fields (correctAnswer, explanation)
 * before returning question payloads to active exam or practice sessions.
 */
export function serializeActiveQuestion(
  q: ActiveQuestionPayload & Record<string, unknown>
): ActiveQuestionPayload {
  return {
    id: q.id,
    orderInModule: q.orderInModule ?? null,
    section: q.section,
    domain: q.domain,
    skill: q.skill,
    difficulty: q.difficulty,
    questionType: q.questionType,
    passageText: q.passageText ?? null,
    imageUrl: q.imageUrl ?? null,
    promptText: q.promptText,
    optionsJson: q.optionsJson ?? null,
  };
}
