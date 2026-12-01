import { RW_DOMAINS, MATH_DOMAINS } from "@/lib/constants";

export type Section = "RW" | "MATH";
export type Difficulty = "EASY" | "MEDIUM" | "HARD";

export type PoolQuestion = {
  id: string;
  section: Section;
  domain: string;
  difficulty: Difficulty;
  questionType: "MCQ" | "SPR";
  answerCount: number;
};

export type MockModulePlan = {
  section: Section;
  moduleNumber: 1 | 2;
  tier: "BASE" | "EASY" | "HARD";
  questionIds: string[];
};

type Tier = "BASE" | "EASY" | "HARD";

const DIFFICULTIES: Difficulty[] = ["EASY", "MEDIUM", "HARD"];

export const PER_MODULE_MIX: Record<
  Section,
  Record<Tier, Record<Difficulty, number>>
> = {
  RW: {
    BASE: { EASY: 9, MEDIUM: 9, HARD: 9 },
    HARD: { EASY: 3, MEDIUM: 9, HARD: 15 },
    EASY: { EASY: 15, MEDIUM: 9, HARD: 3 },
  },
  MATH: {
    BASE: { EASY: 7, MEDIUM: 8, HARD: 7 },
    HARD: { EASY: 2, MEDIUM: 8, HARD: 12 },
    EASY: { EASY: 12, MEDIUM: 8, HARD: 2 },
  },
};

// Domain order here is also the RW presentation order.
export const DOMAIN_BLUEPRINT: Record<Section, Record<string, number>> = {
  RW: {
    "Craft and Structure": 0.28,
    "Information and Ideas": 0.26,
    "Standard English Conventions": 0.26,
    "Expression of Ideas": 0.2,
  },
  MATH: {
    Algebra: 0.35,
    "Advanced Math": 0.35,
    "Problem-Solving and Data Analysis": 0.15,
    "Geometry and Trigonometry": 0.15,
  },
};

// Keep the blueprint keys tied to the canonical domain strings.
for (const d of RW_DOMAINS) {
  if (!(d in DOMAIN_BLUEPRINT.RW)) throw new Error(`Blueprint missing RW domain ${d}`);
}
for (const d of MATH_DOMAINS) {
  if (!(d in DOMAIN_BLUEPRINT.MATH)) throw new Error(`Blueprint missing MATH domain ${d}`);
}

const TIERS: Tier[] = ["BASE", "EASY", "HARD"];
const SECTIONS: Section[] = ["RW", "MATH"];

/** Total questions per mock for one (section, difficulty) bucket across its 3 modules. */
function perMockNeed(section: Section, difficulty: Difficulty): number {
  return TIERS.reduce((sum, t) => sum + PER_MODULE_MIX[section][t][difficulty], 0);
}

export function maxMockCount(
  bucketTotals: Record<string, number>,
  bucketAssigned: Record<string, number>,
  cap = 20
): number {
  let n = cap;
  for (const section of SECTIONS) {
    for (const diff of DIFFICULTIES) {
      const key = `${section}:${diff}`;
      const need = perMockNeed(section, diff);
      const budget = Math.floor(0.5 * (bucketTotals[key] ?? 0));
      const room = budget - (bucketAssigned[key] ?? 0);
      n = Math.min(n, Math.max(0, Math.floor(room / need)));
    }
  }
  return Math.max(0, n);
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Shuffle (seeded) then stable-sort by answerCount: random order within ties. */
function orderCandidates(qs: PoolQuestion[], rand: () => number): PoolQuestion[] {
  const arr = [...qs].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.sort((a, b) => a.answerCount - b.answerCount);
}

/** Largest-remainder allocation of `size` across the blueprint domains. */
function domainTargets(section: Section, size: number): Record<string, number> {
  const entries = Object.entries(DOMAIN_BLUEPRINT[section]);
  const raw = entries.map(([d, w]) => ({ d, exact: w * size }));
  const out: Record<string, number> = {};
  let used = 0;
  for (const r of raw) {
    out[r.d] = Math.floor(r.exact + 1e-9);
    used += out[r.d];
  }
  const byRemainder = [...raw].sort(
    (a, b) => b.exact - Math.floor(b.exact) - (a.exact - Math.floor(a.exact))
  );
  for (let i = 0; used < size; i++, used++) out[byRemainder[i % byRemainder.length].d]++;
  return out;
}

type Buckets = Record<string, PoolQuestion[]>; // key "SECTION:DIFF", ordered candidates

function buildModule(
  section: Section,
  tier: Tier,
  mock: number,
  buckets: Buckets,
  moduleNumber: 1 | 2
): MockModulePlan {
  const mix = PER_MODULE_MIX[section][tier];
  const size = DIFFICULTIES.reduce((s, d) => s + mix[d], 0);
  const targets = domainTargets(section, size);
  const domains = Object.keys(DOMAIN_BLUEPRINT[section]);
  const picked: Record<string, number> = Object.fromEntries(domains.map((d) => [d, 0]));
  const sprTarget = section === "MATH" ? Math.round(0.25 * size) : 0;
  let sprPicked = 0;
  const chosen: PoolQuestion[] = [];

  // Soft SPR preference: reserve the SPR need proportionally across difficulties
  // by simply preferring SPR until the module target is met.
  for (const diff of DIFFICULTIES) {
    const key = `${section}:${diff}`;
    const avail = buckets[key] ?? [];
    for (let k = 0; k < mix[diff]; k++) {
      if (avail.length === 0) {
        throw new Error(
          `Pool cannot fill bucket ${key} for mock ${mock} (${section} module ${moduleNumber} ${tier})`
        );
      }
      // Domains ordered by largest remaining deficit, then blueprint order.
      const order = domains
        .map((d, i) => ({ d, i, deficit: targets[d] - picked[d] }))
        .sort((a, b) => b.deficit - a.deficit || a.i - b.i);

      let idx = -1;
      const wantSpr = sprPicked < sprTarget;
      if (wantSpr) {
        for (const { d } of order) {
          // SPR is only preferred among equally-unanswered candidates, so it
          // never overrides the least-answered preference.
          const first = avail.findIndex((q) => q.domain === d);
          if (first < 0) continue;
          const best = avail[first].answerCount;
          idx = avail.findIndex(
            (q) => q.domain === d && q.questionType === "SPR" && q.answerCount === best
          );
          if (idx >= 0) break;
        }
      }
      if (idx < 0) {
        for (const { d } of order) {
          idx = avail.findIndex((q) => q.domain === d);
          if (idx >= 0) break;
        }
      }
      if (idx < 0) idx = 0; // spill to any domain (including unknown domains)
      const [q] = avail.splice(idx, 1);
      chosen.push(q);
      if (q.domain in picked) picked[q.domain]++;
      if (q.questionType === "SPR") sprPicked++;
    }
  }

  const diffRank = (d: Difficulty) => DIFFICULTIES.indexOf(d);
  if (section === "RW") {
    const domRank = (d: string) => {
      const i = domains.indexOf(d);
      return i < 0 ? domains.length : i;
    };
    chosen.sort(
      (a, b) => domRank(a.domain) - domRank(b.domain) || diffRank(a.difficulty) - diffRank(b.difficulty)
    );
  } else {
    chosen.sort((a, b) => diffRank(a.difficulty) - diffRank(b.difficulty));
  }

  return { section, moduleNumber, tier, questionIds: chosen.map((q) => q.id) };
}

/**
 * Builds `count` mocks from the pool, one after another from a shared shrinking
 * pool so no question id repeats. Each mock is 6 modules, in order:
 * RW M1 BASE, RW M2 EASY, RW M2 HARD, MATH M1 BASE, MATH M2 EASY, MATH M2 HARD.
 */
export function planMocks(pool: PoolQuestion[], count: number, seed: number): MockModulePlan[][] {
  const rand = mulberry32(seed);
  const grouped: Record<string, PoolQuestion[]> = {};
  for (const q of pool) (grouped[`${q.section}:${q.difficulty}`] ??= []).push(q);
  const buckets: Buckets = {};
  for (const section of SECTIONS) {
    for (const diff of DIFFICULTIES) {
      const key = `${section}:${diff}`;
      buckets[key] = orderCandidates(grouped[key] ?? [], rand);
    }
  }

  const mocks: MockModulePlan[][] = [];
  for (let m = 1; m <= count; m++) {
    const modules: MockModulePlan[] = [];
    for (const section of SECTIONS) {
      modules.push(buildModule(section, "BASE", m, buckets, 1));
      modules.push(buildModule(section, "EASY", m, buckets, 2));
      modules.push(buildModule(section, "HARD", m, buckets, 2));
    }
    mocks.push(modules);
  }
  return mocks;
}
