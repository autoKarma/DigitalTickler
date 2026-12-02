# Project Status

> Update this file at the end of every part (see CLAUDE.md §7).

## Current position
- **Phase:** 2 — Domain core
- **Branch:** `phase-02-domain-core`
- **State:** 2.1 done. Phase 1 was merged into `main` (autoKarma/DigitalTickler#2).

## Next up
**Phase 2, Part 2.2 — Tab engine and the Days+Seasons mode**, continuing on `phase-02-domain-core`. Ask the user first whether the optional Jan–Dec tabs are on or off by default (see Open questions). Still unverified from Phase 1: the `pr-comment` job's first run and the first Pages deploy (see the 1.2 and 1.3 notes).

## Deferred design decisions (D-045)
- ⏸ **Tab divider look:** provisional. Ask the user how to tweak it, with concrete options, before 7.1 (Card box view), or earlier if dividers appear in a user-facing part.
- ⏸ **This-week icon:** it must clearly differ when empty and when it holds a few cards. Ask with mock-ups before building it in 3.1.

## Open questions for the user
- **Jan–Dec tabs default (for 2.2):** WL 6.5 says the box "could have" each month's tab. `Settings.showMonthTabs` is provisionally `false`. Ask before building the tab engine.

## Part checklist

### Phase 0 — Project plan
- [x] 0.1 Plan, working rules, status docs — 2026-12-02

### Phase 1 — Foundation
- [x] 1.1 Project scaffold — 2026-12-02
- [x] 1.2 Continuous integration and E2E harness — 2026-12-02
- [x] 1.3 PWA and hosting — 2026-12-02
- [x] 1.4 Design system and style guide ✋ — 2026-12-02 (approved by the user; two design items deferred, D-045)

### Phase 2 — Domain core
- [x] 2.1 Data model — 2026-12-02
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

### 2026-12-02 — Part 2.1
- **Where:** `src/domain/model/`, one file per entity, re-exported from `@domain/model` (`index.ts`). 124 domain tests; `domain/model` coverage is 99.5%.
- **Entities:** `Card` (+ `TextBlock`/`ChecklistItem` details), `Category`, `Tab` (shape only; the concrete tabs come from 2.2), `RecurrenceRule` (shape and validation only; the date engine is 2.3), `Routine`, `Zone` (+ `ZoneTask`), `CompletionRecord`, `Settings` (with `SCHEMA_VERSION = 1`), and the `MetricsSettings`/`MetricsOverride` pair with `resolveMetricsSettings`.
- **Dates:** `LocalDate` (`YYYY-MM-DD`, D-046). `toLocalDate(instant)` uses the local calendar day; `compareLocalDates`, `isLeapYear`, `daysInMonth` are there for 2.2–2.4.
- **Factories** take a `ModelContext` (`clock`, `newId`; D-051): `createCard`, `textBlock`, `checklistItem`, `defaultCategories`, `createCustomCategory`, `createRoutine`, `createZone`, `zoneTask`, `createCompletion`, `defaultSettings`. `touch(entity, clock)` bumps `updatedAt`.
- **Validation** returns problem lists (D-047): `finishProblems`/`canFinish`/`finishCard` (the WL rules for finishing a card), plus integrity checks `cardProblems`, `categoryProblems`, `recurrenceProblems`, `routineProblems`, `zoneProblems`, `completionProblems`, `settingsProblems`, `metricsOverrideProblems`. A category's behavior comes from `kindOf(categoryId, categories)`.
- **Card lifecycle** (D-048): `draft` → `active` → `done`/`archived`; daily and recurring outcomes are `CompletionRecord`s.
- **UI tokens:** category/tab-color ids now come from the domain; `neutrals` moved to `src/ui/tokens/neutrals.ts` (D-050). No visible change (E2E green).
- **For 2.2:** define the concrete `TabId`s per mode, and use `Settings.weekStartsOn` and `showMonthTabs`. `Tab.abbreviation` is there for the project-card subtask labels.

### 2026-12-02 — Part 1.4 (approved)
- **Tokens:**
  - `src/ui/tokens/tokens.ts` holds spacing, type, radius, shadow, motion and card geometry.
  - `palette.ts` holds the default pastels and neutrals.
  - `color.ts` has pure color math: hex, HSL, adjust and WCAG contrast.
- **Theme:**
  - `src/ui/theme/theme.ts`: `createTheme(settings)` turns settings into swatches. `themeCssVars` turns the theme into CSS variables. `swatchVars` sets the local `--swatch-*` variables.
  - `ThemeProvider` sets the variables on `<html>`. `useTheme()` is in `useTheme.ts`.
  - When Settings arrives (Phase 7), pass its colors and handwriting flag as `ThemeProvider settings`.
- **Review round 1 (user feedback):** the user kept the colors. Since then, the tab stack runs back to front, the selected tab is raised and outlined (D-042), the card box is a 45° miniature of the user's box (D-041), the icon was redrawn to match (D-043), and the toast is cream (D-044).
- **Components:** `IndexCard` (`fill` for 2–3 slot cards), `TabDivider`, `MiniCard` (`underneath` stacks), `MiniCardBox` (`sections` front to back; geometry in `layout.ts`), `CardSlotGrid`/`CardSlot`, `Button`, `Toast`/`ToastRegion`, and icons. They are purely presentational and take colors from the theme by category id.
- **Motion:** `src/ui/motion/`, covering `MotionCard` (`state` resting, lifted or filed, `fileTo`, `layoutId` for miniaturize) and the presets. Reduced motion is respected (D-038).
- **Style guide:** at `#/styleguide`, lazy-loaded from `src/features/styleguide/`. The home placeholder links to it. The metrics strip shown there is a stand-in. Build the real one in 4.2 inside the `IndexCard` `metrics` slot.
- **Install look:** colors and the icon now come from the tokens (D-037). `npm run icons` was re-run.
- **E2E:** `e2e/styleguide.spec.ts` checks the sections, the absence of sideways scrolling, the 3×5 ratio, the card color, the bundled handwritten font, the motion demo and reduced motion. Screenshots: `styleguide`, `styleguide-handwritten` and `styleguide-motion-lifted` for both projects.

### 2026-12-02 — Part 1.3
- `vite-plugin-pwa` 2.0 is set up in `vite.config.ts`. Manifest data, colors and the base-path helper are in `src/app/pwa-config.ts`. The service worker precaches the whole app shell, with `skipWaiting` and `clientsClaim` (D-026). Updates are silent (D-027).
- Icons: `public/icons/icon.svg` is the source; run `npm run icons` to regenerate the PNGs, and commit them.
- `index.html` uses `%APP_THEME_COLOR%`, filled in from `THEME_COLOR` by a tiny inline plugin in `vite.config.ts`. **In 1.4, point `THEME_COLOR`/`BACKGROUND_COLOR` at the design tokens and redraw the icon in the new palette.**
- `e2e/pwa.spec.ts` checks: the manifest and icons, Chromium installability (CDP `Page.getInstallabilityErrors` is empty), and offline reload. I also checked by hand that a `BASE_PATH=DigitalTickler` build served under `/DigitalTickler/` is installable and reloads offline.
- Deploy: `.github/workflows/deploy.yml` runs on pushes to `main` only, so it is **not yet exercised**. When the Phase 1 PR merges, a person must enable Pages (Settings → Pages → Source "GitHub Actions"), then check the first deploy run and https://autokarma.github.io/DigitalTickler/. Put this in the PR description.
- The service worker caches aggressively. When debugging locally, use DevTools → Application → "Update on reload", or a private window.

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
