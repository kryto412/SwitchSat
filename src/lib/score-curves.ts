/**
 * SwitchPrep's own estimated raw-to-scaled conversion curves. These are NOT
 * official College Board tables; they are anchor-based estimates.
 */
export const SCORE_CURVE_VERSION = "2026-12-v1";

export type CurveSection = "RW" | "MATH";
export type CurveRoute = "EASY" | "HARD";

export const SECTION_FULL_LENGTH: Record<CurveSection, number> = { RW: 54, MATH: 44 };

type Anchor = [raw: number, scaled: number];

const ANCHORS: Record<CurveSection, Record<CurveRoute, Anchor[]>> = {
  RW: {
    HARD: [[0, 450], [20, 470], [25, 510], [30, 560], [35, 610], [40, 660], [45, 710], [50, 760], [52, 780], [53, 790], [54, 800]],
    EASY: [[0, 200], [5, 220], [10, 260], [15, 300], [20, 340], [25, 380], [30, 420], [35, 460], [40, 500], [45, 540], [50, 580], [54, 610]],
  },
  MATH: {
    HARD: [[0, 470], [20, 510], [24, 550], [28, 600], [32, 650], [36, 700], [40, 750], [42, 770], [43, 790], [44, 800]],
    EASY: [[0, 200], [5, 230], [10, 270], [15, 320], [20, 370], [25, 420], [30, 470], [35, 520], [40, 570], [44, 610]],
  },
};

function buildTable(anchors: Anchor[]): number[] {
  const table: number[] = [];
  for (let i = 0; i < anchors.length - 1; i++) {
    const [r0, s0] = anchors[i];
    const [r1, s1] = anchors[i + 1];
    for (let r = r0; r < r1; r++) {
      const v = s0 + ((s1 - s0) * (r - r0)) / (r1 - r0);
      table[r] = Math.round(v / 10) * 10;
    }
  }
  const [lastRaw, lastScaled] = anchors[anchors.length - 1];
  table[lastRaw] = lastScaled;
  return table;
}

const TABLES: Record<CurveSection, Record<CurveRoute, number[]>> = {
  RW: { HARD: buildTable(ANCHORS.RW.HARD), EASY: buildTable(ANCHORS.RW.EASY) },
  MATH: { HARD: buildTable(ANCHORS.MATH.HARD), EASY: buildTable(ANCHORS.MATH.EASY) },
};

/**
 * Converts a raw correct count to a 200-800 scaled section score. Attempts with
 * fewer/more questions than a full section are rescaled proportionally first.
 */
export function lookupScaledScore(
  section: CurveSection,
  route: CurveRoute,
  rawCorrect: number,
  totalQuestions: number
): number {
  const fullLength = SECTION_FULL_LENGTH[section];
  let raw = rawCorrect;
  if (totalQuestions !== fullLength) {
    raw = totalQuestions > 0 ? Math.round((rawCorrect / totalQuestions) * fullLength) : 0;
  }
  raw = Math.min(fullLength, Math.max(0, raw));
  return TABLES[section][route][raw];
}
