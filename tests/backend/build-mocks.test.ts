import { describe, it, expect } from "vitest";
import { parseArgs, nextFormCodes, targetMockTotal, exceedsReserve } from "../../scripts/build-realistic-mocks";

describe("parseArgs", () => {
  it("defaults to dry run with default seed", () => {
    expect(parseArgs([])).toEqual({ apply: false, dryRun: true, rebuild: false, count: null, seed: 20261201 });
  });
  it("parses --apply, --rebuild, --count and --seed", () => {
    const a = parseArgs(["--apply", "--rebuild", "--count", "5", "--seed", "42"]);
    expect(a).toEqual({ apply: true, dryRun: false, rebuild: true, count: 5, seed: 42 });
  });
  it("accepts explicit --dry-run", () => {
    expect(parseArgs(["--dry-run"]).dryRun).toBe(true);
  });
  it("rejects --apply with --dry-run", () => {
    expect(() => parseArgs(["--apply", "--dry-run"])).toThrow();
  });
  it("rejects bad values and unknown flags", () => {
    expect(() => parseArgs(["--count"])).toThrow();
    expect(() => parseArgs(["--count", "abc"])).toThrow();
    expect(() => parseArgs(["--count", "-1"])).toThrow();
    expect(() => parseArgs(["--bogus"])).toThrow();
  });
});

describe("nextFormCodes", () => {
  it("starts at 01 when none exist", () => {
    expect(nextFormCodes([], 2)).toEqual(["SP-MOCK-01", "SP-MOCK-02"]);
  });
  it("continues after the highest existing code", () => {
    expect(nextFormCodes(["SP-MOCK-01", "SP-MOCK-02"], 2)).toEqual(["SP-MOCK-03", "SP-MOCK-04"]);
    expect(nextFormCodes(["SP-MOCK-07", "SP-MOCK-02"], 1)).toEqual(["SP-MOCK-08"]);
  });
  it("ignores unrelated codes and returns [] for 0", () => {
    expect(nextFormCodes(["NOV-2026-A"], 1)).toEqual(["SP-MOCK-01"]);
    expect(nextFormCodes(["SP-MOCK-01"], 0)).toEqual([]);
  });
});

describe("targetMockTotal", () => {
  it("is existing plus pool capacity", () => {
    expect(targetMockTotal(2, 3, null)).toBe(5);
  });
  it("caps at 20", () => {
    expect(targetMockTotal(15, 9, null)).toBe(20);
    expect(targetMockTotal(0, 0, 50)).toBe(20);
  });
  it("uses --count when given", () => {
    expect(targetMockTotal(2, 9, 4)).toBe(4);
  });
});

describe("exceedsReserve", () => {
  it("is false without --count", () => {
    expect(exceedsReserve(2, 3, null)).toBe(false);
  });
  it("is false when count fits existing + allowance", () => {
    expect(exceedsReserve(2, 3, 5)).toBe(false);
    expect(exceedsReserve(2, 9, 4)).toBe(false);
  });
  it("is true when count exceeds existing + allowance", () => {
    expect(exceedsReserve(2, 3, 6)).toBe(true);
  });
  it("respects the cap", () => {
    expect(exceedsReserve(0, 20, 50)).toBe(false);
  });
});
