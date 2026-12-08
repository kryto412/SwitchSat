# SwitchPrep SAT: progress

## Links

| What | Link |
|---|---|
| Live site (production) | https://switchprep-sat.vercel.app |
| GitHub repository | https://github.com/kryto412/SwitchSat |
| Open pull request (this work) | https://github.com/kryto412/SwitchSat/pull/1 |
| Vercel project | `switchprep-sat` on [vercel.com](https://vercel.com/dashboard) (deployed with the Vercel CLI; not connected to GitHub) |
| Local dev server | http://localhost:3000 (`npm run dev`) |
| Link preview image | https://switchprep-sat.vercel.app/brand/og |
| Favicon / Apple icon | `/brand/icon` · `/brand/apple-icon` |

### Pages

| Page | Path | Who |
|---|---|---|
| Home (landing) | `/` | Everyone; signed-in users go to `/dashboard` |
| Sign in / Create account | `/login` · `/register` | Everyone |
| Forgot / reset password | `/forgot-password` · `/reset-password` | Everyone |
| Dashboard | `/dashboard` | Signed in |
| Practice hub | `/practice` | Signed in |
| Practice session / review | `/practice/session/[sessionId]` · `/practice/session/[sessionId]/review` | Signed in |
| Exam (Bluebook player) | `/exam/[attemptId]` | Signed in |
| Results | `/results/[attemptId]` | Signed in |
| Mistake bank | `/mistakes` | Signed in |
| Admin: question bank, import, attempts, analytics, calibration, feedback, users, audit logs | `/admin`, `/admin/import`, `/admin/attempts`, `/admin/analytics`, `/admin/calibration`, `/admin/feedback`, `/admin/users`, `/admin/audit-logs` | Admins, **only from the host device**; the portal path is set by `NEXT_PUBLIC_ADMIN_PATH` |

## API

Access: **Public** = no sign-in · **User** = signed in · **Admin** = admin role, host device only.

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/health` | Public | Health check |
| GET, POST | `/api/auth/[...nextauth]` | Public | NextAuth sign-in, sign-out and session |
| POST | `/api/auth/register` | Public | Create an account (rate-limited) |
| POST | `/api/auth/guest` | Public | Create a guest account (rate-limited) |
| POST | `/api/auth/forgot-password` | Public | Email a password-reset link |
| POST | `/api/auth/reset-password` | Public | Set a new password with a reset token |
| GET | `/api/auth/providers-info` | Public | Which sign-in providers are on |
| GET | `/api/auth/providers-status` | Public | Provider configuration status |
| POST | `/api/feedback` | Public | **New.** Send a problem report or idea (5 per 10 min per user/IP) |
| GET | `/api/exams` | User | List mock exams |
| POST | `/api/attempts` | User | Start a mock exam attempt |
| POST | `/api/attempts/custom` | User | Start a custom mock |
| GET, PATCH | `/api/attempts/[attemptId]` | User | Read or update an attempt |
| PUT, PATCH | `/api/attempts/[attemptId]/answer` | User | Save an answer |
| PATCH | `/api/attempts/[attemptId]/focus` | User | Record focus loss (strict mode) |
| POST | `/api/attempts/[attemptId]/submit-module` | User | Submit a module (adaptive routing) |
| POST | `/api/attempts/[attemptId]/resume-from-break` | User | End the break, start Math |
| GET | `/api/results/[attemptId]` | User | Scored results for an attempt |
| GET | `/api/analytics` | User | Dashboard analytics |
| GET | `/api/mistakes` | User | Missed questions |
| GET, POST | `/api/real-scores` | User | Real SAT scores the student entered |
| GET, POST | `/api/practice` | User | Practice options / start practice |
| GET | `/api/practice/counts` | User | Question counts for the practice filters |
| POST | `/api/practice/start-drill` | User | Start a topic drill |
| POST | `/api/practice/start-module` | User | Start a single timed module |
| GET, PATCH | `/api/practice/session/[sessionId]` | User | Read or update a practice session |
| PUT, PATCH | `/api/practice/session/[sessionId]/answer` | User | Save a practice answer |
| POST | `/api/practice/session/[sessionId]/submit` | User | Submit a practice session |
| GET | `/api/practice/session/[sessionId]/review` | User | Review a finished session |
| GET, POST, PATCH, DELETE | `/api/admin/questions` | Admin | Question bank CRUD |
| POST | `/api/admin/questions/bulk` | Admin | Bulk question actions |
| GET, POST, PATCH | `/api/admin/exams` | Admin | Manage exams and modules |
| POST | `/api/admin/import/validate` | Admin | Dry-run a question import |
| POST | `/api/admin/import/commit` | Admin | Commit a question import |
| GET | `/api/admin/import/jobs` | Admin | Import history |
| POST | `/api/admin/import/[jobId]/rollback` | Admin | Roll back an import |
| POST | `/api/admin/upload` | Admin | Upload a diagram image |
| GET | `/api/admin/users` | Admin | List users |
| PATCH | `/api/admin/users/[userId]` | Admin | Pro override, role, ban, quota |
| GET | `/api/admin/analytics` | Admin | Platform analytics |
| GET | `/api/admin/attempts` | Admin | Attempt monitor |
| GET | `/api/admin/calibration` | Admin | Item calibration data |
| GET | `/api/admin/audit-logs` | Admin | Admin audit log |
| GET | `/api/admin/feedback` | Admin | **New.** List reports (filter by status and type) |
| PATCH | `/api/admin/feedback/[id]` | Admin | **New.** Set a report to New, Reviewed or Done |
| GET | `/brand/icon` · `/brand/apple-icon` · `/brand/og` | Public | **New.** Favicon, Apple icon and link preview image |

Environment variable **names** are documented in `.env.example`. Keys and secrets are never written in this file.

---

## Status (2026-12-02)

- **Branch:** `dark-stage-theme`, pushed; PR #1 open into `main`, not merged.
- **Tests:** 20 files / 142 tests pass (`npm test`). Typecheck clean (`npx tsc --noEmit`).
- **Deployed to Vercel production** on 2026-12-02 from branch `dark-stage-theme` (`vercel deploy --prod`). Production now runs this branch; `main` on GitHub does not have it until PR #1 is merged.

### Database

- `Feedback` table created in production Neon on 2026-12-02 with `npx prisma db push` (owner approved; additive, no data touched).
- Read-only check afterwards: the live database matches the Prisma schema exactly.
- Every write to the production database needs the owner's explicit OK.

## Changes on 2026-12-02 (PR #1)

1. **Dark "product stage" redesign.** Landing page rebuilt after a premium product banner: black stage with a spotlight, a tilted metal-framed exam tablet, a white wordmark. The whole app follows: black backgrounds, smoked panels, white primary buttons with black text, zinc greys, toned-down status colours, recoloured charts, readable highlighter colours.
2. **Local dev fix.** `app/icon.tsx` and the other image files broke `next dev` because the folder name contains an apostrophe (a Next.js loader bug). The images now come from plain routes under `/brand/*`.
3. **New logo.** The owner's split-circle "S" mark, redrawn as an SVG (`src/components/SwitchPrepLogo.tsx`) and used in the navbar, landing page, auth pages, favicon and Apple icon.
4. **New link preview image** (`/brand/og`) in the dark style with the logo.
5. **Polish (unslop).** Removed gradient text, the unverified ® mark, tracked all-caps labels, looping float and tilt animations, hover growth and `transition-all`. Radii snapped to 12/16 px. Plainer hero copy.
6. **Liquid Glass (glisse).** Used where something sits behind the glass: the floating app navbar, the hero's predicted-score badge, and the Report form. Glisse filled buttons use the site's white-on-black style.
7. **Sentence case** for about 230 headings, buttons and labels; proper nouns and official College Board names kept.
8. **Report button.** On every page except timed tests. Users choose Problem or Idea, pick a category, describe it, and optionally leave an email if signed out. Saved to the new `Feedback` table and managed at `/admin/feedback`.

## Changes on 2026-12-02 (branch `theme-modes`)

1. **Neon logo.** New mark from the owner's reference: an "S" drawn as a bent toggle switch, knob ring at the bottom, arrow shooting up-right, violet → blue → cyan gradient. Wordmark "Switch" + violet "Prep" + cyan "SAT" tag. Used in the navbar, landing page, auth pages, favicon, Apple icon and link preview (`src/components/SwitchPrepLogo.tsx`, `src/lib/brand-image.tsx`).
2. **Colour themes.** System, Dark (default), Light, Neon blue and Violet, picked from a menu in the navbar and the landing header. The choice is saved in the browser (`localStorage` key `sp-theme`) and applied before the page paints, so there is no flash. System follows the device's light/dark setting live.
   - How it works: Tailwind's `white`, `black`, `zinc` and the light status shades read CSS variables (`tailwind.config.ts`), and each mode sets them in `globals.css` under `[data-mode=...]` on `<html>`. Code in `src/lib/theme.ts` and `src/components/ThemeSwitcher.tsx`.
   - The hero tablet stays dark in every theme; the logo glows in Neon and Violet; charts, the exam progress stripe and the stage lighting follow the theme; highlighter text is always dark on its pastel colours.

3. **Deployed** to production (https://switchprep-sat.vercel.app) on 2026-12-02 from branch `theme-modes`, before PR #2 was merged. No database changes.

4. **Fixes after the deploy.**
   - The Problem/Idea switch in the Report form showed its highlight in the wrong place. It was stretched to full width, and glisse places the highlight on a fixed grid. Fixed there and in the admin feedback list.
   - The theme picker used the browser's plain dropdown. It is now a glass menu with an icon button, colour swatches and a check on the current mode.
   - The browser tab kept showing the old logo from cache. The icon URLs are now versioned, and `/favicon.ico` serves the new icon.
   - Reworded leftover Title Case buttons, exclamation marks and "DSAT" jargon.
   - The phone nav row no longer shows a scrollbar line.

5. **Logo follows the mode; navy Light mode.**
   - The mark's gradient, "Prep" and the "SAT" tag now take each mode's colours: silver in Dark, navy in Light, cyan in Neon blue and purple in Violet. They are set by `--logo-a/b/c` and `--logo-accent` in `globals.css`. The favicon and link preview keep the violet → cyan brand gradient.
   - Light mode is now a white page with dark-navy text and navy buttons, built on a navy-tinted grey scale.
   - Dashboard fixes: the greeting falls back to "Welcome back" when there is no name and otherwise uses the first name. Removed a stray dash ("realistic – adaptive"). Domain mastery shows a hint when it is empty.

6. **System theme removed; real-score form checks.**
   - The theme menu now offers Dark, Light, Neon blue and Violet. Anyone who had System saved gets Dark.
   - The "Took the real SAT?" form now accepts each section only as a number from 200 to 800 ending in 0. Bad values show a message under the field. The total shows only when both sections are valid, so it can't go above 1600, and Save stays off until then. The server already rejected these values.

## Changes on 2026-12-02 (branch `glass-everything`)

1. **Liquid Glass on every control (glisse).** Panels are glisse `Glass`. Buttons, inputs and checkboxes are glisse components (about 75). Pill links use a new `GlassLink` (`src/components/ui/GlassLink.tsx`), which gives a Next.js link glisse's button look. Native dropdowns became `Combobox` (admin pages, results domain filter). Tab-like switches became `SegmentedControl` (practice section and type, results filters, admin analytics). Textareas and the date field use a matching `.glass-field` style, since glisse has none.
2. **Fixes found while checking.** Dashboard score form fields now line up. Segment labels no longer wrap and fit on phones (`.seg-wide` in `globals.css` widens glisse's fixed 84px segments). The Report form's footer only mentions "the problem" on the Problem tab. An admin textarea had white background with white text in Dark mode.
3. **Left as they were, on purpose:** the exam player and the timed practice runner (they copy Bluebook) and the coloured question-number tiles on the practice review page.
4. Checked in the browser: dashboard, practice (all three modes), mistakes, register and the Report form, in Dark, Light, Neon and Violet, desktop and phone. Admin pages were not checked in the browser (the test account is not an admin).

## Open items

- Merge PR #1 so `main` matches what is deployed. (Done.)
- Merge PR #2 so `main` matches production again. (Done.)
- Click through the admin pages after the glass change, signed in as an admin.
- Theme modes: check the exam player, results page and admin pages in Light mode with real data.
- Visually check the dashboard with data, the results page and the exam player in the dark theme.
- Text built from code values (for example "0 Questions") and labels stored in the database still use Title Case.
- `memory.md` §7 lists older open items (ESLint config, manual end-to-end pass of realistic mocks).

## 2026-12-05: Broken November 2026 questions
- Cause found: the PDF importer treated the word "A" (as in "A student…") as answer choice A, so the passage and question ended up inside choice A. Done.
- Wrote `scripts/repair-exam-splits.ts` (dry run by default, backup before `--apply`, IDs and answers unchanged) with `src/lib/exam-repair.ts`, `src/lib/exam-pdf-parse.ts` and tests (150 passing). Dry run proposes fixes for the broken questions in Forms A-D. Done.
- Database not yet changed; waiting for the owner's OK. Partly done.
- Found separately: about 1,200 published question-bank math questions have blank answer choices (equations lost on import), including some in SwitchPrep realistic mocks. Not fixed.

**Next:** apply the repair after OK and check the question in the browser; decide how to handle the blank math questions; do not re-run `import-exam-pdfs.ts` (it deletes and recreates the questions).
- Dry run finished: 60 questions to fix (broken splits, page headings stuck to text, two misread answer keys in Form C: Math M1 Q12 and Q13). All other stored answers match the PDF keys. Added a warning to `import-exam-pdfs.ts`. Done.

**Next:** run `npx tsx scripts/repair-exam-splits.ts --apply` after the owner's OK, verify in the browser, then commit.
- Applied the repair to the live database after the owner's OK: 60 questions updated; backup in `nov2026-split-backup-2026-12-04T22-15-11-740Z.json` (do not commit). Re-run proposes 0 changes, no NOV question is flagged, all 392 answers match the PDF keys. Rendering checked through `MathMarkdown`, not clicked through in the browser. Done.

**Next:** commit the repair code (not yet committed); fix the blank-choice math questions in the question bank and realistic mocks; fix garbled equations and flattened tables in the November forms.

## 2026-12-05: Blank math questions (investigation only)
- Cause: in the question bank PDF exports, numbers and equations are drawn as vector shapes, not text, so the text importers dropped them. Checked by rendering the page of question 12255364. Done.
- Scale: 1,637 of 2,095 unique math questions in the two PDFs draw math this way; 377 math questions also have images that were never imported. In the database 1,225 math multiple-choice questions have blank choices (1,088 bank, 137 across the five realistic mocks), none answered by users yet; typed-answer math prompts are affected too. Done.
- Feasibility: the glyph shapes repeat heavily (a coarse signature gives about 300 shapes; about 160 cover 99.5% in a 650-page sample; collisions not yet checked). Done.
- No code or database changes.

**Next:** owner picks a repair: page-crop images, decoding shapes into text math, or hiding the broken questions meanwhile.
- Mapped database rows to PDF questions by contentHash (over 99% matched). Damaged math: 1,694 of 1,783 bank rows and 319 of 330 realistic-mock rows (shape-drawn math, missing figures or blank choices). Reading and Writing: 1 row. Done.
- 83 typed-answer rows have a letter as the answer key (for example "A" where the PDF answer is drawn as shapes), so they are graded wrong; none answered yet. Done.
- Hiding check: practice only serves status PUBLISHED bank rows; students cannot start unpublished exams.

**Next:** owner's OK to hide (unpublish the 5 SP-MOCK exams, set damaged bank math rows to DRAFT, with backup); then repair by page-crop images and republish. The November repair code is still uncommitted.
- Hid the damaged math after the owner's OK (live database): 1,697 bank math questions set to DRAFT and the 5 SP-MOCK exams unpublished. Nothing deleted; undo list in `hide-math-backup-2026-12-04T23-18-58-732Z.json` (do not commit). 86 bank math questions stay visible (spot-checked intact). One in-progress SP-MOCK-01 attempt is affected until republished. Checked the signed-out practice page locally; signed-in mock list not checked. Done.

**Next:** repair hidden questions (page-crop images recommended), then republish; commit the November repair code.

## 2026-12-05: Math repair with images cut from the PDF
- Checked the old images in public/uploads/math: some include the rationale (shows the answer) and they are live. Done.
- scripts/crop-math-images.py + compress-math-images.mjs: 2095 answer-free question images and 2095 explanation images in public/uploads/math-q (80 MB), leak check passed on all. Sample sheet checked. Done.
- MathMarkdown shows an image line (own uploads only); mistakes list shows a short note instead. Checked locally light/dark and phone width with a temporary page (removed). tsc clean, 155 tests pass. Done.
- scripts/apply-math-images.ts dry run: 2024 rows to repair, 13 typed rows become multiple choice, 179 answer keys change (comma lists were graded as one string; defaulted letters), 70 derived typed keys checked by eye, 0 unresolved, 3 hand-written mock rows left as they are. Nothing written to the database. Done.
- Not checked: the signed-in exam player with a repaired question (needs the database write).

**Next:** after the owner's OK: commit on a branch, remove public/uploads/math, deploy, run --apply, test in the exam player, run --publish.
- Added guards to apply-math-images.ts: every multiple-choice key must match the PDF, and publishing refuses any unrepaired bank or mock row. Dry run again: 2024 updates, 0 unresolved; the 99 comma-to-pipe keys looked right. Done.

## 2026-12-06: Math repair published to the server (questions still hidden)
- Branch math-image-repair, PR 4 opened; old public/uploads/math removed. Done.
- Deployed to Vercel production (first two attempts failed with "fetch failed", third worked). All 4048 new image links return 200 image/png; old image link returns 404. Done.
- Ran `apply-math-images.ts --apply` on the live database: 2024 questions repaired, backup `math-image-backup-2026-12-06T10-56-42-868Z.json` (do not commit). Re-run shows 0 changes. Questions and SP-MOCK exams are still hidden. Done.
- Fixed the script so a repaired multiple-choice row keeps its confirmed key on re-run (needed for --publish); not yet deployed (script only). Done.
- Not done: click through exam player, practice, review, results and mistakes with a repaired question (needs admin sign-in).

**Next:** sign in as admin in the preview pane, click through, then `--publish`; ask the owner to merge PR 4; optional dry-run rescore of past attempts.

## 2026-12-06: December 2026 question books (English and Math)
- Read both PDFs (292 English, 282 Math, each in 3 layouts; used layout 1). Correct answer = green box; cross-checked against layout 2: all 558 choice and typed answers agree (16 stacked-fraction answers only had their top number compared). Done.
- Questions with graphs, tables, stacked fractions or labels (216) are PNG crops in public/uploads/dec with the green box repainted (no green pixels left); the other 358 are text with real superscripts rebuilt as KaTeX. Done.
- Wrote scripts/extract-december-pdfs.py, check-december-answers.py, import-december.ts, src/lib/december.ts, a practice-page tab, 8 tests (163 pass). Done.
- Ran `import-december.ts --apply` on the live database: 574 new bank questions as DRAFT (hidden), plus exam DEC-2026-1 (unpublished) with 147 copies in 6 adaptive modules. Nothing existing changed. Undo file `december-import-undo-2026-12-06T11-50-25-626Z.json` (do not commit). Done.
- Difficulty is an estimate (thirds by length; the books carry none); explanations say only the correct answer (the books have none); skills are guessed from wording. Mock is not counted as a score estimate.
- Not done: commit, deploy (the new images are not live yet), check as admin, publish.

**Next:** with the owner's OK: commit and deploy, check the mock and sample bank questions as admin, then `import-december.ts --publish`.
- Committed on branch december-2026 (stacked on math-image-repair, no PR yet) and deployed to Vercel production. All 216 December images return 200. Done.
- Not done: check the mock and sample bank questions as admin; `import-december.ts --publish`; PRs 4 and december-2026 unmerged.

## 2026-12-07: Google search
- Checked the live site: robots.txt allows public pages, home page has title/description/OG tags, no noindex. Done.
- Added public/sitemap.xml (home, register, login) and a Sitemap line in robots.txt; tsc clean, 163 tests pass; committed on december-2026 and deployed; sitemap returns 200. Done.
- Opened Google Search Console in the browser pane: it needs the owner's Google sign-in. Partly done.

**Next:** owner signs in to Google in the browser pane; then add the property, put the verification tag in layout.tsx, deploy, verify, submit the sitemap and request indexing.
- Added an IndexNow key file in public/, deployed, and submitted home/register/login to IndexNow and Yandex: both answered 202 (accepted). Covers Bing, Yandex, Seznam, Naver; Google does not use IndexNow. Done.
- Google Search Console still needs the owner's Google sign-in (passwords can't be entered for them). Partly done.

**Next:** owner signs in to Google in the browser pane; then add property, verification tag, deploy, verify, submit sitemap, request indexing.
- Added the Google verification meta tag (layout.tsx) and the verification file public/google0c49185e1f1eec43.html; tsc clean, 163 tests pass; deployed. Both are live (file 200, tag in home page HTML). The owner's first Verify click ran before the deploy finished. Done.

**Next:** owner clicks Verify again in Search Console, submits sitemap.xml, requests indexing for the home page.
- Owner reports Search Console verification, sitemap submission and indexing request done (not checked by me). Done.

**Next:** check in a week that "SwitchPrep SAT" shows up in Google; still pending from earlier: admin click-through and publish of the math repair and the December import, merge PR 4 and december-2026.
- Set the BUG_AGENT_KEY secret (matches .env.local), merged PR 5 into main (1513e48). Done.
- First manual run succeeded (all steps green); issue 6 created; `node scripts/bug-agent.mjs latest` decrypted the report: only finding is missing security headers. AI review skipped (no OPENROUTER_API_KEY yet). Done.

**Next:** owner adds OPENROUTER_API_KEY; then fix the security headers in next.config.ts; owner picks features from the list.

## 2026-12-07: Security headers (bug agent finding)
- Added nosniff, X-Frame-Options SAMEORIGIN, CSP frame-ancestors 'self' and Referrer-Policy in next.config.ts on branch security-headers. Done.
- tsc 0 errors, build OK, 146 tests pass; local dev server sends all four headers on /, /login, /api/health, /brand/icon; home renders, no console errors. Done.
- Committed and opened PR 7 to main. Not deployed: production runs the unmerged december-2026 branch, so deploying from main would remove the December work. Partly done.

**Next:** with the owner's OK, cherry-pick the fix onto december-2026, deploy with the Vercel CLI, and confirm the headers on the live site (the bug agent's next run should show 0 findings).
- Cherry-picked the fix onto december-2026 (d71ee44, pushed); tsc 0 errors, build OK, 164 tests pass. Deployed with the Vercel CLI to production (dpl_637oo3FFE1hRKNPas5U6qevroZRE, Ready, aliased to switchprep-sat.vercel.app). Done.
- Live check: /, /login, /api/health send all four headers; December image, Google verification file and sitemap still 200. Bug agent run 47798665315: no problems found; issue 6 updated. Done.

**Next:** owner adds OPENROUTER_API_KEY to turn on the AI review; merge PR 7 (and later december-2026) into main; owner picks features from the list.

## 2026-12-07: Bug agent (free models) + feature ideas
- Branch bug-agent (from main): added .github/workflows/bug-agent.yml (every 6 h + manual) and scripts/bug-agent.mjs. It runs the type check, unit tests, live-site checks (pages, sitemap, assets, 404s, security headers) and an AI code review with free OpenRouter models from allowed open makers only (no Claude, Gemini, Gemma or "stealth" models). Done.
- Repo is public, so the full report is AES-encrypted as a run artifact; the "bug-agent" issue shows only counts. `node scripts/bug-agent.mjs latest` decrypts the newest report. Done.
- Tested locally: tsc 0 errors, 146 tests pass, agent run + decrypt work; first real finding: missing security headers. Done.
- Setting the BUG_AGENT_KEY / OPENROUTER_API_KEY secrets was blocked for me; owner must run them. Not committed or pushed yet. Partly done.
- Researched similar SAT sites and listed feature ideas for the owner to pick. Done.

**Next:** owner sets the two secrets; commit, push, PR to main (schedules only run from main); trigger one manual run; owner picks features.
- Committed f55c8b1 on bug-agent. Push refused: the gh login lacks the `workflow` scope. Failed.

**Next:** owner runs `gh auth refresh -h github.com -s workflow`; then push bug-agent and open the PR to main.
- Owner added the `workflow` scope; pushed bug-agent and opened PR 5 to main. Repo secrets BUG_AGENT_KEY and OPENROUTER_API_KEY are not set yet. Done.

**Next:** owner sets both secrets and merges PR 5; then run the workflow by hand once and read the report with `node scripts/bug-agent.mjs latest`.

## 2026-12-08: Why the site isn't on Google yet
- Owner searched "switchprep sat" and Google showed other sites. Checked live site: 200, no noindex, robots.txt allows /, sitemap lists 3 URLs, title "SwitchPrep SAT", description and Google verification tag present. Nothing blocks indexing. Done.
- Cause: sitemap and indexing request were sent on 2026-12-07 (about 1 day ago); new sites usually take days to a few weeks, and Google doesn't know the brand yet, so it corrects "switchprep" to "switch prep". Done.

**Next:** owner checks Search Console > URL Inspection for the home page; optional: canonical tag, structured data (site name), more text on the home page, a custom domain.

## 2026-12-08: Canonical link + site-name structured data
- Added to src/app/page.tsx (home only): canonical "/" and WebSite JSON-LD with name "SwitchPrep" (alternate "SwitchPrep SAT", "Switch Prep SAT"). Done.
- tsc 0 errors; lint skipped (not set up); `npm run build` failed at prisma generate (EPERM: Windows lock on the Prisma engine DLL, unrelated to the change); `next build` alone passed; 164 tests pass. Partly done.
- Local dev server: home has the canonical link and JSON-LD, /login unchanged, no console errors. Done.
- Commit, push and production deploy were blocked by the permission check; nothing committed. Failed.

**Next:** with the owner's OK, commit on december-2026, push, deploy with the Vercel CLI, check the live home page, then test it in Google's Rich Results Test.

## 2026-12-08: December 2026 + math repair published, main updated
- December parse fixes (question lines, grammar prompts, underlined/figure questions as images, answer-free crops, notes goal on its own line) committed as 07f30cd and pushed. Done.
- Re-imported December after a clean reset: 574 bank questions + DEC-2026-1 mock (147 questions); undo file december-import-undo-2026-12-08T05-02-41-347Z.json. Done.
- All 233 /uploads/dec images return 200 on production. Done.
- Published: math repair (1697 questions + 5 SP-MOCK exams; 3 unmapped rows left hidden) and December (574 bank questions + 1 exam). Done.
- PR 8 (december-2026 → main) merged; main now matches production. PR 4 shows merged, PR 7 closed as included. Done.
- Verify: tsc PASS (0), lint skipped (not set up), build PASS (0), tests PASS (164). Done.
- Another session's uncommitted home-page SEO edits (canonical + site-name JSON-LD) left uncommitted for the owner's OK. Partly done.

**Next:** owner checks the December mock and repaired math while signed in; decide whether to rescore past attempts affected by the 179 math key changes; OK the home-page SEO commit + deploy.
- Owner OK'd: committed 77071d4 on december-2026, pushed, deployed with the Vercel CLI (Ready, aliased to switchprep-sat.vercel.app). Live home page has the canonical link and the WebSite JSON-LD; /login unchanged; security headers, sitemap, Google file and /api/health still 200. Done.

**Next:** owner runs Google's Rich Results Test on the home page and clicks Request indexing again in Search Console; check Google again in about a week.

## 2026-12-08: Home-page SEO deployed
- Commit 77071d4 (canonical link + WebSite JSON-LD "SwitchPrep") deployed to production with the Vercel CLI. Done.
- Live check: home has the canonical link and JSON-LD, no console errors; /, /login, /register, sitemap, Google verification file and a December image return 200; /login has no canonical. Done.

**Next:** owner tests the home page in Google's Rich Results Test and requests indexing again in Search Console.

## 2026-12-08: Google checks
- Rich Results Test: home crawled successfully; "No items detected" (expected, WebSite isn't a rich-result type). Done.
- Schema.org validator: WebSite name "SwitchPrep", 0 errors, 0 warnings. Done.
- Search Console URL Inspection: home page "URL is on Google / Page is indexed". Request indexing refused: daily quota exceeded. Partly done.

**Next:** optionally request indexing again tomorrow; Google updates the site name on its next crawl.

## 2026-12-08 — Site audit (UI, a11y, performance)
- Done: Loaded web-design-guidelines skill; scanned all 22 pages + components for anti-patterns.
- Done: UI/a11y findings ranked (no code changed).
- Partly done: Performance — source-level review only; bundle sizes not measured.
- Failed: Local `next build` fails with `Invariant: no direct app page entry found for /_not-found` (also with clean .next); `npm run build` also hit a locked Prisma DLL (EPERM).
**Next:** owner picks fixes from the audit; investigate local build failure (likely apostrophe in folder path).

## 2026-12-08: More flexible custom mocks (branch flexible-mocks)
- Custom mock options: sections (both / R&W / Math), length (full / half), timing (standard / 1.5x / none), skill areas. Done.
- Live DB: added one nullable column TestAttempt.customOptionsJson (prisma db push). Done.
- Verify: tsc PASS, lint skipped (not set up), build PASS, tests PASS (168). Done.
- Clicked through as a local guest (Math, half, no timer, Algebra) to the results page; phone + dark for the option panel; guest and its attempt deleted. 1.5x and Reading & Writing-only covered by tests only. Done.
- Not committed or deployed. Partly done.

**Next:** owner OKs commit + deploy. Seen but not changed: results score card text is hard to read in light theme; exam setup screen preselects Strict even if Flexible was chosen.

## 2026-12-08: Flexible mocks deployed
- Commit 6398166 deployed to production with the Vercel CLI. Done.
- Live check: pages and health return 200, custom mock API returns 401 signed out, practice bundle contains the new options. Done.
- A real custom mock has not been run on production. Partly done.

**Next:** run one custom mock on the live site (start, submit both modules).
