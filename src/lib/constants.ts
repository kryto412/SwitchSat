export type Section = "RW" | "MATH";
export type Difficulty = "EASY" | "MEDIUM" | "HARD";
export type DifficultyTier = "BASE" | "EASY" | "HARD";
export type QuestionType = "MCQ" | "SPR";
export type UserRole = "STUDENT" | "ADMIN";
export type AttemptStatus = "IN_PROGRESS" | "BREAK" | "COMPLETED";
export type AttemptStage =
  | "RW_M1"
  | "RW_M2"
  | "BREAK"
  | "MATH_M1"
  | "MATH_M2"
  | "DONE";

export const RW_DOMAINS = [
  "Information and Ideas",
  "Craft and Structure",
  "Expression of Ideas",
  "Standard English Conventions",
] as const;

export const MATH_DOMAINS = [
  "Algebra",
  "Advanced Math",
  "Problem-Solving and Data Analysis",
  "Geometry and Trigonometry",
] as const;

export const ALL_DOMAINS = [...RW_DOMAINS, ...MATH_DOMAINS] as const;

export const RW_TIME_LIMIT_SECONDS = 1920; // 32 minutes
export const MATH_TIME_LIMIT_SECONDS = 2100; // 35 minutes
export const BREAK_TIME_LIMIT_SECONDS = 600; // 10 minutes

export const ADAPTIVE_ROUTING_THRESHOLD = 0.65;

export interface MCQOption {
  label: "A" | "B" | "C" | "D";
  text: string;
}

export type HighlightColor = "yellow" | "green" | "blue" | "pink" | "purple";

export interface PassageHighlight {
  id: string;
  startOffset: number;
  endOffset: number;
  text: string;
  color: HighlightColor;
  underline: boolean;
  note?: string;
}

export function getStageLabel(stage: AttemptStage): string {
  switch (stage) {
    case "RW_M1":
      return "Section 1, Module 1: Reading and Writing";
    case "RW_M2":
      return "Section 1, Module 2: Reading and Writing";
    case "BREAK":
      return "Scheduled 10-Minute Break";
    case "MATH_M1":
      return "Section 2, Module 1: Math";
    case "MATH_M2":
      return "Section 2, Module 2: Math";
    case "DONE":
      return "Exam Completed";
  }
}
