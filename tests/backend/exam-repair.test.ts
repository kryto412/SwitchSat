import { describe, expect, it } from "vitest";
import { parseExamItems, type PdfItem } from "../../src/lib/exam-pdf-parse";
import { escapeDollars, rebuild, splitAtLastMarkers, stripChrome } from "../../src/lib/exam-repair";

const item = (str: string, x: number, y: number, size = 10.5): PdfItem => ({ str, x, y, size, page: 1 });
const label = (str: string, x: number, y: number) => item(str, x, y, 8.5);

describe("parseExamItems", () => {
  it("keeps a passage that starts with the word A out of choice A", () => {
    const [q] = parseExamItems([
      item("11", 41, 745, 9),
      item("CHOOSE THE BEST ANSWER", 61, 746, 7.5),
      item("A student is writing about cultured meat.", 50, 712),
      item("Which quotation would most effectively support the claim?", 36, 670),
      label("A", 40, 640), item("“Less water.”", 57, 640),
      label("B", 319, 640), item("“Oxygen.”", 335, 640),
      label("C", 40, 600), item("“Packaging.”", 57, 600),
      label("D", 318, 600), item("“Demand.”", 335, 600),
      item("27 questions · 32 minutes", 50, 40),
    ]);
    expect(q.passage).toBe("A student is writing about cultured meat.");
    expect(q.prompt).toBe("Which quotation would most effectively support the claim?");
    expect(q.options?.map((o) => o.text)).toEqual(["“Less water.”", "“Oxygen.”", "“Packaging.”", "“Demand.”"]);
  });
});

describe("repairing a mis-split question", () => {
  it("splits at the last markers, not the first A", () => {
    // Stored form of the bug: prompt empty, the whole question inside choice A.
    const full = rebuild("", [
      "student wrote about A Day at the Races. Which choice is best? A first",
      "second",
      "third",
      "fourth Reading and Writing — Module 2 27 questions · 32 minutes",
    ]);
    expect(splitAtLastMarkers(full)).toEqual({
      stem: "A student wrote about A Day at the Races. Which choice is best?",
      options: ["first", "second", "third", "fourth"],
    });
  });

  it("returns null when a marker is missing", () => {
    expect(splitAtLastMarkers("No choices here")).toBeNull();
  });

  it("strips page furniture and escapes money", () => {
    expect(stripChrome("convoluted 22 questions · 35 minutes · Calculator allowed")).toBe("convoluted");
    expect(escapeDollars("$1,200 then \\$40")).toBe("\\$1,200 then \\$40");
  });
});
