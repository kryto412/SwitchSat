import { describe, expect, it } from "vitest";
import { assignDifficulty, mathSkill, rwSkill, splitPassagePrompt, sprKey, toRow, type ParsedDecember } from "../../src/lib/december";

describe("splitPassagePrompt", () => {
  it("takes a leading question sentence out of the passage", () => {
    const r = splitPassagePrompt("Which choice most logically completes the text? Cats sleep a lot. They are crepuscular.");
    expect(r.prompt).toBe("Which choice most logically completes the text?");
    expect(r.passage).toBe("Cats sleep a lot. They are crepuscular.");
  });
  it("uses the standard prompt for a blank with no question", () => {
    const r = splitPassagePrompt("The decision was so ___ that nobody objected.");
    expect(r.passage).toContain("___");
    expect(r.prompt).toMatch(/^Which choice completes the text/);
  });
  it("lists notes and keeps the student's goal as its own line", () => {
    const r = splitPassagePrompt(
      "Notes: • Parks help. • Cities vary. The student wants to generalize. Which choice most effectively uses relevant information from the notes to accomplish this goal?",
    );
    expect(r.passage).toBe("Notes:\n- Parks help.\n- Cities vary.\nThe student wants to generalize.");
    expect(r.prompt).toMatch(/^Which choice most effectively/);
  });
});

describe("classification", () => {
  it("finds transitions and conventions", () => {
    expect(rwSkill("It rained. ___ the game went on.", { A: "However,", B: "Therefore,", C: "Moreover,", D: "Similarly," })).toBe("Transitions");
    expect(rwSkill("Which choice completes the text so that it conforms to the conventions of Standard English?", { A: "a; b", B: "a, b", C: "a: b", D: "a b" })).toBe("Boundaries");
  });
  it("maps math labels", () => {
    expect(mathSkill("Geometry", "A circle has radius 3")).toBe("Circles");
    expect(mathSkill("Problem Solving", "What is 20 percent of 50?")).toBe("Percentages");
  });
});

describe("typed answers", () => {
  it("reads a bracketed list as alternatives", () => {
    expect(sprKey("[20, 30]")).toBe("20|30");
    expect(sprKey("-19/10")).toBe("-19/10");
  });
});

describe("toRow and difficulty", () => {
  const base: ParsedDecember = { key: "MATH-001", section: "MATH", number: 1, label: "Algebra", qtype: "MCQ", correct: "B", mode: "text", reasons: [], stem: "If 3(x −2) = 2x + 5, what is x?", choices: { A: "5", B: "11", C: "13", D: "14" } };
  it("builds a row and hides nothing it should not", () => {
    const row = toRow(base);
    expect("error" in row).toBe(false);
    if (!("error" in row)) {
      expect(row.correctAnswer).toBe("B");
      expect(row.explanation).toBe("Correct answer: B.");
      expect(JSON.parse(row.optionsJson!)[1]).toEqual({ label: "B", text: "11" });
    }
  });
  it("refuses a question without a correct answer", () => {
    expect(toRow({ ...base, correct: null })).toEqual({ key: "MATH-001", error: "no correct answer" });
  });
  it("splits each section into thirds", () => {
    const rows = Array.from({ length: 9 }, (_, i) => ({ key: `K${i}`, section: "RW" as const, weight: i })) as never;
    const d = assignDifficulty(rows);
    expect([...d.values()].filter((v) => v === "EASY").length).toBe(3);
    expect(d.get("K8")).toBe("HARD");
  });
});
