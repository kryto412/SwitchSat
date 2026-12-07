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
