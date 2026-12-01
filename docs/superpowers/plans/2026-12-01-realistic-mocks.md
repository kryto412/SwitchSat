# Realistic Mocks, Difficulty Picker & Real-Score Entry Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a library of pre-built realistic SAT mocks, a Colorbook-style custom-difficulty mock, a curved score conversion, a score-estimate/real-score loop, and a rescore of past attempts.

**Architecture:** Pure, unit-tested logic lives in small `src/lib/*` modules (score curves, score-kind rules, estimate math, mock selection, rescoring). Services and scripts wire that logic to Prisma. UI changes are confined to the practice page, results page, dashboard and admin calibration page.

**Tech Stack:** Next.js 15 (App Router), TypeScript, Prisma 6 (PostgreSQL/Neon), NextAuth v5, zod, vitest, tsx scripts.

**Spec:** `docs/superpowers/specs/2026-12-01-realistic-mocks-design.md`

## Global Constraints

- Module sizes: RW 27 questions / 1920 s; Math 22 questions / 2100 s; break 600 s (existing constants in `src/lib/constants.ts`).
- Scaled section scores 200–800 in steps of 10; total 400–1600 (`calculateTotalScore` unchanged).
- New exam category string: `"SWITCHPREP_REALISTIC"`; formCodes `"SP-MOCK-01"`… (two digits); titles `"SwitchPrep Realistic Mock N"`.
- `scoreKind` values: `"ESTIMATE" | "PRACTICE"`, default `"PRACTICE"`.
- `SCORE_CURVE_VERSION = "2026-12-v1"`.
- Custom difficulty levels: `"EASY" | "STANDARD" | "DIFFICULT" | "CHALLENGE"`.
- Guest users are identified by email ending `@guest.switchprep.local`.
- Never copy official College Board / Bluebook content or official score tables; curve values are SwitchPrep's own (below).
- **The only database is production Neon.** `npx prisma db push`, `build:mocks` without `--dry-run`, and `rescore` with `--apply` must not be run without the owner's explicit OK in chat.
- The working tree contains unrelated uncommitted email-verification changes. Stage only files your task touches (`git add <paths>`), never `git add -A`.
- Tests: `npx vitest run <file>`; full suite `npm test`; typecheck `npx tsc --noEmit`.

## Review Focus

1. A Realistic–Adaptive attempt taken in `FLEXIBLE` exam mode, or a retake → must score `PRACTICE`, never `ESTIMATE` (Task 2 tests).
2. Custom `CHALLENGE` when the unreserved HARD pool is short → module still filled to 27/22 from the next-hardest bucket; only an empty section pool errors (Task 6 test).
3. Real-score entry where total ≠ rw + math, a non-multiple of 10, or a future date → 400 with a clear message (Task 8 test).
4. Rescoring an old attempt with missing Module 2 tier or no stored questions (legacy SINGLE_MODULE rows) → skipped with a reason, script continues (Task 10 test).
5. Re-running `build:mocks` after mocks exist → appends only; never touches `SP-MOCK-*` exams that have attempts, never exceeds the 50% reserve (Task 4 `maxMockCount` test; Task 5 dry-run re-check).

---

### Task 1: Curved score conversion

**Files:**
- Create: `src/lib/score-curves.ts`
- Modify: `src/lib/scoring.ts:197-235` (`calculateSectionScaledScore`)
- Modify: `src/lib/services/exam.service.ts` (all 5 call sites of `calculateSectionScaledScore` — pass section)
- Test: `tests/backend/score-curves.test.ts`; update `tests/backend/scoring.test.ts` ("Scaled scoring bounds")

**Interfaces:**
- Produces:
  - `SCORE_CURVE_VERSION: "2026-12-v1"`
  - `SECTION_FULL_LENGTH: { RW: 54, MATH: 44 }`
  - `lookupScaledScore(section: "RW"|"MATH", route: "EASY"|"HARD", rawCorrect: number, totalQuestions: number): number` — if `totalQuestions !== SECTION_FULL_LENGTH[section]`, rescale `raw = Math.round(rawCorrect / totalQuestions * fullLength)` first; clamp raw to [0, fullLength].
  - `calculateSectionScaledScore(questions, answers, module2Tier, section: "RW"|"MATH"): number` — counts correct via `gradeQuestionAnswer`, then `lookupScaledScore`. Difficulty weights no longer affect the score (still used for routing).

Curve: build a full table per (section, route) by linear interpolation between these anchors (raw → scaled), round to nearest 10:

| | anchors |
|---|---|
| RW HARD (0–54) | 0→450, 20→470, 25→510, 30→560, 35→610, 40→660, 45→710, 50→760, 52→780, 53→790, 54→800 |
| RW EASY (0–54) | 0→200, 5→220, 10→260, 15→300, 20→340, 25→380, 30→420, 35→460, 40→500, 45→540, 50→580, 54→610 |
| MATH HARD (0–44) | 0→470, 20→510, 24→550, 28→600, 32→650, 36→700, 40→750, 42→770, 43→790, 44→800 |
| MATH EASY (0–44) | 0→200, 5→230, 10→270, 15→320, 20→370, 25→420, 30→470, 35→520, 40→570, 44→610 |

- [ ] **Step 1: Write failing tests** in `score-curves.test.ts`:
  - `"every table is non-decreasing and within 200-800 in steps of 10"` (loop all 4 tables over full raw range).
  - `"hard route top is steep"`: `lookupScaledScore("RW","HARD",54,54)===800`, `(53)===790`, `(52)===780`; `lookupScaledScore("MATH","HARD",44,44)===800`, `(43)===790`.
  - `"easy route is capped"`: `lookupScaledScore("RW","EASY",54,54)===610`, `lookupScaledScore("MATH","EASY",44,44)===610`, raw 0 → 200 both.
  - `"partial attempts are rescaled"`: `lookupScaledScore("RW","HARD",27,27)===800`; `lookupScaledScore("MATH","EASY",11,22)===lookupScaledScore("MATH","EASY",22,44)`.
- [ ] **Step 2:** `npx vitest run tests/backend/score-curves.test.ts` → FAIL (module not found).
- [ ] **Step 3:** Implement `score-curves.ts` and the new `calculateSectionScaledScore`; update the 5 callers in `exam.service.ts` to pass `"RW"`/`"MATH"` (single-module caller passes `attempt.singleModuleSection`).
- [ ] **Step 4:** Update `scoring.test.ts` "Scaled scoring bounds" expectations to the new ranges (HARD 450–800, EASY 200–610) and pass the section arg. Run `npm test` and `npx tsc --noEmit` → PASS.
- [ ] **Step 5:** Commit `feat(scoring): curved raw-to-scaled conversion per section and route`.

---

### Task 2: Schema + score kind rules

**Files:**
- Modify: `prisma/schema.prisma` (TestAttempt, User, new RealSatScore)
- Create: `src/lib/score-kind.ts`
- Modify: `src/lib/services/exam.service.ts` (every completion `updateMany` that sets `status: "COMPLETED"`)
- Test: `tests/backend/score-kind.test.ts`

**Interfaces:**
- Schema additions on `TestAttempt`: `scoreKind String @default("PRACTICE")`, `scoreCurveVersion String?`, `customDifficulty String?`, `rwModule1QuestionIdsJson String?`, `mathModule1QuestionIdsJson String?`; index `@@index([userId, scoreKind, completedAt])`.
- New model: `RealSatScore { id String @id @default(cuid()); userId String; testDate DateTime; totalScore Int; rwScore Int; mathScore Int; createdAt DateTime @default(now()); user User @relation(fields:[userId], references:[id], onDelete: Cascade); @@index([userId, testDate]) }` + `realSatScores RealSatScore[]` on `User`.
- Produces: `decideScoreKind(input: { attemptType: string; module2Mode: string; examMode: string; examCategory: string | null; hasEarlierCompletedOnSameExam: boolean }): "ESTIMATE" | "PRACTICE"` — ESTIMATE iff attemptType `FULL_MOCK`, module2Mode `ADAPTIVE`, examMode `STRICT`, category in `["SWITCHPREP_REALISTIC","NOVEMBER_2026"]`, and not `hasEarlierCompletedOnSameExam`.

- [ ] **Step 1: Write failing tests:** one passing-ESTIMATE case; then one test each flipping a single input → PRACTICE: `FIXED_HARD`, `FLEXIBLE`, category `OFFICIAL_STYLE`, category `BLUEBOOK`, attemptType `CUSTOM_MOCK`, `hasEarlierCompletedOnSameExam: true`, `examCategory: null`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement `decideScoreKind`. Edit schema. In `exam.service.ts`, at each completion write also set `scoreCurveVersion: SCORE_CURVE_VERSION` and `scoreKind` (query `testAttempt.count({ where: { userId, examId, status: "COMPLETED", id: { not: attempt.id } } })` inside the tx for `hasEarlierCompletedOnSameExam`; include `exam.category`).
- [ ] **Step 4:** `npx prisma generate`; `npm test`; `npx tsc --noEmit` → PASS. **Ask owner before `npx prisma db push`** (additive only).
- [ ] **Step 5:** Commit `feat(attempts): score kind, curve version and real SAT score schema`.

---

### Task 3: Reserve mock questions from Practice and dynamic pools

**Files:**
- Modify: `src/lib/services/practice.service.ts` (every `prisma.question.findMany/count/groupBy` that builds a practice pool: ~lines 38, 128, 232, 321)
- Modify: `src/lib/services/exam.service.ts:29-73` (`assembleDynamicModule2QuestionIds`)
- Create: `src/lib/question-pool.ts`
- Test: `tests/backend/question-pool.test.ts`

**Interfaces:**
- Produces: `UNRESERVED_QUESTION_WHERE = { status: "PUBLISHED", moduleId: null } as const`; `unreservedWhere(extra: Prisma.QuestionWhereInput): Prisma.QuestionWhereInput` (spreads the constant, `extra` cannot override `moduleId`).
- Produces (signature change): `assembleDynamicModule2QuestionIds(tx, section, tier, excludeQuestionIds, examId?, mix?: { EASY: number; MEDIUM: number; HARD: number })` — `mix` defaults to the existing tier ratios; all three pool queries use `unreservedWhere`.

Note: the `mistakes` filter mode (`where.id in mistakeIds`) keeps its id filter but still goes through `unreservedWhere`, so mock questions a student missed are not re-drilled.

- [ ] **Step 1: Write failing tests:** `unreservedWhere({ section: "RW", moduleId: "x" } as any)` returns `moduleId: null`; with `vi.mock("@/lib/prisma")` capturing args, `assembleDynamicModule2QuestionIds(fakeTx,"RW","HARD",[])` calls `findMany` three times, each `where.moduleId === null`; with `mix {EASY:0,MEDIUM:0.2,HARD:0.8}` and ample pools returns 27 ids with ≥21 from the hard pool.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement and apply to all listed queries (practice counts must use the same where so counts match what drills can serve).
- [ ] **Step 4:** `npm test`, `npx tsc --noEmit` → PASS.
- [ ] **Step 5:** Commit `feat(practice): reserve exam-module questions from practice and dynamic pools`.

---

### Task 4: Mock selection algorithm (pure)

**Files:**
- Create: `src/lib/mock-builder.ts`
- Test: `tests/backend/mock-builder.test.ts`

**Interfaces:**
- Produces:
  - `type PoolQuestion = { id: string; section: "RW"|"MATH"; domain: string; difficulty: "EASY"|"MEDIUM"|"HARD"; questionType: "MCQ"|"SPR"; answerCount: number }`
  - `type MockModulePlan = { section: "RW"|"MATH"; moduleNumber: 1|2; tier: "BASE"|"EASY"|"HARD"; questionIds: string[] }`
  - `PER_MODULE_MIX` — RW: BASE E9/M9/H9, HARD E3/M9/H15, EASY E15/M9/H3; MATH: BASE E7/M8/H7, HARD E2/M8/H12, EASY E12/M8/H2.
  - `DOMAIN_BLUEPRINT` — RW: Craft and Structure .28, Information and Ideas .26, Standard English Conventions .26, Expression of Ideas .20; MATH: Algebra .35, Advanced Math .35, Problem-Solving and Data Analysis .15, Geometry and Trigonometry .15 (domain strings exactly as `RW_DOMAINS`/`MATH_DOMAINS`).
  - `maxMockCount(bucketTotals: Record<string, number>, bucketAssigned: Record<string, number>, cap = 20): number` — bucket key `"RW:EASY"` etc.; totals = all published questions (incl. already module-assigned); largest n ≤ cap with `assigned + n * perMockNeed ≤ floor(0.5 * total)` for every bucket.
  - `planMocks(pool: PoolQuestion[], count: number, seed: number): MockModulePlan[][]` — one array of 6 modules per mock; throws if the pool can't fill `count`.

Selection rules: within each (section, difficulty) quota, sort by `answerCount` asc then seeded shuffle (use a small seeded PRNG, e.g. mulberry32); fill domains by largest-remainder of `DOMAIN_BLUEPRINT` applied to the module size, spilling to any domain when one runs short. Math modules prefer `round(0.25 * size)` SPR when available. Ordering: RW by domain order Craft and Structure → Information and Ideas → Standard English Conventions → Expression of Ideas, EASY→HARD inside each; Math EASY→MEDIUM→HARD.

- [ ] **Step 1: Write failing tests** (fake pool generator helper in the test file):
  - `"no question used twice across all mocks"`.
  - `"module sizes and difficulty quotas match PER_MODULE_MIX exactly when pool is ample"`.
  - `"domain counts within ±2 of blueprint per module"`.
  - `"math modules carry at least 4 SPR when pool has enough"`.
  - `"prefers least-answered questions"`: pool where half have `answerCount 0` → all chosen have 0 when enough exist.
  - `"same seed → same plan"`.
  - `maxMockCount`: totals `RW:HARD 600`, assigned 0 → limited by 27-per-mock → `11`; with assigned 290 → `0`; never > cap.
  - `"RW order follows domain order"`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(mocks): deterministic realistic mock selection`.

---

### Task 5: `build:mocks` script

**Files:**
- Create: `scripts/build-realistic-mocks.ts`; add `"build:mocks": "tsx scripts/build-realistic-mocks.ts"` to `package.json`.

**Interfaces:**
- Consumes: `maxMockCount`, `planMocks`, `PoolQuestion` (Task 4).
- Flags: `--dry-run` (default true unless `--apply`), `--apply`, `--count N`, `--seed N` (default 20261201), `--rebuild`.

Behavior: load bucket totals over all `PUBLISHED` questions with non-empty `correctAnswer`; bucketAssigned = those with `moduleId != null`; pool = unassigned, with `answerCount = _count.answers`. Existing `SP-MOCK-*` exams count as already built; target total N = `--count` or `existing + maxMockCount(...)`, capped at 20; build `N - existing` new mocks numbered after the highest existing formCode. Print the bucket table, chosen N, and per-mock summary. With `--apply`, per mock in one transaction: create `Exam` (category, formCode, title, description "Full-length adaptive mock built from the SwitchPrep question bank.", `sourceLabel "SwitchPrep Realistic"`, `isPublished true`, `orderIndex` = number) + 6 `Module`s (time limits from constants) and `updateMany` questions' `moduleId` + per-question `orderInModule` (1-based). `--rebuild`: refuse if any attempt references an `SP-MOCK-*` exam; else delete those exams (questions return to pool via `onDelete: SetNull`) then build.

- [ ] **Step 1:** Implement. 
- [ ] **Step 2:** `npx tsx scripts/build-realistic-mocks.ts --dry-run` → prints table and plan, writes nothing (verify `exam.count` unchanged). If DB is unreachable, report that; don't loop.
- [ ] **Step 3:** **Ask owner, then** `npm run build:mocks -- --apply`; rerun `--dry-run` → reports 0 new mocks to build.
- [ ] **Step 4:** Commit `feat(mocks): build:mocks script for SwitchPrep realistic mocks`.

---

### Task 6: Custom-difficulty mock

**Files:**
- Create: `src/lib/custom-mock.ts` (pure), `src/lib/services/custom-mock.service.ts`, `src/app/api/attempts/custom/route.ts`
- Modify: `src/lib/services/exam.service.ts` (`submitAttemptStage` M1/M2 question loading; `getAttemptState` M1 loading; completion scoring)
- Test: `tests/backend/custom-mock.test.ts`

**Interfaces:**
- Produces (pure): `type CustomLevel = "EASY"|"STANDARD"|"DIFFICULT"|"CHALLENGE"`; `customMixFor(level): { m1: Mix; route: "FIXED_EASY"|"ADAPTIVE"|"FIXED_HARD"; m2: Mix | null }` with `Mix = {EASY,MEDIUM,HARD}` fractions: EASY m1 .60/.30/.10 route FIXED_EASY m2 null; STANDARD .33/.34/.33 ADAPTIVE null; DIFFICULT .15/.35/.50 FIXED_HARD null; CHALLENGE 0/.30/.70 FIXED_HARD m2 0/.20/.80. (`m2 null` = default tier ratios.)
- Produces (pure): `pickByMix(pool: {id,difficulty}[], size: number, mix: Mix, seenIds: Set<string>, rand: () => number): string[]` — unseen first; short bucket spills to the nearest harder bucket, then easier; returns `< size` only if the whole pool is smaller.
- Produces (service): `startCustomMock(userId: string, input: { level: CustomLevel; examMode: "STRICT"|"FLEXIBLE" }): Promise<TestAttempt>` — creates `attemptType "CUSTOM_MOCK"`, `examId null`, `customDifficulty`, `rwModule1QuestionIdsJson`, `mathModule1QuestionIdsJson` (pools via `unreservedWhere`), `module2Mode` from route, `currentStage "RW_M1"`. Throws `ApiError("NO_QUESTIONS", …, 404)` if a section pool is empty.
- API: `POST /api/attempts/custom` body zod `{ level: enum, examMode?: enum default "STRICT" }`, `requireAuth`, returns `{ attempt }` 201.
- exam.service: for `CUSTOM_MOCK`, Module 1 questions come from the two new JSON fields (both in `submitAttemptStage` and `getAttemptState`); Module 2 is always dynamic via `assembleDynamicModule2QuestionIds(..., mix = customMixFor(level).m2 ?? undefined)`; the full flow otherwise matches FULL_MOCK (RW_M1 → RW_M2 → BREAK → MATH_M1 → MATH_M2 → DONE), and final scoring uses M1 JSON ids + M2 JSON ids.

- [ ] **Step 1: Write failing tests:** `customMixFor` returns the exact table above; fractions sum to 1 (±0.01); `pickByMix` with `size 27`, mix CHALLENGE m1, pool of 30 EASY/30 MEDIUM/5 HARD → returns 27 ids, all 5 HARD included, remainder MEDIUM (no EASY); `pickByMix` prefers unseen; empty pool → `[]`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement pure lib, service, route, exam.service branches.
- [ ] **Step 4:** `npm test`, `npx tsc --noEmit` → PASS. Manual (`npm run dev`): start a CHALLENGE custom mock as a guest, finish RW M1, confirm RW M2 loads 27 questions and results show a score.
- [ ] **Step 5:** Commit `feat(mocks): custom difficulty full mocks`.

---

### Task 7: Mock Exam page modes, catalog and results badge

**Files:**
- Modify: `src/app/practice/page.tsx` (mock section ~lines 260-300 and catalog ~1015-1140)
- Modify: `src/app/api/exams/route.ts` (include whether the current user has completed each exam: `completedByMe: boolean`)
- Modify: `src/app/results/[attemptId]/page.tsx` and `src/app/api/results/[attemptId]` serializer (expose `scoreKind`, `customDifficulty`)

**Interfaces:**
- Consumes: `POST /api/attempts` (existing; `module2Mode`), `POST /api/attempts/custom` (Task 6), `scoreKind` (Task 2).

UI per spec §3: MODE radio — "Realistic – Adaptive" (helper text "Counts toward your score estimate"), "Realistic – Fixed Module 2" with Easy/Hard toggle (`FIXED_EASY`/`FIXED_HARD`), "Custom difficulty" with Easy/Standard/Difficult/Challenge. TEST dropdown hidden for Custom; for Realistic modes it lists published exams, SwitchPrep Realistic first, each with a "Taken" badge when `completedByMe`, defaulting to the first untaken realistic mock. Category filter adds `{ id: "SWITCHPREP_REALISTIC", label: "SwitchPrep Realistic Mocks" }`; any category with zero exams is not rendered (removes the student-facing Bluebook PDF instructions). Results page badge: `ESTIMATE` → "Score estimate"; else "Practice score — not an estimate" (+ "Custom: Challenge" etc. when `customDifficulty`). Reuse existing components/styles on the page.

- [ ] **Step 1:** Implement.
- [ ] **Step 2:** `npx tsc --noEmit`, `npm run lint` → clean.
- [ ] **Step 3:** Manual in dev: each of the 3 modes starts the right attempt (check `module2Mode`/`attemptType` in network response); Bluebook filter hidden when empty; badge correct on a results page.
- [ ] **Step 4:** Commit `feat(practice): realistic/fixed/custom mock modes and score badges`.

---

### Task 8: Score estimate + real SAT score entry

**Files:**
- Create: `src/lib/estimate.ts`, `src/lib/services/real-score.service.ts`, `src/app/api/real-scores/route.ts`
- Modify: `src/lib/services/analytics.service.ts` (`getStudentAnalytics` returns `estimate` and `realScores`), `src/app/dashboard/page.tsx` (estimate card + form)
- Test: `tests/backend/estimate.test.ts`, `tests/backend/real-score.test.ts`

**Interfaces:**
- Produces:
  - `computeEstimate(attempts: { totalScore: number; completedAt: Date }[]): { score: number; low: number; high: number; count: number } | null` — last 3 by `completedAt`, mean rounded to nearest 10, low/high = min/max; null if none.
  - `estimateBefore(testDate: Date, attempts): ReturnType<typeof computeEstimate>` — only attempts with `completedAt` in `[testDate − 60 days, testDate]`.
  - `realScoreSchema` (zod): `testDate` ISO date not after today; `rwScore`, `mathScore` int 200–800 multiple of 10; `totalScore` int 400–1600 multiple of 10 and `=== rwScore + mathScore` (refine message "Total must equal Reading & Writing + Math.").
  - `isGuestEmail(email: string | null | undefined): boolean` (in `real-score.service.ts`).
  - API `GET /api/real-scores` → `{ items }` for current user; `POST` → 201 `{ item }`; guests → 403 `ApiError("GUEST_FORBIDDEN","Create a free account to save your real SAT score.",403)`.
- `getStudentAnalytics` adds `estimate: computeEstimate(ESTIMATE attempts)` and `realScores: { testDate, totalScore, rwScore, mathScore, estimateAtTest }[]`.

Dashboard card: "Your estimate: 1350 (1310–1390, from last 3 realistic mocks)"; empty state "Take a Realistic – Adaptive mock to get your estimate"; "Took the real SAT? Add your score" form; list of real scores with "Estimate was X (±diff)". Guests see "Create a free account to track your estimate" instead of card + form.

- [ ] **Step 1: Write failing tests:** `computeEstimate` ([] → null; 5 attempts → uses latest 3; mean 1333.3 → 1330); `estimateBefore` excludes attempts 61 days before and after testDate; `realScoreSchema` rejects total ≠ sum, 655, future date, 810; accepts valid; `isGuestEmail`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement lib, service, API, analytics, dashboard.
- [ ] **Step 4:** `npm test`, `npx tsc --noEmit` → PASS; manual: add a real score as a registered user, see comparison; guest sees signup prompt.
- [ ] **Step 5:** Commit `feat(dashboard): score estimate and real SAT score entry`.

---

### Task 9: Admin "Real vs. estimate" report

**Files:**
- Modify: `src/lib/services/admin-analytics.service.ts` (add `getRealVsEstimateReport()`), `src/app/api/admin/calibration/route.ts` (add `?view=real-vs-estimate`), `src/app/admin/calibration/page.tsx` (new tab/section)
- Test: extend `tests/backend/estimate.test.ts`

**Interfaces:**
- Consumes: `estimateBefore`, `isGuestEmail` (Task 8).
- Produces: pure `summarizeErrors(pairs: { real: number; estimate: number }[]): { count: number; meanError: number; meanAbsError: number; byBand: Record<"<1000"|"1000-1290"|"1300+", { count; meanError; meanAbsError }> }` (error = estimate − real; band by real score); `getRealVsEstimateReport(): Promise<{ rows: { userName; testDate; real; estimate; error }[]; summary }>` — excludes guests and real scores with no estimate.

- [ ] **Step 1: Write failing test** for `summarizeErrors` with pairs `(1200,1250)`, `(1400,1380)`, `(950,1000)` → meanError 26.67±0.01, meanAbsError 40, bands each count 1.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement (admin-guarded like existing calibration). **Step 4:** `npm test`, `npx tsc --noEmit` → PASS.
- [ ] **Step 5:** Commit `feat(admin): real vs estimate accuracy report`.

---

### Task 10: Rescore past attempts

**Files:**
- Create: `src/lib/rescore.ts`, `scripts/rescore-attempts.ts`; add `"rescore": "tsx scripts/rescore-attempts.ts"` to `package.json`
- Test: `tests/backend/rescore.test.ts`

**Interfaces:**
- Consumes: `calculateSectionScaledScore`, `calculateTotalScore`, `decideScoreKind`, `SCORE_CURVE_VERSION`.
- Produces: `recomputeAttemptScores(input: { attemptType: string; singleModuleSection: string | null; sections: { section: "RW"|"MATH"; tier: "EASY"|"HARD" | null; questions: GradableQuestion[] }[]; answers: AnswerForScoring[] }): { ok: true; rwScore: number|null; mathScore: number|null; totalScore: number|null } | { ok: false; reason: string }` — tier null or zero questions for a needed section → `{ ok:false }`; total only when both sections present (FULL_MOCK / CUSTOM_MOCK).

Script: for every `COMPLETED` attempt (ordered `completedAt` asc), gather questions per section exactly as `exam.service` does (exam modules by tier, or the custom/dynamic JSON id lists — do not re-run routing), call `recomputeAttemptScores`, compute `scoreKind` with `hasEarlierCompletedOnSameExam` from attempts already processed for that (userId, examId). Default dry-run prints `id | type | old rw/math/total → new | kind | reason` and a summary (processed, changed, skipped, mean total shift). `--apply` writes `rwScore, mathScore, totalScore, scoreKind, scoreCurveVersion` per attempt.

- [ ] **Step 1: Write failing tests:** full mock all-correct HARD/HARD → 800/800/1600; single-module RW 27/27 HARD → rw 800, math null, total null; missing tier → `ok:false` with reason containing "tier"; no questions → `ok:false`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement lib + script. **Step 4:** `npm test` PASS; `npm run rescore` (dry-run) prints summary.
- [ ] **Step 5:** Commit `feat(scripts): rescore completed attempts with new curve`. Then show the owner the dry-run summary and **ask before `npm run rescore -- --apply`**.

---

### Task 11: Final verification

- [ ] `npm test` → all pass; `npx tsc --noEmit` clean; `npm run lint` clean; `npm run build` succeeds.
- [ ] Manual end-to-end in dev: one Realistic–Adaptive mock (ESTIMATE badge, dashboard estimate appears), one Fixed (PRACTICE), one Custom per level spot-check, retake of the same realistic mock (PRACTICE), add real score, admin report row appears. Confirm a realistic-mock question id never appears in a practice drill (query `UserAnswer` of a drill session vs `moduleId`).
