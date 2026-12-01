export type CustomLevel = "EASY" | "STANDARD" | "DIFFICULT" | "CHALLENGE";
export const CUSTOM_LEVELS = ["EASY", "STANDARD", "DIFFICULT", "CHALLENGE"] as const;

export type Mix = { EASY: number; MEDIUM: number; HARD: number };
export type CustomRoute = "FIXED_EASY" | "ADAPTIVE" | "FIXED_HARD";

type Difficulty = keyof Mix;
const BUCKETS: Difficulty[] = ["EASY", "MEDIUM", "HARD"];

const CUSTOM_MIXES: Record<CustomLevel, { m1: Mix; route: CustomRoute; m2: Mix | null }> = {
  EASY: { m1: { EASY: 0.6, MEDIUM: 0.3, HARD: 0.1 }, route: "FIXED_EASY", m2: null },
  STANDARD: { m1: { EASY: 0.33, MEDIUM: 0.34, HARD: 0.33 }, route: "ADAPTIVE", m2: null },
  DIFFICULT: { m1: { EASY: 0.15, MEDIUM: 0.35, HARD: 0.5 }, route: "FIXED_HARD", m2: null },
  CHALLENGE: {
    m1: { EASY: 0, MEDIUM: 0.3, HARD: 0.7 },
    route: "FIXED_HARD",
    m2: { EASY: 0, MEDIUM: 0.2, HARD: 0.8 },
  },
};

export function isCustomLevel(value: unknown): value is CustomLevel {
  return typeof value === "string" && (CUSTOM_LEVELS as readonly string[]).includes(value);
}

/** Module 1 mix, Module 2 routing and Module 2 mix (null = default tier ratios). */
export function customMixFor(level: CustomLevel): { m1: Mix; route: CustomRoute; m2: Mix | null } {
  const entry = CUSTOM_MIXES[level];
  return {
    m1: { ...entry.m1 },
    route: entry.route,
    m2: entry.m2 ? { ...entry.m2 } : null,
  };
}

function shuffle<T>(arr: T[], rand: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Picks `size` question ids following `mix`. Unseen questions come first in each
 * bucket. A bucket that runs short spills into the nearest harder bucket, then
 * the nearest easier one. Returns fewer than `size` only if the pool is smaller.
 */
export function pickByMix(
  pool: Array<{ id: string; difficulty: string }>,
  size: number,
  mix: Mix,
  seenIds: Set<string>,
  rand: () => number
): string[] {
  const ordered: Record<Difficulty, string[]> = { EASY: [], MEDIUM: [], HARD: [] };
  for (const d of BUCKETS) {
    const ids = pool.filter((q) => q.difficulty === d).map((q) => q.id);
    ordered[d] = [
      ...shuffle(ids.filter((id) => !seenIds.has(id)), rand),
      ...shuffle(ids.filter((id) => seenIds.has(id)), rand),
    ];
  }

  const easy = Math.round(size * mix.EASY);
  const medium = Math.min(size - easy, Math.round(size * mix.MEDIUM));
  const target: Record<Difficulty, number> = {
    EASY: easy,
    MEDIUM: medium,
    HARD: Math.max(0, size - easy - medium),
  };

  const take: Record<Difficulty, number> = { EASY: 0, MEDIUM: 0, HARD: 0 };
  for (const d of BUCKETS) take[d] = Math.min(target[d], ordered[d].length);

  BUCKETS.forEach((d, i) => {
    let short = target[d] - take[d];
    // nearest harder first, then nearest easier
    const spillOrder = [
      ...BUCKETS.slice(i + 1),
      ...BUCKETS.slice(0, i).reverse(),
    ];
    for (const other of spillOrder) {
      if (short <= 0) break;
      const extra = Math.min(short, ordered[other].length - take[other]);
      take[other] += extra;
      short -= extra;
    }
  });

  return shuffle(
    BUCKETS.flatMap((d) => ordered[d].slice(0, take[d])),
    rand
  );
}
