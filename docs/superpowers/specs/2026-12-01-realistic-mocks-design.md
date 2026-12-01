# Realistic Mocks, Difficulty Picker & Real-Score Entry — Design

Date: 2026-12-01 · Status: draft for approval

## Intent

SwitchPrep students want a **realistic score estimate**: "if I sat the SAT tomorrow, what would I get?"
Today the site has few full mocks and its scoring is a straight line, so a mock score can drift far from a
real one. This work adds many more full mocks, makes scoring curve-shaped like the real test, and starts
collecting students' real SAT scores so the estimate can be checked and tuned.

The site must appeal to everyone, so three mock modes are offered (see Modes), but only one of them feeds
the score estimate.

## Goals

- A library of **SwitchPrep Realistic Mocks** (target ~15, capped at 20; exact number decided by pool size)
  built from questions already in the database (College Board Question Bank imports, ~4,100 items).
- Three modes on the Mock Exam page: **Realistic – Adaptive**, **Realistic – Fixed Module 2**,
  **Custom difficulty** (Easy / Standard / Difficult / Challenge), Colorbook-style.
- Non-linear raw→scaled score conversion, per section and per Module 2 route, used by every mode.
- A dashboard **score estimate** computed only from Realistic – Adaptive full mocks.
- **Real SAT score entry** for students, with a dashboard comparison and an admin accuracy report.

## Non-goals

- Copying official Bluebook practice tests or real administered SAT forms from the internet. (Copyright /
  secure test content; the site is public.) The existing Bluebook PDF-import path stays as-is for PDFs the
  owner has rights to; no work on it here.
- Colorbook's "how you think" analytics (highlights / eliminations / timing). Possible later project.
- Automatic re-fitting of the score curve from real scores. v1 only collects and reports; curve tuning is a
  manual later step.
- Writing new questions.

## Anti-goals (would make this a failure even if it works)

- Realistic-mock questions leaking into Practice mode or Custom mocks (inflates scores, kills realism).
- Custom-difficulty or Fixed-route scores showing up as the "estimate".
- Two realistic mocks sharing a question.

## Constraints / facts from the codebase

- Next.js 15 + Prisma (PostgreSQL on Neon) + NextAuth; tests with vitest.
- `Exam → Module(section, moduleNumber, difficultyTier BASE|EASY|HARD) → Question(moduleId)`.
  A question belongs to at most one module (`Question.moduleId`).
- `TestAttempt.module2Mode` already supports `ADAPTIVE | FIXED_HARD | FIXED_EASY`; routing lives in
  `src/lib/scoring.ts` (`evaluateModule1Performance`) and `src/lib/services/exam.service.ts`.
- `assembleDynamicModule2QuestionIds` already builds Module 2 on the fly from the pool with
  difficulty ratios (HARD route ~10/35/55 E/M/H, EASY route ~55/35/10).
- Practice queries in `practice.service.ts` filter only `{ section, status: "PUBLISHED" }` — they do not
  exclude module-assigned questions today.
- Scoring today: `calculateSectionScaledScore` = linear 460–800 (hard route) / 200–620 (easy route).
- Mock catalog UI: `src/app/practice/page.tsx` (category filter, `module2Mode` selector already exists).
- Module sizes: RW 27 questions / 32 min; Math 22 questions / 35 min; 10-min break.

## Approaches considered

1. **Assemble mocks from the existing question bank + fix scoring (chosen).** Uses College Board's own
   difficulty labels, fast, yields many tests. Risk: overlap with Practice → solved by reserving questions.
2. Write brand-new original mocks. No overlap, but difficulty is guessed and it is slow (~98 Q/test).
   Rejected: difficulty accuracy is what drives score realism.
3. Option 1 plus calibration from real scores. Most accurate long-term but needs data first.
   **Partially adopted:** real-score collection + reporting now; curve re-fitting later.

The owner picked **1 + real-score entry**, and asked for **all three modes** (fixed, adaptive, difficulty picker).

## Design

### 1. Realistic mock builder (script)

New script `scripts/build-realistic-mocks.ts` (npm `build:mocks`), idempotent, re-runnable.

- **Pool:** `status = PUBLISHED`, `moduleId = null`, has a non-empty `correctAnswer`.
- **Per mock:** 6 modules — RW M1 BASE, RW M2 EASY, RW M2 HARD (27 each); Math M1 BASE, M2 EASY,
  M2 HARD (22 each) → 147 questions, all distinct, never reused across mocks.
- **Difficulty mix:** BASE ≈ 33/34/33 E/M/H; M2 HARD ≈ 10/35/55; M2 EASY ≈ 55/35/10 (same ratios as the
  existing dynamic assembler).
- **Domain mix per module** (official DSAT blueprint):
  RW — Craft & Structure ~28%, Information & Ideas ~26%, Standard English Conventions ~26%,
  Expression of Ideas ~20%. Math — Algebra ~35%, Advanced Math ~35%, PSDA ~15%, Geometry & Trig ~15%.
- **Order:** RW modules ordered by domain as on the real test (Craft & Structure → Information & Ideas →
  Standard English Conventions → Expression of Ideas), easier first within each domain. Math ordered
  roughly easy→hard. Math keeps ~25% SPR where the pool allows.
- **How many:** compute the largest N (≤ 20) such that, after building, every
  (section × difficulty) bucket still keeps **≥ 50%** of its questions unassigned for Practice/Custom.
  Script prints the pool table and the chosen N; `--count` overrides with a warning.
- **Records:** `Exam` with `category = "SWITCHPREP_REALISTIC"`, `formCode = "SP-MOCK-01"…`,
  title "SwitchPrep Realistic Mock 1", `isPublished = true`, `orderIndex` sequential. Questions get
  `moduleId` + `orderInModule` set.
- **Idempotency:** existing `SP-MOCK-xx` exams are kept untouched (attempts reference them); the script
  only appends new mocks up to N. `--rebuild` (only if no attempts exist) deletes and recreates.
- Deterministic seed (`--seed`) so a rebuild is reproducible.

### 2. Reserve realistic questions

Questions with a non-null `moduleId` are excluded from: Practice drills / counts (`practice.service.ts`),
single-module and full-section practice, Custom mocks, and `assembleDynamicModule2QuestionIds`.
Note (owner's call to revisit): this also hides the November 2026 form questions from Practice, which is
consistent with keeping mock scores honest.

### 3. Modes on the Mock Exam page

```
WHAT ARE YOU SITTING   [Full mock] [R&W only] [Math only]
MODE   (•) Realistic – Adaptive        ← counts toward score estimate
       ( ) Realistic – Fixed Module 2  [Easy | Hard]
       ( ) Custom difficulty           [Easy | Standard | Difficult | Challenge]
TEST   [SwitchPrep Realistic Mock 1 ▾]  (hidden for Custom)      [Start Exam]
```

- **Realistic – Adaptive:** existing full-mock flow, `module2Mode = ADAPTIVE`, on a realistic exam
  (or the November forms).
- **Realistic – Fixed:** same exam, `FIXED_EASY` / `FIXED_HARD`.
- **Custom difficulty:** generated at start from the unreserved pool, reusing the existing
  `customQuestionIdsJson` / dynamic-module machinery. Mixes (E/M/H for M1; M2 route):
  Easy 60/30/10, route EASY · Standard 33/34/33, route ADAPTIVE · Difficult 15/35/50, route HARD ·
  Challenge 0/30/70, route HARD with M2 drawn ~0/20/80. Avoid questions the student has already answered
  when the pool allows.
- Section-only (R&W / Math) is available in all modes via existing FULL_SECTION / SINGLE_MODULE flows.

### 4. Score kind

New field `TestAttempt.scoreKind`: `"ESTIMATE" | "PRACTICE"` (default `PRACTICE`).
`ESTIMATE` only when: attemptType `FULL_MOCK`, `module2Mode = ADAPTIVE`, exam category
`SWITCHPREP_REALISTIC` or `NOVEMBER_2026`, and `examMode = STRICT`. Results page shows a badge:
"Score estimate" vs "Practice score — not an estimate".

### 5. Score curve

New `src/lib/score-curves.ts` holding conversion tables: for each section (RW, MATH) and route
(EASY, HARD), a map from **total raw correct across M1+M2** (0–54 RW, 0–44 Math) to scaled score
(200–800, steps of 10). Shape targets (our own estimates, not copied from any official table):

- Hard route: top is steep (0 wrong → 800, 1 wrong → ~780–790, 2 wrong → ~770), middle ~10 pts per
  question, floor ~ 450–480.
- Easy route: capped at ~600–620, floor 200.
- Tables strictly monotonic.

Difficulty weighting stays for **routing** only; scoring uses raw counts against the route's table
(mirrors how the real test's routes differ). For Custom / single-module attempts, raw is scaled up
proportionally to the full-section length before lookup. A `SCORE_CURVE_VERSION` constant is stored on
each attempt (`TestAttempt.scoreCurveVersion`) so later re-tuning doesn't silently change old results.

`calculateSectionScaledScore` keeps its signature where possible so callers in `exam.service.ts` change
minimally.

### 6. Real SAT score entry

- New model `RealSatScore { id, userId, testDate, totalScore, rwScore, mathScore, createdAt }`
  (validate 200–800 / 400–1600, multiples of 10, total = rw + math, testDate not in the future).
- Dashboard card: "**Your estimate:** average of your last 3 ESTIMATE attempts (± spread)", plus
  "Took the real SAT? Add your score" form. When a real score exists, show real vs. estimate
  (estimate = average of ESTIMATE attempts completed in the 60 days before testDate).
- Admin page `/admin/calibration` gets a "Real vs. estimate" table: per student pair, plus mean error and
  mean absolute error, overall and by score band (<1000, 1000–1290, 1300+).

### 7. Catalog filters

Category filter gains "SwitchPrep Realistic Mocks". The empty "Bluebook Official (4–11)" filter is
hidden when it has zero exams (instead of showing PDF import instructions to students).

### 8. Decisions from builder review (marked "my call" = Claude's proposal, owner may override)

- **Past exposure (my call):** the builder *prefers* questions with the fewest existing `UserAnswer`
  rows across all users; it does not hard-exclude answered questions (would shrink the pool too much).
- **50% reserve (my call):** measured against the **total published pool per section × difficulty,
  including questions already in any exam module** (November, seeded exams). Rule: after building,
  module-assigned questions ≤ 50% of each bucket. Stable across re-runs.
- **Other exams (my call):** `OFFICIAL_STYLE`, `CUSTOM`, `BLUEBOOK` exams appear in the TEST dropdown
  for Realistic – Adaptive and Fixed modes, but always score as `PRACTICE`. Only `SWITCHPREP_REALISTIC`
  and `NOVEMBER_2026` can be `ESTIMATE`. All module-assigned questions (any exam) are hidden from Practice.
- **Retakes (my call):** a student may retake any mock; only their **first completed** Realistic –
  Adaptive attempt on a given exam counts as `ESTIMATE`, retakes are `PRACTICE`. The mock picker shows
  "taken" badges and defaults to the first untaken mock.
- **Fixed / Custom on November forms (my call):** Fixed allowed (scores `PRACTICE`); Custom doesn't use an exam.
- **Guests (my call):** guests (email `@guest.switchprep.local`) can take every mode and see their score
  badge, but the dashboard estimate card and real-score entry show "Create a free account to track your
  estimate" instead. Guest attempts are excluded from the admin accuracy report.
- **Old attempts (owner decision): recalculate.** A one-off script `scripts/rescore-attempts.ts`
  (`--dry-run` default; `--apply` to write) re-scores every COMPLETED attempt with the new curve, using
  the stored answers and stored Module 2 tiers (routing is not re-run). It backfills `scoreCurveVersion`
  and `scoreKind` using the rules in §4 and the first-attempt rule above (so earlier adaptive, strict
  November attempts become `ESTIMATE`). Dry-run prints, per attempt, old → new section and total scores
  plus a summary (count changed, mean shift). Run order: deploy schema + curve, run dry-run, owner reviews,
  then `--apply`.

## Testing

- Unit (vitest): score tables monotonic & bounded; scaled-raw for partial attempts; `scoreKind` rules;
  builder's selection (distinctness, ratios within ±1 question, 50% reserve rule) on a fake pool.
- Builder dry-run flag (`--dry-run`) prints the plan without writing.
- Manual: take one Realistic Adaptive mock end to end, one Fixed, one Custom (each difficulty), add a real
  score, check dashboard and admin.

## Left to the builder

- Exact curve table values within the shape targets above.
- Exact UI styling (follow existing practice page components).
- Order of migration steps; how Custom mode wires into the existing attempt types.
