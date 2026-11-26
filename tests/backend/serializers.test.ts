import { describe, expect, it } from "vitest";
import {
  ACTIVE_QUESTION_SELECT,
  serializeActiveQuestion,
} from "@/lib/serializers";

describe("Question serializers security", () => {
  it("ACTIVE_QUESTION_SELECT never selects correctAnswer or explanation", () => {
    const keys = Object.keys(ACTIVE_QUESTION_SELECT);
    expect(keys).not.toContain("correctAnswer");
    expect(keys).not.toContain("explanation");
  });

  it("serializeActiveQuestion strips correctAnswer and explanation if present", () => {
    const raw = {
      id: "q123",
      orderInModule: 1,
      section: "MATH",
      domain: "Algebra",
      skill: "Linear equations in one variable",
      difficulty: "MEDIUM",
      questionType: "MCQ",
      passageText: null,
      imageUrl: null,
      promptText: "Solve $2x = 10$.",
      optionsJson: "[]",
      correctAnswer: "C",
      explanation: "Divide by 2.",
    };

    const serialized = serializeActiveQuestion(raw);
    expect("correctAnswer" in serialized).toBe(false);
    expect("explanation" in serialized).toBe(false);
    expect(serialized.id).toBe("q123");
    expect(serialized.promptText).toBe("Solve $2x = 10$.");
  });
});
