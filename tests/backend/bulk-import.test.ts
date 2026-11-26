import { describe, expect, it, vi } from "vitest";
import { computeQuestionContentHash } from "../../src/lib/content-hash";

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(async () => null),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    question: {
      findMany: vi.fn(async () => []),
    },
  },
}));

import { validateImportPayload } from "../../src/lib/services/import.service";

describe("Question Content Hash", () => {
  it("normalizes whitespace and casing for deterministic deduplication", () => {
    const h1 = computeQuestionContentHash({
      section: "math",
      passageText: "  Hello   World ",
      promptText: "If $x = 2$, what is $x + 1$?",
      correctAnswer: "3",
    });
    const h2 = computeQuestionContentHash({
      section: "MATH",
      passageText: "hello world",
      promptText: "if $x = 2$, what is $x + 1$?",
      correctAnswer: "3",
    });
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(64);
  });
});

describe("Bulk Import Validation", () => {
  it("validates valid JSON, catches invalid taxonomy/SPR, and deduplicates within file", async () => {
    const payload = JSON.stringify([
      {
        section: "MATH",
        domain: "Algebra",
        skill: "Linear equations in one variable",
        difficulty: "MEDIUM",
        questionType: "MCQ",
        promptText: "Solve $2x = 10$.",
        options: [
          { label: "A", text: "3" },
          { label: "B", text: "5" },
          { label: "C", text: "7" },
          { label: "D", text: "10" },
        ],
        correctAnswer: "B",
        explanation: "Divide both sides by 2.",
      },
      {
        // Duplicate of row 1
        section: "MATH",
        domain: "Algebra",
        skill: "Linear equations in one variable",
        difficulty: "MEDIUM",
        questionType: "MCQ",
        promptText: "Solve $2x = 10$.",
        options: [
          { label: "A", text: "3" },
          { label: "B", text: "5" },
          { label: "C", text: "7" },
          { label: "D", text: "10" },
        ],
        correctAnswer: "B",
        explanation: "Divide both sides by 2.",
      },
      {
        // Invalid domain
        section: "MATH",
        domain: "Nonexistent Domain",
        skill: "Linear equations in one variable",
        difficulty: "EASY",
        questionType: "SPR",
        promptText: "What is 1+1?",
        correctAnswer: "2",
        explanation: "Simple addition.",
      },
    ]);

    const res = await validateImportPayload({
      content: payload,
      format: "JSON",
    });

    expect(res.totalRows).toBe(3);
    expect(res.validCount).toBe(1);
    expect(res.duplicateInFileCount).toBe(1);
    expect(res.errorCount).toBe(1);
    expect(res.errors[0].row).toBe(3);
  });

  it("parses CSV format with optionA..optionD columns", async () => {
    const csv = [
      "section,domain,skill,difficulty,questionType,promptText,optionA,optionB,optionC,optionD,correctAnswer,explanation",
      '"RW","Craft and Structure","Words in Context","EASY","MCQ","Select the best word.","happy","sad","bright","dark","A","Context favors happy."',
    ].join("\n");

    const res = await validateImportPayload({
      content: csv,
      format: "CSV",
    });

    expect(res.totalRows).toBe(1);
    expect(res.validCount).toBe(1);
    expect(res.errorCount).toBe(0);
  });
});
