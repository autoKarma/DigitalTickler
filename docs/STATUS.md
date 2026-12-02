# Project Status

> Update this file at the end of every part (see CLAUDE.md §7).

## Current position
- **Phase:** 1 — Foundation
- **Branch:** `phase-01-foundation`
- **State:** Parts 1.1 and 1.2 complete and pushed; CI green on the branch.

## Next up
**Part 1.3 — PWA and hosting** on the existing branch `phase-01-foundation`.

## Open questions for the user
_None right now._

## Part checklist

### Phase 0 — Project plan
- [x] 0.1 Plan, working rules, status docs — 2026-12-02

### Phase 1 — Foundation
- [x] 1.1 Project scaffold — 2026-12-02
- [x] 1.2 Continuous integration and E2E harness — 2026-12-02
- [ ] 1.3 PWA and hosting
- [ ] 1.4 Design system and style guide ✋

### Phase 2 — Domain core
- [ ] 2.1 Data model
- [ ] 2.2 Tab engine and Days+Seasons mode
- [ ] 2.3 Recurrence engine
- [ ] 2.4 Time advancement and filing rules
- [ ] 2.5 Persistence

### Phase 3 — MVP: cards and the Today view
- [ ] 3.1 App shell and first run
- [ ] 3.2 Card editor
- [ ] 3.3 Filing
- [ ] 3.4 Today view
- [ ] 3.5 Skips, rollover and catch-up UX 🎯

### Phase 4 — Metrics
- [ ] 4.1 Metrics domain
- [ ] 4.2 Metrics strip UI
- [ ] 4.3 Metrics settings

### Phase 5 — Daily cards and routines
- [ ] 5.1 Building routines
- [ ] 5.2 Routine cards on Today
- [ ] 5.3 Routine metrics

### Phase 6 — Ideas and projects
- [ ] 6.1 Idea cards
- [ ] 6.2 Project cards and live subtask cards
- [ ] 6.3 Subtask management
- [ ] 6.4 Project completion

### Phase 7 — Card box, management and settings
- [ ] 7.1 Card box view
- [ ] 7.2 Cards management
- [ ] 7.3 Settings

### Phase 8 — Zone/group creation
- [ ] 8.1 Creation chooser
- [ ] 8.2 Zone page
- [ ] 8.3 Bulk generation and review

### Phase 9 — Weekly review and nudges
- [ ] 9.1 Review trigger and selection
- [ ] 9.2 Review screen
- [ ] 9.3 "Hard to start" nudge

### Phase 10 — Additional modes
- [ ] 10.1 Classic tickler mode
- [ ] 10.2 Daily / Weekly / Monthly mode
- [ ] 10.3 Switching modes

### Phase 11 — Polish and hardening
- [ ] 11.1 Animation pass
- [ ] 11.2 Performance
- [ ] 11.3 Accessibility
- [ ] 11.4 Starter templates
- [ ] 11.5 Regression suite

## Hand-off notes (latest first)

### 2026-12-02 — Part 1.2
- Playwright 1.63.0 with projects `phone` (iPhone 14 size, touch and user agent, on Chromium; D-024) and `desktop` (Desktop Chrome). It tests the production build on port 4173. The smoke test checks the title and heading, that there are no console errors and no sideways scrolling, and saves `screenshots/<project>/home.png`. Use `captureScreen()` from `e2e/screenshot.ts` for screenshots in new E2E tests.
- `e2e/` has its own `tsconfig.e2e.json` (adds DOM types for `page.evaluate` callbacks).
- CI (`.github/workflows/ci.yml`) has three jobs: `check` (format, lint, typecheck, coverage thresholds, build), `e2e`, and `pr-comment`. The artifacts are `coverage-report`, `playwright-report` and `screenshots`.
- Verified: run 46962294627 green; deliberately broken unit + E2E test → run 46962594618 red on both jobs; revert → run 46962807159 green.
- **Not yet verified:** the `pr-comment` job only runs on a pull request, so it was skipped. It runs for the first time when the Phase 1 PR opens after 1.4. Check the comment appears then.
- `npm run check` does not include E2E (it stays fast). Before pushing, run `npm run check && npm run test:e2e`.

### 2026-12-02 — Part 1.1
- Scaffold is in place: Vite 8 + React 18 + TypeScript 6 (strict, plus `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`). Folders `src/{domain,data,state,features,ui,app}` each have a short README describing what belongs there.
- `npm run check` = format check, lint, typecheck, tests with coverage, build. It passes on a clean clone. Commands are in CLAUDE.md §10.
- Coverage thresholds from D-016 are already in `vite.config.ts` and fail the run when they're not met (verified). 1.2 only needs to run `npm run check` in CI.
- `src/domain/clock.ts` provides `Clock`, `fixedClock(...)` (with `advanceBy`/`set`) and `systemClock`. ESLint blocks `new Date()`/`Date.now()` and UI/storage imports in `src/domain` (D-020).
- Version constraints: ESLint is held at 9 (jsx-a11y) and TypeScript at 6.0 (typescript-eslint). See D-018.
- Prettier skips `*.md` so the hand-written docs keep their formatting (D-021).
- No E2E yet. Playwright, Chromium and the CI workflow arrive in 1.2. In the cloud container, use the pre-installed Playwright/Chromium and don't run `playwright install`.

### 2026-12-02 — Part 0.1
- The repo was empty. `main` was bootstrapped with one commit (README + .gitignore) so PRs have a base. That is the only direct push to `main`, ever.
- Added plan, rules, status, decisions, glossary, wish list, and PR template.
- No CI yet (arrives in 1.2), so the Phase 0 PR has no checks.
- Next session: run the start protocol, confirm the Phase 0 PR is merged, then propose 1.1.
