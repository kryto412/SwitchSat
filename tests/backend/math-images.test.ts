import { describe, expect, it } from "vitest";
import { IMAGE_LINE, imageLine, normalizeSprKey } from "../../src/lib/math-images";
import { gradeSprAnswer } from "../../src/lib/scoring";

describe("normalizeSprKey", () => {
  it("separates the accepted answers the PDF lists with commas or 'and'", () => {
    expect(normalizeSprKey("25/4, 6.25")).toBe("25/4|6.25");
    expect(normalizeSprKey("7, 8, and 13")).toBe("7|8|13");
    expect(normalizeSprKey("3/2 and 1.5")).toBe("3/2|1.5");
    expect(normalizeSprKey("-6, 4")).toBe("-6|4");
    expect(normalizeSprKey("5/12|0.416")).toBe("5/12|0.416");
  });

  it("keeps a thousands separator inside one number", () => {
    expect(normalizeSprKey("3,540")).toBe("3540");
  });

  it("rejects anything that is not a number", () => {
    expect(normalizeSprKey("")).toBeNull();
    expect(normalizeSprKey("x + 1")).toBeNull();
  });

  it("lets a student's decimal answer pass", () => {
    expect(gradeSprAnswer("6.25", normalizeSprKey("25/4, 6.25")!)).toBe(true);
  });
});

describe("IMAGE_LINE", () => {
  it("accepts only our own PNG uploads", () => {
    expect(IMAGE_LINE.test(imageLine("Question", "/uploads/math-q/000259aa.png"))).toBe(true);
    expect(IMAGE_LINE.test("![x](https://example.com/a.png)")).toBe(false);
    expect(IMAGE_LINE.test("![x](/uploads/../secret.png)")).toBe(false);
  });
});
