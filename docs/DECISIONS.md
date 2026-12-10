# Decision Log

Newest at the bottom. Format: **ID · date · part · decided by** — decision. *Why.*

---

**D-001 · 2026-12-02 · 0.1 · user** — Build an installable web app (PWA) with React + TypeScript + Vite. A native wrapper may come later.
*One codebase for phone and desktop, fast, and easy to test end-to-end with Playwright.*

**D-002 · 2026-12-02 · 0.1 · user** — Store data on-device (IndexedDB) first, with JSON export/import early. Cloud sync comes in a late phase.
*Fast, offline, and no backend to run. Sync is needed later for family features.*

**D-003 · 2026-12-02 · 0.1 · user** — Single-user first. The data model carries `ownerId`/`assigneeId` from the start; family groups and delegation come in a late phase.
*Avoids a rewrite when sharing arrives.*

**D-004 · 2026-12-02 · 0.1 · user** — MVP = Today view + basic cards (create, file, complete/skip, day rollover). Metrics, routines, zones, weekly review and polish follow.
*Gets the app into daily use as early as possible.*

**D-005 · 2026-12-02 · 0.1 · user** — The first mode is Days of the week + seasons. A generic tab engine lets the other two modes follow in Phase 10.

**D-006 · 2026-12-02 · 0.1 · user** — Seasons are meteorological, Northern Hemisphere: Spring Mar–May, Summer Jun–Aug, Fall Sep–Nov, Winter Dec–Feb.
*Whole months keep the tab logic simple.*

**D-007 · 2026-12-02 · 0.1 · user** — Each session reads STATUS, proposes the next part and its approach, and waits for the user's OK before coding.

**D-008 · 2026-12-02 · 0.1 · user** — Claude asks the user on key UX/naming/behavior choices and decides technical details alone. All decisions are logged here.

**D-009 · 2026-12-02 · 0.1 · user** — One branch per phase, named logically `phase-NN-slug`. The PR to `main` opens when the phase's last part is done. Only a person merges. The rules authorize sessions to use the phase branch instead of a session-assigned random branch.

**D-010 · 2026-12-02 · 0.1 · user** — CI gates on every PR: lint, typecheck, unit + integration tests, coverage minimum, build, Playwright E2E (phone + desktop), screenshots linked in the PR.

**D-011 · 2026-12-02 · 0.1 · user** — Tests ship in the same part as the code. Pure domain logic is written test-first.

**D-012 · 2026-12-02 · 0.1 · user** — Host on GitHub Pages, deployed from `main`.

**D-013 · 2026-12-02 · 0.1 · user** — Project docs live in the repo as Markdown (CLAUDE.md + docs/).

**D-014 · 2026-12-02 · 0.1 · user** — An early design-system part (1.4) with a style-guide page that the user approves before screens are built.

**D-015 · 2026-12-02 · 0.1 · Claude** — Tech stack: Zustand (UI state), Dexie (IndexedDB), dnd-kit (touch-friendly drag and drop), Framer Motion (animation), date-fns (dates), rrule (Google-Calendar-style recurrence), vite-plugin-pwa, Vitest + React Testing Library + fake-indexeddb, Playwright, ESLint + Prettier, npm.
*Small, well-maintained libraries that fit a fast, offline, touch-first app and are easy to test.*

**D-016 · 2026-12-02 · 0.1 · Claude** — Coverage thresholds: `src/domain` ≥ 90%, overall ≥ 75%.

**D-017 · 2026-12-02 · 0.1 · Claude** — Bootstrapped `main` with one commit (README + .gitignore) because the repo was empty and a PR needs a base branch. No other direct pushes to `main`.

**D-018 · 2026-12-02 · 1.1 · Claude** — Toolchain versions: React 18.3 (per D-015/CLAUDE.md), Vite 8, Vitest 5 with `@vitest/coverage-v8`, jsdom, React Testing Library 16 + jest-dom + user-event, TypeScript 6.0, ESLint 9 (flat config) with typescript-eslint (strict + stylistic, type-checked), eslint-plugin-react-hooks, eslint-plugin-react-refresh, eslint-plugin-jsx-a11y, eslint-config-prettier, Prettier 3.
*Latest stable releases that fit together. ESLint stays on 9 because jsx-a11y does not support ESLint 10 yet; TypeScript stays on 6.0 because typescript-eslint supports < 6.1. Revisit when those plugins catch up.*

**D-019 · 2026-12-02 · 1.1 · Claude** — Path aliases (`@app`, `@data`, `@domain`, `@features`, `@state`, `@ui`) are defined once in `tsconfig.app.json`; Vite reads them with its built-in `resolve.tsconfigPaths`, so there is no separate alias list or plugin.
*One source of truth, no extra dependency.*

**D-020 · 2026-12-02 · 1.1 · Claude** — ESLint enforces the layering rule: files in `src/domain` may not import React, Dexie, Zustand or the other app layers, and may not call `new Date()` / `Date.now()`. The only exception is `src/domain/clock.ts`, which defines `Clock`, `fixedClock` (tests) and `systemClock` (composition root only).
*Makes CLAUDE.md §9 a checked rule instead of a convention.*

**D-021 · 2026-12-02 · 1.1 · Claude** — Prettier formats code and config only; Markdown is in `.prettierignore`.
*Running Prettier on the hand-written docs rewrote large parts of the wish list. Docs keep their authored formatting.*

**D-022 · 2026-12-02 · 1.1 · Claude** — Vitest runs with `globals: true` (needed for React Testing Library's automatic cleanup); tests still import `describe`/`it`/`expect` from `vitest` explicitly for clarity.

**D-023 · 2026-12-02 · 1.2 · Claude** — Added `@playwright/test`, pinned to exactly 1.63.0.
*It matches the Chromium pre-installed in the cloud container, so E2E runs here without a browser download. Bump the pin and the container together.*

**D-024 · 2026-12-02 · 1.2 · user** — The `phone` E2E project uses the iPhone 14 profile (screen size, pixel density, touch, mobile user agent) on the Chromium engine, not WebKit. WebKit (true Safari engine) coverage is added in part 11.5.
*Only Chromium is available in the container, so phone tests can be run locally before pushing; it's also faster and steadier in CI. Trade-off: Safari-only quirks aren't caught until 11.5. The profile is a test tool only and does not ship in the app.*

**D-025 · 2026-12-02 · 1.2 · Claude** — CI design: one workflow on every branch push and on PRs to `main`, with jobs `check` → (parallel) `e2e` → `pr-comment`. `pr-comment` keeps a single comment per PR updated (found by a hidden marker) with the job results and artifact links, and runs only for same-repo PRs. Actions are pinned to major versions (`checkout@v7`, `setup-node@v7`, `upload-artifact@v7`, `github-script@v9`). Playwright retries once in CI and not locally; E2E is not part of `npm run check`, so that check stays fast.
*Matches D-010; one updated comment avoids clutter on long-running phase PRs.*

**D-026 · 2026-12-02 · 1.3 · Claude** — Added `vite-plugin-pwa` 2.0 (planned in D-015) in `generateSW` mode: it writes the manifest and a Workbox service worker that precaches the app shell, with `navigateFallback: index.html`. `skipWaiting` and `clientsClaim` are set explicitly, because plugin v2 no longer sets `clientsClaim` for `autoUpdate`, and without it the first visit is not controlled.
*`npm audit` reports moderate advisories in `glob`/`minimatch` pulled in by `workbox-build`. These are build-time only and never shipped; the only "fix" is downgrading the plugin to 1.x. Revisit when workbox updates.*

**D-027 · 2026-12-02 · 1.3 · user** — App updates install silently in the background and load on the next launch (`registerType: 'autoUpdate'`). There is no "new version available" prompt for now.
*A prompt needs UI that comes in later phases; silent updates are the least intrusive. Can revisit in 7.3 or 11.x.*

**D-028 · 2026-12-02 · 1.3 · user** — Placeholder look for install: theme color `#f7e9c6` (manila), background `#fffbf0` (card cream), and a simple index-card icon (`public/icons/icon.svg`). Home-screen short name "Tickler" (Claude's pick within the approved defaults). All of these are revisited with the design tokens in 1.4.

**D-029 · 2026-12-02 · 1.3 · Claude** — Deploy base path comes from the `BASE_PATH` env var (set to the repo name in `deploy.yml`), defaulting to `/` for dev, unit tests and E2E. The manifest uses relative `start_url`/`scope`/icon paths, so one build works at any base path. Manifest data and the base-path helper live in `src/app/pwa-config.ts` (pure, unit-tested) and `vite.config.ts` imports them; `index.html` takes its theme color from the same constant.

**D-030 · 2026-12-02 · 1.3 · Claude** — Icon PNGs (192, 512, maskable 512, apple-touch 180) are generated from the SVG by `npm run icons` (a small script using Playwright's Chromium) and committed. No new image dependency is needed.

**D-031 · 2026-12-02 · 1.3 · Claude** — The E2E installability check uses Chromium's own `Page.getInstallabilityErrors` over CDP, the same check that enables the install prompt. The offline test waits for the service worker to control the page, goes offline, reloads, and expects the app to render.

**D-032 · 2026-12-02 · 1.4 · user** — Card look: "subtle paper". Flat pastel fill with a faint paper grain, a soft shadow and slightly rounded corners.
*Feels like a real index card but stays crisp and fast.*

**D-033 · 2026-12-02 · 1.4 · user** — Handwritten font option: Patrick Hand, bundled with the app through `@fontsource/patrick-hand` (new dependency, latin subset only, about 24 kB woff2, precached for offline).
*Neat print handwriting that stays legible at small sizes. Bundling it keeps the app offline-capable with no Google Fonts request.*

**D-034 · 2026-12-02 · 1.4 · user** — The handwritten font is **off by default**. Card text uses the sans-serif font unless the user turns handwriting on. It is a theme setting (`ThemeSettings.handwriting`, CSS `--font-card`). For now, the style guide has the toggle; Settings gets it in Phase 7.

**D-035 · 2026-12-02 · 1.4 · user** — Icons are simple line icons: 24×24, 1.75 stroke, `currentColor`, drawn as inline SVG in `src/ui/icons/icons.tsx`. There is no icon library.

**D-036 · 2026-12-02 · 1.4 · Claude** — Routing uses a tiny hash router (`src/app/router.ts`, e.g. `#/styleguide`), with no router library.
*Hash routes work on GitHub Pages, offline and at any base path without server rewrites or a 404.html trick. We can revisit if real URLs become important.*
*Revisit when accounts and family groups arrive (Phase 12+).*
- **User IDs:** routing doesn't depend on them. They live in the data and sync layers (`ownerId`/`assigneeId`), never in URLs.
- **Sign-in:** check that the provider's redirect suits hash routes. The standard authorization-code + PKCE flow returns `?code=…` in the query string, which is compatible. Avoid flows that return tokens in the `#` fragment.
- **Outside links:** invite and "accept this card" links can be hash routes (e.g. `#/invite/<code>`).
- **Clean URLs:** switching is a change to `src/app/router.ts`, plus a GitHub Pages SPA fallback.

**D-037 · 2026-12-02 · 1.4 · Claude** (colors to be confirmed by the user at the 1.4 review) — Default pastels:
- Daily `#f9d5df`, Recurring `#d4e5f7`, One-time `#fffdf8`, Idea `#fbf0b9`, Project `#d6eed3`.
- Tabs: Days `#f6c4d2`, Future `#bfd7f1`, Archive `#ddd0f1`.
- Table `#efebe3`, Skip gray `#d7d6db`.

Each color is a single base color. `swatchFromBase` derives the edge (darker), the "completed" metric color (slightly darker still, WL 7.5) and the ink (contrast ≥ 7:1). Custom and user-chosen colors work the same way with no extra input. The install theme and background colors now use the table color. The app icon was redrawn in the palette as a kraft card box holding pastel cards. This replaces the D-028 placeholders.

**D-038 · 2026-12-02 · 1.4 · Claude** — Added `framer-motion` 14.14.0, as planned in D-015.
- `ThemeProvider` wraps the app in `MotionConfig reducedMotion="user"`. `transitionFor`/`dropSpring` also return instant transitions when reduced motion is on. Global CSS cuts CSS transitions under `prefers-reduced-motion`.
- Presets: lift/drop, slide-to-file, and miniaturize (via shared `layoutId`). They live in `src/ui/motion/`.
- The style guide is lazy-loaded, so its demo code and most of Framer Motion stay out of the start-up bundle (main chunk ≈ 50 kB gzip). In 11.2, consider `LazyMotion` once screens animate.

**D-039 · 2026-12-02 · 1.4 · Claude** — Styling uses CSS Modules and CSS custom properties. The TS token files (`src/ui/tokens/`) are the single source of truth. `themeCssVars` turns them into `--space-*`, `--color-*`, `--cat-<id>-*`, `--tab-<id>-*` and others on the document root. A component paints itself in a category's color through local `--swatch-*` variables. UI text uses the system font stack (no download). Cards scale their text with container-query units, so the same component works full-size and in a grid.

**D-040 · 2026-12-02 · 1.4 · Claude** — Card layout and grid details:
- **Card bands:** the top band (category, zone, pencil, title) is at least one third of a 3×5 card. A long title pushes the notes down instead of overlapping the corner. The metrics band is one fifth.
- **Long cards:** `IndexCard fill` stretches a card over 2 or 3 slots and keeps the bands at single-card sizes.
- **Pencil:** it is 28px visually, with an invisible 44px tap target.
- **Slot grid:** `CardSlotGrid` uses 2 columns on phones, 3 from 640px and 4 from 960px of container width. Row height equals one card height. Empty slots are dashed.
- **Style guide metrics:** the metrics shown are a stand-in; the real metrics strip is Phase 4.

**D-041 · 2026-12-02 · 1.4 · user** — The mini card box is a miniature of the user's own box, seen from the front and about 45° above.
- **What it shows:** the box, the dividers with staggered tabs (left to right from the front, 5 positions by default), and card edges behind each divider. A tab's depth shows roughly how many cards it holds. The cards drawn per tab are capped (the depth still counts every card), and an overfull box squeezes to fit.
- **Order:** front to back follows the user's tab order: days (pink) at the front, then future tabs (blue), then the archive (purple).
- **Where it lives:** the geometry is a pure, tested function (`src/ui/MiniCardBox/layout.ts`), drawn as SVG. Tab names appear from 240px wide.
- **Reuse:** the same component with one section is used for the "This week" icon. That icon's look gets another pass when the Today view is built (3.4).
- **Supersedes:** the 1.4 first draft, which had flat card edges in a box.

**D-042 · 2026-12-02 · 1.4 · user** — The open/selected tab divider is raised (6px) and outlined all the way round, tab and body, in its darker shade, with a bold label. This replaces the first draft's underline. The style guide's divider stack is reversed, so the back of the box (Archive) is at the top and the front (the days) at the bottom, matching a real box.

**D-043 · 2026-12-02 · 1.4 · user** — The home-screen icon is static: browsers fix it at install time, so it can't show the user's live box. It is drawn with the same 45° geometry as the mini card box, with pink day tabs in front, then blue, then purple at the back. The live miniature of the user's box is the in-app `MiniCardBox`.

**D-044 · 2026-12-02 · 1.4 · user** — Toasts are gentler: a cream card (surface color) with normal ink text, a thin edge and a soft shadow. This replaces the dark toast. The unused `inverse` colors were removed.

**D-045 · 2026-12-02 · 1.4 · user** — Two design questions are deferred, not settled:
1. **Tab divider look** (`TabDivider` and the tabs drawn in `MiniCardBox`). The user isn't fully satisfied, and will have more specific ideas once the dividers are in real use. Revisit before 7.1 (Card box view), or earlier if a part puts dividers in front of the user. The current design stays as a placeholder.
2. **This-week icon.** Empty and "a few cards" look nearly the same at icon size. Revisit in 3.1, where the top bar and the icon are built. *Settled in 3.1: dropped (D-069).*

*Both are marked ⏸ in PLAN.md and listed under "Deferred design decisions" in STATUS.md.*

**D-046 · 2026-12-02 · 2.1 · Claude** — Calendar days (due dates, completion days, recurrence start/until) are stored as `LocalDate`: a branded `YYYY-MM-DD` string, checked for real days (leap years, month lengths). Instants (created/updated/recorded) are ISO UTC strings from the injected clock.
*A day on the user's wall calendar must not move when the time zone or daylight saving changes, and the strings sort and index correctly in IndexedDB.*

**D-047 · 2026-12-02 · 2.1 · Claude** — Validators return a list of problems (`{ code, field }`) instead of a boolean, e.g. `finishProblems(card, kind)`. `canFinish` is a thin wrapper. Codes are stable ids; the user-facing wording is chosen in the UI parts.
*The editor can say exactly what is missing (WL 7.7.4.4: "the user should be notified"), and the wording stays a UI decision.*

**D-048 · 2026-12-02 · 2.1 · Claude** — Card lifecycle: `draft` → `active` (finished, in the box) → `done` (one-time, idea and project cards when completed) or `archived`. Daily and recurring cards stay `active`; each day's outcome is a `CompletionRecord` (`completed`, `skipped`, or `blank` beyond the back-fill window, WL 8.8).
*Completions are history, not card state, so metrics (Phase 4) can be computed from records.*

**D-049 · 2026-12-02 · 2.1 · Claude** — Categories carry a behavior `kind` (one of the five built-ins). Built-in categories store `color: null`, meaning "use the theme default", so the defaults live only in the design tokens. Custom categories must have their own color and pick a kind; a default frequency is allowed only on recurring ones (WL 5.9). Built-in names follow the wish list: Daily, Recurring, One-time, Idea, Project.
*One source of truth for default colors, and custom categories behave like a built-in kind instead of needing new rules.*

**D-050 · 2026-12-02 · 2.1 · Claude** — The category and tab-color id lists now live in `src/domain/model`; `src/ui/tokens/palette.ts` re-exports them. The neutral colors moved to `src/ui/tokens/neutrals.ts` (re-exported from `palette.ts`) so `pwa-config.ts`, which the Vite config loads, doesn't pull in the domain model.
*One list of ids, and the Vite config stays free of app-layer imports.*

**D-051 · 2026-12-02 · 2.1 · Claude** — Factories take a `ModelContext` (`clock` + `newId`). The app uses `randomIds()` (`crypto.randomUUID`); tests use `sequentialIds(prefix)`. Routine membership is stored both ways: `Routine.cardIds` holds the order, `Card.routineId` the membership; the data layer (2.5) keeps them in step.
*Repeatable tests; fast lookups both ways.*

**D-052 · 2026-12-02 · 2.2 · user** — There is **no "This week" tab**. Skipped cards go to a specific day tab, Next week, or any tab the user picks. This changes WL 8.1 (the This-week icon), 8.7, 8.8, 8.9.1–3 and 8.10, which assumed such a tab. Their new behaviour will be asked when those parts come up (marked ⏸ in PLAN, listed in STATUS).
*The user's call: the day tabs already cover the week, and a vague "this week" tab becomes a dumping ground.*

**D-053 · 2026-12-02 · 2.2 · user** — The optional Jan–Dec tabs (WL 6.5) are **off by default** (`Settings.showMonthTabs = false`). Default box: 7 day tabs, Next week, This month, Next month, 4 seasons, Someday, Archive (16 tabs).

**D-054 · 2026-12-02 · 2.2 · user** — Day tabs **roll** over the coming 7 days: each weekday stands for its next date from today to today+6. Next week holds the rest of the next calendar week (`weekStartsOn`, Sunday by default). Then This month (the rest of the month, possibly empty) and Next month. Past dates go to today's tab.
*The coming week is always filed by day.*

**D-055 · 2026-12-02 · 2.2 · user** — Dates beyond next month go to their **month tab** when month tabs are on (season tabs then hold only cards filed by hand), otherwise to their season tab. Dates past the end of the 11th month after today's month go to **Someday**, keeping their date.
*Tabs never mean two different years at once; time advancement (2.4) moves far cards in as their date nears.*

**D-056 · 2026-12-02 · 2.2 · user** — Short tab names (shown next to project subtasks): Sun–Sat, NxWk, **ThisMo** (not "ThMo", which reads like Thu/Mon), NxMo, Jan–Dec, Spr, Sum, Fall, Win, **Smdy** (not "Some"), Arch. Full labels: Sunday…Saturday, Next week, This month, Next month, January…December, Spring, Summer, Fall, Winter, Someday, Archive.

**D-057 · 2026-12-02 · 2.2 · Claude** — No date library for the tab engine. A few small `LocalDate` helpers in `src/domain/tabs/dates.ts` work in UTC days, so daylight saving can't shift a day. A mode is a `ModeDefinition` (`tabs(settings)`, `ranges(today, settings)`), and the engine is generic over it. Its non-overlapping, full-coverage contract is checked by a property test over two years of "todays". Whether to add `date-fns` alongside `rrule` will be decided in 2.3.
*Keeps the bundle small, and the helpers are trivial to test exhaustively.*

**D-058 · 2026-12-02 · 2.3 · user** — How recurrences handle short months:
- **Monthly on day 29/30/31** falls on the month's last day when the month is shorter, so it happens every month. Google Calendar skips those months instead.
- **Monthly on the 5th weekday** skips months that don't have one, as Google does. "Last <weekday>" is the option for every month.
- **Yearly from Feb 29** falls on Feb 28 in non-leap years.

**D-059 · 2026-12-02 · 2.3 · user** — Recurrence summaries are Google-style: "Daily", "Every 3 days", "Weekly on Mon, Wed, Fri", "Every 2 weeks on Tue", "Weekly on weekdays", "Weekly on all days", "Monthly on day 15", "Monthly on the last Friday", "Annually on Mar 3", "Every 2 years on Feb 29". Endings: ", until Jun 1, 2027", ", 10 times", ", once". Weekdays are listed from the week start.

**D-060 · 2026-12-02 · 2.3 · Claude** — Recurrence is our own small engine (`src/domain/recurrence/`) on `LocalDate`, **instead of `rrule`** (planned in D-015, never installed). No new dependency.
- **How it works:** occurrences are pattern matches on or after `start`, and intervals count periods from the start's period. A "count" end counts from the start. `nextOccurrence` jumps straight to the right period unless the rule ends after a count. Search gives up after 600 empty periods in a row, for patterns that can't occur.
- **Week start:** `RecurrenceRule.weekStart` (optional, like iCalendar's WKST) records the week start for "every N weeks" when the rule is made, so changing the setting later doesn't shift existing schedules.
- **Default "Start on":** the first day from today that fits the pattern, ignoring the interval.
- **Testing:** a cross-check compares 256 rules over 5 years with an independent day-by-day definition.

*`rrule` works on JS `Date`s, where calendar-only dates are a known source of off-by-one-day bugs across time zones and DST. Its English summaries don't match D-059. And it is about 690 kB unpacked for options that fit in about 150 lines here. `date-fns` also isn't needed yet. CLAUDE.md's stack line was updated.*

**D-061 · 2026-12-03 · 2.4 · user** — One-time cards whose date passes without an outcome stay on Today until completed, skipped or moved. That includes absences of more than a week (WL 8.8). A skipped one-time card that isn't rescheduled at the next day's prompt also stays on Today (WL 8.7). WL 8.9.1 ("this week stuff stays in this week, marked skipped") is dropped: day-tab cards are handled day by day.

**D-062 · 2026-12-03 · 2.4 · user** — Undated cards are **buckets**: they stay in the tab they were filed in. Most cards will have no date, and scheduling should stay fast, not detailed.
- **Next week:** shown at every weekly review. Cards left there get a skip and stay.
- **This month:** shown at every review. At the month's last review, cards left there get a skip and stay. This month then means the new month.
- **Next month:** cards move to This month on the 1st (WL 8.9.4). Month-tab cards move to Next month a month ahead, then to This month.
- **Seasons:** cards stay until moved by hand. They are shown at the last review before the season starts and at the last review before each of its months (technically: the review whose coming 7 days contain that first-of-month). If the whole season passes with the card still there, it gets one skip.
- Dated cards still move by date (D-054).

**D-063 · 2026-12-03 · 2.4 · user** — **No skips from time passing.** A person who doesn't open the app for days must not come back to a pile of skips.
- Skips come only from user actions: tapping skip, or finishing a review and leaving a card in a skipping section. That's at most one skip per card per review.
- Missed reviews give nothing, and only the current review is offered.
- The season skip needs the card to have been kept at a review during that season.
- Daily and recurring days that pass unanswered are offered for catch-up for 7 days, then stay blank.

**D-064 · 2026-12-03 · 2.4 · Claude** — Technical details of time advancement:
- **New card fields:** `filedOn` (the filing day, for bucket rules and catch-up limits), `needsReschedule` and `reviewKeptOn`.
- **Unanswered days aren't stored:** "blank" is simply the absence of a record, which avoids writing thousands of placeholder records after a long absence. The `'blank'` outcome stays in the model but is unused for now.
- **Recurring records** are dated by the occurrence they were for, so catch-up matches them. A recurring card whose schedule has ended becomes `done`.
- **The rollover** is a pure function of the last-opened day and today, so repeated runs over contiguous intervals never count a season twice.

**D-065 · 2026-12-03 · 2.5 · Claude** — Added `dexie` 4.4 (runtime) and `fake-indexeddb` 6.2 (dev), both already chosen in D-015. Data tests give each database its own in-memory `IDBFactory` through Dexie's options (`src/test/db.ts`), so tests never share data and no global shim is needed.

**D-066 · 2026-12-03 · 2.5 · Claude** — How persistence is built:
- **Tables:** `settings` and `meta` (key/value, outbound keys), `categories`, `cards`, `completions`, `routines` and `zones`. Cards are indexed by status, category, tab, due date, routine, zone and project. Completions have a `[cardId+date]` index. Booleans aren't valid IndexedDB keys, so `needsReschedule` isn't indexed.
- **Migrations:** `src/data/schema.ts` lists one entry per schema version: the Dexie index changes plus pure per-record transforms per table. The same transforms upgrade the live database and old JSON backups, so the two can't drift apart. Settings' `schemaVersion` is stamped automatically. The last migration's version must equal the domain's `SCHEMA_VERSION` (a test checks this).
- **Repositories** are the only way to read and write data. Every write goes through the domain validators. Writes that touch several tables run in one transaction, so links stay valid: a card's category must exist; a completion's card must exist; saving a routine sets `routineId` on exactly its cards; deleting a card removes its completions and unlinks it from routines and zone tasks; built-in and in-use categories can't be deleted.
- **Seeding** adds the default settings and any missing built-in category on every open. It never overwrites anything.
- **Backup checks:** a file must carry the app marker, a supported schema version (not newer than the app's), records with every field the factories create, records that pass the domain validators, unique ids and links that resolve. Errors are codes; the wording comes in the Phase 7 UI.

**D-067 · 2026-12-03 · 2.5 · User** — Importing a backup **replaces** all stored data instead of merging it. A restore should put you back exactly where the backup was, including deletions, and that doesn't depend on device clocks agreeing. Syncing several devices belongs to the later sharing work, not to import. The import is all or nothing. Built-in categories missing from a backup are re-seeded. **For 7.3:** the import screen first offers to export the current data, then confirms that the import replaces all cards.

**D-068 · 2026-12-03 · 3.1 · Claude** — **Zustand 5** is added for app state, as planned in the stack. One vanilla store (`createAppStore({ connect, clock })`) holds the loaded settings, categories, cards and `today`, plus actions. Every action writes through the repositories first and changes the store only after the write succeeds. The store takes a `connect()` function instead of a database, so tests hand it an in-memory database and the app opens IndexedDB lazily on the first `load()`. Components read it with `useAppStore(selector)` inside `StoreProvider`. Derived views, such as the card box sections and the theme settings, are pure functions in `src/state/selectors.ts`, memoized in components.

**D-069 · 2026-12-03 · 3.1 · user** — **The This-week icon is dropped** (settles D-045 item 2 and the D-052 knock-on for WL 8.1). With no This week tab it has nothing of its own to show, and a card box with dividers is never empty, so "empty vs full" isn't meaningful. Instead, the **mini card box at the top left shows the user's own tab dividers**: the tabs of their chosen mode (and month tabs if turned on), in their tab colors, with their real cards behind each tab. When the divider look is redesigned (D-045 item 1), the mini box follows it. The This-week examples were removed from the style guide.

**D-070 · 2026-12-03 · 3.1 · Claude** — App shell details, within the approved 3.1 plan:
- Routes: Today (`#/`), Cards (`#/cards`), Card box (`#/box`), Settings (`#/settings`) and the style guide. Unknown routes show Today. Screens other than Today are lazy-loaded.
- Top bar: the mini card box (a button that opens Card box) on the left, text links Today / Cards / Settings on the right. The current screen is marked with `aria-current`.
- First run: a radio list of the three layouts, Days + Seasons chosen, the other two disabled with a "Coming soon" badge, and a Start button. The choice is saved as `Settings.mode` and `firstRunDone`. The style guide opens even before the first run.
- Placeholder screens say "Coming soon"; Card box already shows the large labelled box. The style guide link moved from the home screen to Settings, and the style guide's "Back to the app" goes to Settings.
- `Page` (screen heading and layout) lives in `src/ui/Page`, so features don't import from `src/app`.
- While loading, the app shows "Opening your card box…"; if IndexedDB can't be opened, an error message with the reason.
- The rollover on first open is not run yet; it belongs to 3.5.

**D-071 · 2026-12-03 · 3.1 · user** — The first-run chooser lists the layouts **from the most general to the most granular**: Daily / Weekly / Monthly **(simplest)**, Days + Seasons **(balanced)**, Classic tickler **(most detailed)**. The intro says so. Each choice shows a **small sample box beside its description** with that layout's dividers in their colors: 3 for Daily / Weekly / Monthly, 15 for Days + Seasons (the real tabs without Archive), 43 for Classic (days 1–31 and the twelve months). The aim is to give a new user a quick visual sense of how detailed each one is. Days + Seasons stays selected by default. *Claude's choice within this:* in the 3-tab sample, Daily is a pink day tab and Weekly and Monthly are blue future tabs; the 3-tab box uses third-cut tabs so each tab is wide. The samples are decorative (hidden from screen readers); the names and descriptions carry the meaning.

**D-072 · 2026-12-03 · 3.1 · user** — The first-run sample box for Daily / Weekly / Monthly uses **Daily pink, Weekly warm white, Monthly blue**. (The user tried a few combinations before settling on this.) Tab dividers have only three colors so far (pink day, blue future, purple archive; WL 5), so Weekly borrows the One-time card's warm white. `MiniCardBox` now accepts a category id as a divider color. Under "Card box layout" a line says "You can always switch later." (moved out of the intro). **For Phase 10 (10.2):** the real Daily / Weekly / Monthly mode needs a warm white Weekly tab, so it will need a new configurable tab color (and its Settings entry). Confirm with the user then.

**D-073 · 2026-12-03 · 3.2 · user** — **Enter no longer finishes a card.** This changes WL 7.7.1.5 and 7.7.2.6 ("hitting Enter at any time finishes the card"), which clash with new paragraphs in the details and new checklist lines. Instead, the fields are tab stops for fast entry on a computer: **Tab goes title → details → File**, then Enter presses File. Enter in the title moves on to the details (a title is one line). On phones, the File button stays above the on-screen keyboard. *Claude's recommendation, accepted.*

**D-074 · 2026-12-03 · 3.2 · user** — The finishing button is called **File** (settles the WL 7.7.3.4 "think of a better word" note and the 3.3 naming item). A **Checklist** button sits off the card, in the bar with File, and switches the line the caret is in between text and a checklist item. Typing `[] `, `[ ] ` or `- ` at the start of a line does the same. Enter on a checklist item starts another; Enter on an empty one, or Backspace at the start of one, goes back to text. The user first suggested the details area's top-right corner. Reasons for off the card: the card stays a clean index card, the button rides above the phone keyboard next to File, and it doesn't compete with the pencil icon that finished cards get in the top-right corner. Against: it's a little further from the line being edited. The user chose off the card.

**D-075 · 2026-12-03 · 3.2 · user** — New cards start from **"+ New card" in the top bar** (on every screen; in Phase 8 it will lead to the individual-or-group chooser). The editor is its own screen (`#/new`). The **type buttons sit below the card on phones and in a column beside it on wide screens**, each in its type's color, with the chosen one outlined. The card's color fades to the new type's color (instant with reduced motion).

**D-076 · 2026-12-03 · 3.2 · Claude** — Card editor details:
- **Drafts save as you type** (400 ms after the last change, and at once when leaving the screen), so nothing is lost. "+ New card" picks up the most recent unfinished draft. A brand-new card isn't saved until something is typed or chosen.
- **What File does** (`fileNewCard` in `@domain/advance`): every card needs a title. Daily cards become active from today (no tab). Recurring cards need a repeat schedule (picker in 3.3). One-time cards need a tab or a date (pickers in 3.3). Ideas go to Someday. ~~Projects need a tab or a date for now~~ (superseded by D-077). All missing things are listed at once, under the card.
- **After File**, a "Filed “…”" toast appears and a new blank card of the same type is ready (WL 7.9). This was planned for 3.3 but was needed for File to make sense, so it is done in 3.2.
- Details editing is pure functions in `@domain/model` (`details.ts`). Each line is a textarea that grows with its text. The placeholder "Notes or checklist" shows only while the details are empty.
- The File bar uses `position: sticky` plus the Visual Viewport API (`useKeyboardInset`) for iOS, and `interactive-widget=resizes-content` in the viewport meta for Android.
- `IndexCard` gained `titleField` (an editable title in place of the heading) and `scrollNotes`.

**D-077 · 2026-12-03 · 3.2 · user** — **A project card with no tab or date is filed in Someday**, like an idea. Projects never require subtasks: a project can be created without any, and subtasks can be added at any time later. (WL 7.7.5.5's "suggest the first subtask's tab" applies only when there is a subtask; revisit in Phase 6.)

**D-078 · 2026-12-03 · 3.3 · user** — **Dropping a card on a tab files it at once**, like dropping a paper card behind a divider: the date is filled in and the card is filed in one move, with no File press afterwards. The card also has a date picker as the other way. A **day tab** (Sun–Sat) fills in its exact date in the coming week. A **range tab** (Next week, This month, Next month, the months, the seasons, Someday) files the card **with no date**, and the card shows the tab's name ("Filed in Next week"). The D-061 bucket rules then move it on. The alternatives were the first day of the range, or asking for a day after the drop. Tapping a tab, or Enter on it, does the same as a drop (the tap/keyboard alternative to dragging).

**D-079 · 2026-12-03 · 3.3 · user** — Filing controls in the card editor:
- **Tab rail:** the user's tab dividers in box order. On phones it's a sideways-scrolling strip above the File bar; on wide screens it's a column at the right edge. The tab the card's date would use is outlined. (The user didn't answer this one; it was offered as the default and they went ahead.)
- **Date:** a "Date" field (the phone's own date picker) under the card. It shows "Sat, Dec 5 → files in Saturday", with a Clear date button. Picking a date clears a tab chosen earlier.
- **Repeat schedule:** Google Calendar style. A "Repeats" list offers quick choices based on today (Daily, Weekly on Thu, Monthly on the first Thursday, Annually on Dec 3, Weekly on weekdays) and Custom…. Custom offers every N days/weeks/months/years, weekday buttons, day of month or nth/last weekday, and Ends never / on a date / after N times. **Start on** is filled in with the first day that fits and moves when the pattern changes; the user can change it.
- **Delete with Undo:** Delete on a finished card removes it at once, and a toast offers Undo (completion records come back too).
- **Discard on the New card screen** (asked by the user during 3.3): a trash button in the File bar throws away a half-written card at once and starts a blank one of the same type, with Undo.

**D-080 · 2026-12-03 · 3.3 · Claude** — Filing implementation details:
- **dnd-kit (`@dnd-kit/core` 6.3)** is added for dragging (already in the agreed stack, D-015). Only the core package; the overlay positioning is our own small modifier.
- **Where a drag starts:** anywhere on the card except its text fields and buttons, plus a "Drag the card to a tab" handle under it. Mouse drags start after 6 px. Touch drags start after a 180 ms press, so scrolling still works. Drops are detected under the pointer (`pointerWithin`), and a small copy of the card follows the finger.
- **Which cards get the rail and date:** one-time, idea and project cards (and custom categories of those kinds). Daily cards are filed by File (routines come in Phase 5). Recurring cards are dated by their schedule. **Archive is not on the rail** (it is for finished projects; Phase 6/7).
- **Tab order** stays title → details → File (D-073). The File bar comes before the pickers in the page; the grid places it at the bottom.
- **Filing rules** (`@domain/advance`): `fileNewCardIn` (drop), `filingPreview` (the outlined tab and message), `saveCardEdits` (the pencil). A recurring card is dated with its first occurrence on or after today; a schedule that never comes up again is refused ("Check how often it repeats"). Leftovers from switching types are cleared when filing (e.g. a date on a daily card).
- **Repeat schedule helpers** (`@domain/recurrence/editing.ts`): `recurrencePresets`, `matchingPreset`, `monthlyChoices` (a fifth weekday becomes "last", so the rule never skips a month), `customRule`, `withFrequency`, `restartFrom`.
- **The pencil:** `#/card/<id>` opens the same editor with **Save** and **Delete**. Save keeps the card where it is unless its type, date, tab or schedule changed; then it is filed again. Leaving without Save drops the changes. A draft opened there goes to New card. Until the Today view (3.4) shows cards, the pencil is reached from the "Filed …" toast's **Edit** button.
- **Toasts live in the store** (`showToast`/`dismissToast`, shown by `StoreToast` in the app shell), so "Deleted … Undo" stays on screen after the edit screen closes.
- **Race fixed:** Discard waits for a draft save already on its way, and `deleteCard` reads the card from the database, so a just-saved draft can't come back after being discarded.

**D-081 · 2026-12-03 · 3.4 · user** — The Today view:
- **Tap halves:** the left half of a card completes it, the right half skips it. Faint marks show which is which: ✓ in the bottom-left corner, ↷ in the bottom-right. A pressed half is tinted (the card's own metric color for done, the skip gray for skip). Every tap gets an Undo toast. *Recommended option, chosen.*
- **"8 visible" (WL 8.1):** the cards are sized so `cardsPerView` cards (default 8) fit on one screen, between the top of the table and the bottom of the screen. Any more scroll. On a phone that is 4 rows of 2; on a wide screen it can be 2 rows of 4. *Recommended option, chosen.*
- **Skipping a one-time card files it at once.** The card leaves the table, and ~~a panel~~ the slide-out folder menu (D-083) opens to drop it on a tab, tap a tab, or pick a date. Today's tab and Archive aren't offered. Closing the panel ("Keep it for today", or Escape) cancels the skip, so no card is ever left skipped without a new place. **This changes WL 8.7:** there is no putting off a reschedule and no "Later" pile at the bottom right. It also changes **D-061** for skips: a skipped one-time card no longer stays on Today. Cards that are simply overdue still do. *The user's own answer; the options offered were "stays, marked needs a date" or "a Later pile now".*
- **Ideas and projects** can't be skipped (no metrics). Their left half completes them; ~~their right half opens the edit screen, e.g. to look over a project's checklist. Their bottom-right mark is a pencil.~~ Their right half moves them to a folder, and the pencil edits them (D-112).
- **Gaps (added by the user on approving the plan):** only **completed** cards leave an empty slot. **Skipped** cards leave none; the others move up. Whether completed cards leave a gap is a setting: **Settings → Today → "Leave a gap where completed cards were"** (on by default; this is `Settings.autoCondense` reversed). The settings screen otherwise arrives in 7.3; this one toggle is there already.
- **Condense** appears once there is a gap. It closes the gaps; the pile stays. ~~At the top, right-aligned~~: moved into the heading row (D-083).

**D-082 · 2026-12-03 · 3.4 · Claude** — Today view implementation:
- **What's on the table** (`todayCards` in `@domain/advance`): every active card behind today's tab (daily cards, cards dated today or earlier, cards filed behind today's day tab, one-time cards waiting for a new date), minus daily cards with an outcome for today. **Order:** daily, recurring, one-time, project, idea (custom categories by the kind they behave like), oldest first within each. The order depends only on the card, so the gaps stay where their cards were (`tableSlots`).
- **The day's table** (`TodayTable`: the pile and the gaps, as card ids) is stored in the `meta` table under `todayTable`, so the gaps and the pile survive reopening the app. A new day starts a clean table. It is not in backups; it only describes the current day. No schema change was needed (meta is key/value).
- **Store actions:** `completeOnTable`, `skipOnTable` (daily and recurring), `rescheduleOnTable` (one-time: `rescheduleSkipped` records the skip and files the card in one step; it refuses today or earlier), `undoOnTable`, `condense`, `updateSettings`. `load()` also reads today's completion records.
- **Fitting the table** (`fitCards` in `@ui/CardSlotGrid/fit.ts`) tries every column count and keeps the one giving the largest cards, within 150–480 px wide. Below the minimum, it uses the minimum and lets the page scroll. (The minimum was 120 px at first; CI showed that at that size the pencil's 44 px tap area covers the middle of the Skip half.) `CardSlotGrid` takes the result as `fit`. 96 px stay free at the bottom for the pile.
- **Pile:** up to 6 mini cards, newest on top, with "N done". It sits fixed at the bottom left and moves up while a toast is showing. Cards on the table and in the pile share a Framer layout id, so a completed card shrinks into the pile (and back on Undo).
- **`IndexCard overlay`** lays the tap halves over the card, under the pencil.
- **Drag helpers** (sensors, overlay modifier) moved from `CardEditor` to `features/cardEditor/dragToTab.ts`, shared with the reschedule panel. `TabRail` got `wrap` for use inside a dialog.
- **Toasts:** a new toast now takes the old one's place instead of sitting beside it while the old one fades (`AnimatePresence mode="popLayout"`), and the toast animation respects reduced motion. Opening the reschedule panel closes any toast, so it can't cover the panel. **Toasts stay clear of the card editor's File bar** (`useToastLift`): while the bar is near the bottom of the screen, toasts sit just above it. Before, on phones the "Filed …" toast covered File for 5 seconds, which got in the way of filing several cards in a row (a 3.3 bug that CI caught).
- A second tap on a card while the first is still saving is ignored.

**D-083 · 2026-12-03 · 3.4 · user** — Today view tweaks, asked for by the user after seeing the screenshots:
- **Condense sits in the heading row**, right-aligned beside "Today" and the date, so it no longer takes room above the cards. (`Page` gained an `actions` slot.)
- **Hold a card to drag it to a folder.** Picking a card up (a 180 ms hold on touch, or a 6 px mouse drag; a tap still taps, and the pencil never starts a drag) slides a **folder menu out from the right**. It lists the **six other day tabs, from tomorrow**, then **Next week** and **This month**, which are always there, then as many later folders as fit (by date: Next month, the months or seasons, then Someday). If even the first eight don't fit, the menu scrolls. Dropping a card on a folder counts as a skip for today, **by type** (*recommended option, chosen*):
  - **daily:** skipped today only; it's back tomorrow, whichever folder it was dropped on;
  - **recurring:** this occurrence is skipped and moves to the folder's first day (a day tab: its date); the schedule carries on after that. Only folders with dates are offered;
  - **one-time:** skipped and filed in that folder (as D-081);
  - **ideas and projects:** moved there with no skip (no metrics). The toast says "Moved".
  Dropping it anywhere else puts it back, with nothing recorded.
- **Tapping the Skip half of a one-time card opens the same menu** (*recommended option, chosen*), with "Pick a date…" and "Keep it for today" at the bottom. It replaces the 3.4 "Skip … to…" panel. Daily and recurring cards still skip at once from a tap; ~~ideas and projects still open the edit screen~~ ideas and projects open the menu too, to move them with no skip (D-112).
- *Claude's choices within this:* the menu is a 15rem column (62% of a phone's width) over the right edge; while dragging there is no backdrop, and when opened by a tap a backdrop closes it. Drop targets are re-measured every 100 ms during a drag, because the folders slide in after the card is picked up. A click within 400 ms of a drag ending is ignored, so letting go of a card never completes it. `moveFromToday` and `menuTabs` are in `@domain/advance`; the store action is now `moveOnTable` (replacing `rescheduleOnTable`).

**D-084 · 2026-12-03 · 3.5 · user** — Catch-up for missed days (WL 8.8). The user chose these options; ✱ marks the recommended option where the user picked it:
- **A banner on Today** ✱: "N cards from past days aren't marked." with **Catch up** (opens `#/catch-up`) and **Leave blank**. Today is never blocked.
- **The screen is grouped by day** ✱, newest first ("Yesterday · Friday, December 4", …). Each card is a row with a mini card, **Done** and **Skipped**. Tapping the chosen answer again clears it. **Finish** goes back to Today.
- **Unmarked daily and recurring days go blank once dismissed** ✱. Finish or Leave blank (each with Undo) leaves them blank, and they aren't offered again on later days. If catch-up is neither finished nor dismissed, it is offered again until the days fall out of the 7-day window.
- **Missed one-time cards don't just go away.** They stay on Today (D-061) *and* are listed in catch-up under the day they were due. The user asked that it be clear these are **the same card**, so a task doesn't look like it has to be done twice. Chosen ✱: **linked labels**. On Today the card shows a dashed "Due Thu, Dec 3" tag. In catch-up the row says "Same card as on Today" and offers only **Done that day**. Answering it in either place resolves both: it is finished, leaves Today, and the catch-up row reads "Done, and off Today" (tap again to take it back).
- **Recurring cards: double-tap the Skip half** ✱. This opens the same folder menu as one-time cards (dated folders only), with "Pick a date…" and "Keep it for today", and moves just this occurrence. A single tap still skips, after a 300 ms wait for a possible second tap.

**D-085 · 2026-12-03 · 3.5 · Claude** — Rollover and catch-up implementation:
- **What catch-up offers comes from the data:** `catchUpItems` (`@domain/advance/catchUp.ts`) works from the cards, the past week's records, today, and `catchUpFrom`. Nothing about unanswered days is stored, so answering a card anywhere (on Today or in catch-up) removes it from catch-up. `rollover` now uses the same function.
- **`catchUpFrom` (meta, not in backups)** is the day catch-up was last finished or dismissed. Earlier days aren't offered. It is set to the first day on the very first open. Without it (e.g. after an import), the whole last week is offered.
- **The rollover runs inside `load()`**, before the table is built, when `lastOpened` is before today. Changed cards and season skips are saved, then `lastOpened` is set. The store keeps `pastRecords` (the 7 days before today) beside `todayRecords`, so answers for past days never touch today's pile.
- **New day while the app is open:** `refreshDay()` reloads and re-runs the rollover when the date has changed. It is called by `useDayRefresh` every minute, and when the app is shown or focused. It is guarded against running twice at once.
- **Taking back a one-time "Done that day"** re-opens the card (`reopenCard`) and deletes the record. The one-off date for a recurring card reuses `moveOnTable` (D-083).
- **Known limit:** if a recurring occurrence was moved to a one-off date and that date then passes unanswered, catch-up doesn't offer it (only the schedule's own occurrences are offered).

**D-086 · 2026-12-03 · 3.5 · user** — **Catch-up works exactly like Today.** This replaces the D-084 screen layout (rows with a mini card, the title repeated beside it, and Done / Skipped buttons). The user asked for it after seeing the screenshots: *"once a user learns it, they don't need something separate for when a day gets missed … it feels like a punishment to increase their mental load."* ✱ marks the recommended option, chosen each time:
- **Each past day is a section of Today-style cards**, newest first. Tap the **left half** for done and the **right half** to skip, with the same faint ✓ / ▷▷ marks, the pencil, and the Undo toast ("Done: “Stretch” · Fri, Dec 4").
- **Answered cards behave as on Today** ✱. A done card shrinks into a small pile at the end of its day's section, and a skipped card leaves. A day with nothing left says "All marked." When every card is marked, catch-up goes back to Today. Finish still leaves the rest blank.
- **A missed one-time card's Skip half opens the folder menu** ✱, as on Today. Filing it somewhere later takes it off Today and records the skip on the day it was due.
- **The same-card hint is an "Also on Today" tag** ✱, in the same dashed style as Today's "Due Thu, Dec 3".
- **The catch-up screen has its own table color** (asked for by the user), so it's clear that this is something different. *Claude's choice:* a soft, cool blue-grey, `neutrals.tablePast` `#e4e9ef` (Today's table is the warm `#efebe3`). Ink contrast stays well above 7:1.
- *Claude's choices within this:* catch-up leaves no gaps (there's nothing to condense). (No drag and no double tap at first; both added in D-087.) Store: `answerCatchUp` and the new `refileFromCatchUp` (now `moveFromCatchUp`, D-087) return a `CatchUpChange`, which `undoCatchUp` reverses. Domain: `catchUpRefile`. UI: `useTableTone` sets `data-table` on `<html>`. `TodayCard` has a general `tag`, and `CompletedPile` has an `inline` mode.

**D-087 · 2026-12-03 · 3.5 · user** — **Catch-up cards can be dragged, and double taps work there too**, so habits learned on Today carry over (*"It is so much more intuitive to drag a one time card to the new folder … If the user is in the habit of double tapping … the behavior should persist on this screen."*).
- **Hold a catch-up card to drag it** to the slide-out folders, as on Today. A drop counts as a skip *for that past day*, by type:
  - one-time: filed in that folder, so it leaves Today too;
  - daily: that day is skipped, whichever folder it lands on. The menu reads "Skip “Stretch” on Fri, Dec 4" and "Drop it on any folder. It carries on as usual.";
  - recurring: the missed occurrence is skipped and done on the folder's first day (or the date) instead. The schedule carries on from there, as when dragging on Today.
- **Double-tap a recurring card's Skip half** to open the folders with "Pick a date…", as on Today. A single tap still skips that day.
- *Claude's choices within this:* the same sensors, hold delay, drag overlay and click-after-drag guard as Today, now shared (`Draggable`, `useDragClickGuard` in `src/features/today/`). Drag ids are `cardId|date`, since a daily card can be on several days. The domain is `catchUpMove`, which replaces `catchUpRefile` and reuses `moveFromToday` with the skip dated on the past day. The store action is `moveFromCatchUp`. `FolderMenu` takes an optional `pastDay`.


**D-088 · 2026-12-04 · 4.1 · user** — How metrics count (WL 7.5). The user chose the recommended option each time:
- **The ratio is completed over completed + skipped.** Blank days (missed and never filled in, WL 8.8) and today, until it is marked, aren't counted. The percentage is the same ratio.
- **`auto` reset goes by how often the card is due:** more than once a week → monthly (daily cards, every 2–6 days, Mon/Wed/Fri); once a week up to once a month → yearly (weekly, every 2–4 weeks, monthly); rarer → manual (every 2+ months, yearly). *The other option was by repeat unit: days → monthly, weeks/months → yearly, yearly → manual.*
- **Today's square is shown as pending** ("not yet") and left out of the numbers until the card is marked. *The other option was to hide it until marked.*

**D-089 · 2026-12-04 · 4.1 · Claude** — Metrics engine (`src/domain/metrics/`):
- **Thresholds:** "once a month" means every ≤ 31 days or every ≤ 4 weeks. Weekly rules use the average (days ÷ interval), so Tue/Thu every 2 weeks is once a week → yearly.
- **Periods:** monthly = the calendar month, yearly = the calendar year, manual = since the last manual reset (or ever). A manual reset inside a monthly or yearly period also starts the counts from that day.
- **Cells:** one per due day in the period up to today (daily cards: every day since `filedOn`; recurring: each occurrence since `filedOn` or the rule start), **plus any other day with a record**, so a recurring occurrence moved past its next regular day shows as skipped on its day and done on the new day (moved to before it, see D-091), and records from before a refile aren't lost. A due day without a record is `blank`. A `blank` record is shown blank too. If a day was answered twice, the latest record wins. Archived cards get no pending today cell.
- **One-time cards:** a skip count, all time or since the last manual reset. Ideas, projects, drafts, and cards with metrics turned off (globally or on the card) have none (`null`).
- The future rest of the period isn't returned as cells. The period's end is, in case the strip (4.2) wants to show it.

**D-090 · 2026-12-04 · 4.1 · Claude** — **Cards gain `metricsResetOn`** (the day of the last manual reset, null = never). It's card state, not a setting, so it isn't part of `MetricsOverride`. This is the first real schema migration: **v2** fills it with `null` on existing cards and in older backups. No index change. The made-up "next version" migrations in the schema and backup tests are now `SCHEMA_VERSION + 1`.

**D-091 · 2026-12-04 · 4.1 · user** — **Moving a recurring card to before its next regular occurrence only skips it for now.** The user asked for this after 4.1: *"if it is rescheduled to happen before the next natural recurrence happens, the skip should be temporary and should be overwritten with a completed if it's completed before the next natural recurrence happens."* This changes D-083 and D-087 for recurring cards.
- Moving (dragging to a folder, or picking a date with the double tap, on Today or in catch-up) still records a skip on the occurrence it was due. If the new day comes **before** the next regular occurrence, the card remembers that occurrence (`movedFrom`).
- **Done on the new day** (or earlier), the skip on that occurrence **becomes a completion**. The square shows done on the original day, with no extra square on the new day.
- *Claude's choices within this:* "before" is strict: moved to the next regular day or later, the skip stands, as before. Skipped again on the new day, it stays one skip on the original day (not two). Moved again before the next regular day, it is still the same occurrence. The skip becomes permanent once the next regular day comes, or when the new day passes unanswered (rollover moves the card on), the card is filed somewhere else, or its schedule or date is edited. Until then the square shows skipped.
- *Implementation:* `Card.movedFrom` (in schema v2 with `metricsResetOn`, D-090); `pendingMove` and `movedFromFor` in `src/domain/advance/`. `actOnRecurring` dates the outcome on the pending occurrence. **The store now keeps one answer per card and day:** a new record from the Today table replaces any earlier one for the same card and day, and `TableOutcome.removed` lets Undo bring it back.

**D-092 · 2026-12-04 · 4.2 · Claude** — **Loading a card's records for its strip.** The store keeps `metricsRecords` (card id → the card's records from a start date), loaded on demand by `loadMetrics(ids)`. `metricsWindow` (`@domain/metrics`) says which records a card needs: from its period's start, or all of them for a manual period never reset and for one-time skip counts. Strips ask as they mount; asks in the same tick are read together (one indexed `forCard` query each on `[cardId+date]`). Every write to completions (Today, catch-up, Undo, delete/restore) updates the loaded lists, and a read that a write overlapped is read again. The cache is cleared when the day changes, since the period may have moved. *Why:* a card's whole history isn't read on every open (a yearly card can have hundreds of records), and no strip needs anything the store doesn't already know how to keep current. A strip shows nothing until its records are in (one quick read on open).

**D-093 · 2026-12-04 · 4.2 · user** — **How the metrics strip looks** (WL 7.5). The user chose the recommended option each time:
- **Up to two rows of squares**, latest last; when there are more than fit, the oldest drop off the start (the numbers still cover the whole period). *Other options: one row of the latest days; shrink to fit one row.*
- **The number is the ratio, "12/15"** (completed / tracked), and "–" until something is marked. *Other options: "80%"; both.* The ratio-vs-percentage setting is 4.3.
- **Only days so far**, no faint squares for the rest of the period. *Other option: faint outlines ahead.*
- **One-time cards show nothing until skipped**, then "Skipped 2×". *Other options: always "Skipped 0×"; a gray dot per skip.*
- *Claude's choices within this:* completed squares use the card's darker shade (`--swatch-metric`), skipped the light gray, blank days a faint outline, and today a dashed outline in the card's shade. Colors from settings (global, then the card's override) replace those. Squares are `clamp(6px, 2.6cqw, 11px)` with 2px gaps; how many fit is measured (`stripCapacity`). Screen readers get "12 done, 3 skipped, this month" (or "this year", "since Dec 2", "so far"), and "Skipped 2 times". The strip is on Today and catch-up cards and on a finished card in the editor; the style guide shows the real component.

**D-094 · 2026-12-04 · 4.2 · user** — **The Today cards' ✓ and ⏩ hints move to halfway down the card's left and right edges**, out of the bottom corners where the metrics strip now is. *Other options: just above the strip; no hints.* The halves themselves are unchanged.

**D-095 · 2026-12-04 · 4.2 · user** — **Each card gets its own skipped gray.** The user noticed that skipped squares looked blue on pink cards. The old skip gray (`#d7d6db`) leaned slightly cool, and next to pink the eye pushes it further toward blue-green. Now the base skip gray is a plain neutral (`neutrals.skip` = `#d2d2d2`), and each swatch mixes in 30% of its card color (`Swatch.skip`, `--swatch-skip`, via the new `mix` in `@ui/tokens/color`). It reads as gray on pink, blue and white cards alike. The pressed Skip half on Today uses the same shade. A skip color from settings (4.3) still replaces it. *Other options: one slightly warm gray (`#dad5d6`, could look beige on blue cards); a plain neutral gray (`#d6d6d6`, pink would still make it look cool).*

**D-096 · 2026-12-04 · 4.3 · user** — **A card's metrics settings are reached through the pencil.** The pencil keeps opening the editor. In the editor, tapping the metrics strip opens that card's metrics settings (show/hide, colors, reset interval, ratio or percentage, Reset now), and the strip shows it can be tapped. On Today, a tap anywhere on the card still marks it (the Done/Skip halves). **This changes how WL 7.5 is met:** "configurable by simply clicking/tapping on the metrics section" now happens in the editor, not on the Today table. *The user suggested the pencil; the other option was the pencil opening a small "Edit card / Metrics…" menu, which costs every edit an extra tap.*

**D-097 · 2026-12-04 · 4.2 · user** — **The skipped grays, tuned by eye.** After D-095 the user found the gray on blue cards slightly too light and the gray on pink still too blue. From a sheet of candidates at real size, the user chose the recommended pair: **pink cards `#d3cbca`** (a soft warm gray) and **blue cards `#c6ccd2`** (the same cool gray, one step darker). *Other options: pink `#d4c9c9` (rosy), `#d5cdc8` (warmer, a touch beige), `#ccc4c2` (deeper); blue `#bfc7cf` (darker), `#c1c9d2` (darker, bluer).*
- *Implementation (Claude):* the two are design tokens (`defaultSkipColors`), used while those card types keep their default color. Every other color (white, yellow and green cards, custom categories, a recolored card type) gets `skipGray(base)`: the paper's hue at 11% saturation, ten points darker (at most 82% lightness, so it shows on white), with pinks and magentas (hue ≥ 290° or < 10°) moved to a warm 10°, since next to pink a gray with any blue in it looks blue. The rule lands within 2 levels per channel of both picks. This replaces D-095's 30% mix (`mix` is gone).

**D-098 · 2026-12-04 · 4.3 · user** — **How a card's metrics settings work in the editor.** The user picked:
- **An inline panel under the card**, like the Date and Repeats panels, which opens and closes when you tap the strip. *Other options: a bottom sheet; a centered dialog.*
- **Every change, Reset now included, is part of the editor's Save.** The strip previews each change at once. Leaving without saving drops all of them. Before Save, an "Undo reset" link takes a reset back. *The user first chose "save immediately" for the settings with "Reset now on Save", then, asked about the mix, picked "all with Save". Other options: everything immediate with an Undo toast; keep it mixed.*
- **Colors: "Default" plus six soft preset swatches and a "Custom" swatch** that opens the system color picker, both in Settings and on a card. A card also has "As in Settings". *Other options: presets only; the system picker only.*
- *Claude's choices within this:* each card setting is a select whose first option is "As in Settings: …", naming the global value. For colors, "As in Settings" (follow the global color) is a different choice from "Default" (the card's own shade, even if Settings has a color). A one-time card offers only Show metrics and Reset now: there are no squares, and the skip count never resets on its own. With metrics hidden, the panel offers only Show metrics. Reset now is disabled once the card was reset today. In the editor, the strip is always something to tap: it reads "Metrics off" with metrics hidden, "Never skipped" for a one-time card with no skips, and "Metrics" while the records load. Ideas and projects have no strip and no panel. User-facing wording: "Show metrics", "Start counting again" (Auto (by how often it's due) / Every month / Every year / Only when I reset), "Show the numbers as" (Ratio (12/15) / Percentage (80%)), "Done squares", "Skipped squares".

**D-099 · 2026-12-04 · 4.3 · Claude** — Metrics settings, implementation:
- **`MetricsSettings.display`** (`'ratio' | 'percent'`, default ratio) is new, and a card can override it like the other fields. **Schema v3** adds it to stored settings and to older backups, set to ratio. The percentage is rounded to a whole number.
- `resolveMetricsSettings` now ignores override fields set to `undefined`. A `null` color override still means "the default shade". `withMetricsOverride(override, key, value)` sets a field, removes it when the value is `undefined`, and returns `null` once nothing is left, so a card that goes back to "As in Settings" everywhere stores no override.
- `kindHasMetrics(kind)` in `@domain/metrics`. `useCardMetrics(card)` (`src/features/metrics/`) now does the store work that `CardMetricsStrip` used to do, so `EditableMetricsStrip` (the strip as a button in the editor) and `MetricsPanel` can share it. `CardEditor` takes a `metricsPanel` slot at the top of its panels.
- A new design-system component, **`SwatchPicker`** (`src/ui/SwatchPicker/`), a radio group of text chips, swatches and an optional custom color input. The presets are design tokens (`metricsCompletePresets`, `metricsSkipPresets` in `palette.ts`).
- **`updateSettings` now updates the store before writing**, so a checkbox or color picks up the change at once instead of after the write. The write still happens, in order.

**D-100 · 2026-12-04 · 4.4 (planning) · user** — **Today's finished cards can be reviewed and put back.** The user asked for this after using the app: a card completed or skipped by mistake needs a way back after the Undo toast has gone. It is new (not in the wish list) and is added as **Part 4.4**, in the still-open Phase 4 PR, because it removes metrics records.
- **Opening it:** skipped cards get their own small gray pile at the bottom right, beside the done pile at the bottom left. Tapping either pile opens a **Finished today** sheet with Done and Skipped sections. *Recommended option, chosen.* Other options offered: one done pile only, with skipped cards just in the sheet; a button in the heading row.
- **Putting back:** each card in the sheet has a **Put back on Today** button. It removes today's done or skip record (metrics as if never marked) and returns the card to the table, with an Undo toast. Skipped one-time cards that were filed elsewhere come back to Today. *Recommended option, chosen.* Other options offered: Today's tap halves inside the sheet; dragging back to the table.
- **Where in the plan:** Part 4.4 in the open Phase 4 PR. *Recommended option, chosen.* Other options offered: first part of Phase 5; within 7.2 Cards management.
- *Claude's choices (proposed, can be changed at the start of 4.4):* a put-back card goes back to its old slot if the gap is still there, otherwise to the end; only today's table is covered (catch-up handles past days). *Refined in D-101:* the table is always in kind-then-age order, so "the end" is the card's own place in that order.

**D-101 · 2026-12-04 · 4.4 · Claude** — **How putting back works** (technical choices within D-100).
- **The table remembers how to put a card back.** `TodayTable` (meta `todayTable`) gains `skipped` (the skipped pile, card ids, oldest first) and `finished` (by card id: `before`, the card as it was on the table; `added`, the records the tap added; `replaced`, the records it replaced, D-091). Every complete, skip and move from the table writes it; toast Undo removes it. A table stored before this part is read with an empty skipped pile and nothing to put back (`tableFor`). Still only today's table, not in backups.
- **Putting back** (`putBackCard` in `@domain/advance/putBack.ts`) copies the *filing* fields from `before` (status, doneAt, tabId, dueDate, movedFrom, filedOn, needsReschedule, reviewKeptOn) onto the card as it is now, so edits made since (a new title) stay. The store (`putBackOnTable`) deletes the added records still there and saves the replaced ones again unless that day has another answer by now. Undo (`undoPutBack`) reverses it and puts the card back at its old place on its pile (`tableAfterUndoPutBack`).
- **The slot:** the table is always sorted (kind, then age), so a put-back card goes to its own place in that order. If its gap is still there, that is the gap.
- **What counts as skipped:** everything that left the table without being done: skips, one-time cards filed elsewhere, recurring cards moved to a date, and ideas or projects moved to a folder (no skip recorded for those, but an accidental drag is just as worth undoing).
- **The sheet closes after Put back**, so the card is seen landing on the table, and the Undo toast shows. Escape, Close or a tap on the backdrop closes it, and focus goes back to the pile.
- **Piles:** the skipped pile shares the cards' layout ids, so a skipped card shrinks into it as a done card does into the done pile. Its minis are grayed with a CSS filter. Each pile is a button named e.g. "2 done: show what’s finished today". The catch-up piles stay plain pictures.

**D-102 · 2026-12-04 · 7.1 (planning) · user** — **A recurring card can be pulled to an earlier day.** The user asked for this while using the app. Example: a card that repeats Wed and Sat can be done on Fri by dragging it from the Saturday tab onto Today. It is new (not in the wish list) and goes into **7.1 Card box view**, rules and drag together, since a tab can't be opened before then. *The user's choice.* Other options offered: a small "open a tab" view now; a "Do it today" button in the editor; the rules alone now as Part 4.5.
- **Any earlier day**, not only Today. *The user's choice; the recommendation was Today only.*
- **Done early:** it goes on to its next natural occurrence, and the completion counts for the occurrence it was pulled from (Saturday's square). *Recommended option, chosen.* The alternative offered: a done square on the day it was done, and Saturday not counted.
- **Skipped, or left unmarked when the day ends:** it goes back to its usual day, with no skip and no blank (the user's own wording).

**D-103 · 2026-12-04 · 4.5 (planning) · user** — **Quick dates above the keyboard in the card editor.** The user found that on a phone the keyboard and the File bar hide the Date and Repeats controls. Of the options suggested (a Date/Repeats button in the File bar; Enter on the title moving to the date; quick date chips; moving the controls above the card), the user chose **the button plus the chips**. It is added as **Part 4.5** in the open Phase 4 PR (*the user's choice*; the recommendation was the first part of Phase 5).
- **A chip files the card at once**, like dropping it on a tab. *The user's choice; the recommendation was "sets the date, then press File".* Undo is on the "Filed …" toast as now.
- **The chips:** Today · Tomorrow · Next week · Next month · More… *The user's own list, given on approving the plan* (they first picked Today, Tomorrow, This weekend, Next week, More…, then dropped This weekend and added Next month). The recommendation was Today, Tomorrow, the next 4 days by name, Next week, More….
- **Recurring cards:** a Repeats button only, no schedule chips. *Recommended option, chosen.*
- *Claude's choices:* the Date half of the button is the **More…** chip, so one-time cards don't get both; ideas and projects get the same chips as one-time cards; daily cards get neither.

**D-104 · 2026-12-04 · 4.5 · Claude** — **Fitting the quick dates on a phone.**
- **More… is a calendar icon** (named "Pick a day…" for screen readers, with a tooltip). With the word "More…" the five chips needed 419 px, and an iPhone 14 has 342 px in the bar. The chips use the small text size (`--text-xs`) and 6 px side padding, and the row borrows a little of the bar's padding, so all five fit from 375 px phones up (iPhone SE and later). Narrower screens scroll the row sideways. The icon is also the clearer sign for "date picker". Easy to change back to words.
- **Repeats sits in the chip row** above the File bar, not beside Checklist. Beside it, Checklist, Repeats, the trash and File didn't fit on one line, and File wrapped onto a line of its own.
- **Screen reader names:** the chip group is "Quick file" and the calendar chip "Pick a day…". Names containing "date" would also match the Date field's label (in tests, and in some assistive tech's label search).
- **Chips keep the keyboard up while tapped** (as Checklist does), so the tap lands before the keyboard closes and the page moves. Pick a day… and Repeats then close it on purpose, scroll their controls to the middle of the screen and focus them. The date picker opens where the browser allows it (`showPicker`).
- **Domain:** `quickFileChips(today, settings)` in `@domain/advance/quickFile.ts` maps the chips to tabs of the user's layout (today's and tomorrow's day tab, `nextWeek`, `nextMonth`). Filing goes through the same path as a tab drop (`fileDraftIn`, D-078). Chips whose tab a layout lacks are left out (for the later modes).

**D-105 · 2026-12-04 · 5.1 · user** — **Building routines in the card editor.** The user chose the recommended option each time:
- **Where:** a **Routines** rail where the tab rail sits for other types (beside the card on wide screens, under the type buttons on phones). One little pink card per routine, plus a dashed **+ New routine**. Other options offered: a row under the card; a slide-out panel like Today's folder menu.
- **Naming a new routine:** dropping on, or tapping, + New routine opens a name field there, focused. Enter (or Add) files the card in the new routine; Escape (or Cancel) closes it and the card stays in the editor. Other options offered: named after the card; a time-of-day suggestion ("Morning routine").
- **Later moves:** the pencil shows the same rail with the card's routine outlined, and **Not in a routine** to take it out. The other option offered: only while writing.
- **Wording:** "Routines", "+ New routine", "Give the card a title first." and "Added to “Morning”". The other option offered: stack words.

**D-106 · 2026-12-04 · 5.1 · Claude** — Routine implementation details:
- A card joins at the **end** of a routine. A new name that matches an existing routine (case and spaces ignored) joins that routine rather than making a second one with the same name.
- A routine left with **no cards is removed** (when its last card moves, leaves, stops being daily, or is deleted). Undo of a delete brings the routine back, with the card in its old place.
- A card that is **changed to another type** with the pencil leaves its routine.
- "+ New routine" checks the title **before** asking for a name, so the name isn't typed for nothing. Dropping on a routine checks it in the domain (`fileNewCardInRoutine`), like a tab drop.
- After filing in a routine, the toast reads **"Added to “Morning”"** with Edit (as "Filed …" does), and a new blank daily card is ready (WL 7.9).
- **Storage:** `routines.saveCardIn` saves the card and the routines it joined or left in one transaction. No schema change.
- Drop ids on the routines rail start with `routine:`; tab ids never do.

**D-107 · 2026-12-04 · 5.2 (planning) · user** — **Managing routines moves into Part 5.2**, instead of waiting for Phase 7 card management. *The user's choice.*
- **Adding items from inside a routine** (new; not in the wish list, and asked for by the user): a **+ Add item** line at the bottom of the routine's list. Type a title and press Enter: it becomes a new daily card in that routine, and the line is ready for the next one. *Recommended option, chosen.* Other options offered: opening the New card screen with the routine chosen; both; not needed.
- **Where:** a **pencil on the routine card** (top-right corner, as on other finished cards) opens a routine screen with rename, reorder, remove item, delete routine and + Add item. *The user's choice; the recommendation was tapping the routine card's title area on Today or long-pressing a routine on the editor's rail.* (Tapping the left of the title stays "complete all", WL 8.3.) Other option offered: a Routines section in Settings.

**D-108 · 2026-12-04 · 5.2a · user** — **Routine cards on Today.** The user chose the recommended option each time:
- **Skipping one item:** a faint skip mark at the end of its line; tapping the box or the title marks it done. Other options offered: swipe the line; no per-item skip.
- **The whole routine:** the title works like a card's halves: left completes everything (WL 8.3), right skips the rest for today. Holding and dragging the card to a folder also skips the rest, as for a daily card. Other options offered: drag only; no whole-routine skip.
- **Text size:** one setting in Settings (Small / Medium / Large) for all routine cards. Other options offered: per routine; both.
- **More items than three slots hold:** the card stays three slots tall and its list scrolls, with a fade at the bottom. Other options offered: grow past three slots; a "+N more" line.
- *Claude's choices within this:* the routine sits among the daily cards by when the routine was made, so it stays put while items are ticked. Each item is completed or skipped as the daily card it is, so piles, gaps, metrics records and Put back work per item; "complete all" and "skip the rest" do that for each item, with one Undo. A ticked item leaves no gap while the routine has items left; when all are done (and at least one was done, not skipped) the routine leaves one gap. Item lines are 26 / 32 / 40 px for Small / Medium / Large, the title band 34 px, and the bottom fifth of one card is kept for 5.3's metrics; the slot count comes from those and the measured card size. Toasts: "Done: all of “Morning”", "Skipped the rest of “Morning”". **Schema v4** stores the text size (medium). 5.2 was split into 5.2a (this) and 5.2b (managing routines, D-107).

**D-109 · 2026-12-04 · 5.2b · user + Claude** — **Managing routines: the routine screen.**
- *User:* **Deleting a routine keeps its cards**, each a daily card of its own on Today. *Recommended option, chosen.* The other option offered: delete the cards too.
- *User:* **Reordering:** a drag handle on each line, plus a **Reorder** button that shows ▲ ▼ on each line until **Done** (Move mode), for taps without dragging. *The user's choice, after asking why a second way helps (touch drags in a scrolling list are fiddly, and it's an alternative that doesn't need a keyboard).* Other options offered: drag only, with dnd-kit's keyboard support; ▲ ▼ always shown.
- *Claude's choices within this:*
  - The screen is its own route, `#/routine/<id>`, titled "Routine". The pencil on the routine card (D-107) opens it; it sits where the card's pencil sits, and the skip mark moves left of it.
  - **Name:** saves on Enter or when the field loses focus; Escape puts it back. An empty name or one another routine has (case and spaces ignored) shows "Give the routine a name." / "There’s already a routine called “X”." and isn't saved.
  - **Items:** each title links to its card's pencil editor. Reorder appears only with 2 or more items. Dragging uses `@dnd-kit/sortable` (new dependency, the sortable companion of dnd-kit core, ~3 kB gzip), with its keyboard support on the handle.
  - **Taking an item out** keeps it as a daily card on its own, with Undo ("Took “X” out of “Morning”"). Taking out the last item removes the routine (D-106), and the screen then says the routine isn't in the box any more, with a way back to Today.
  - **+ Add item:** a dashed field ("+ Add item") and an Add button. A new item is a daily card in the same daily category as the routine's first item (otherwise the default daily one), added at the end; the field empties and keeps focus for the next one.
  - **Delete routine:** no confirmation, but Undo in the toast ("Deleted “Morning”. Its cards stay on Today."), which also brings the screen back. A hint under the button says the cards stay.
  - Domain: `renameRoutine`, `moveItem`, `addItemToRoutine` in `@domain/advance/routines.ts`. Store: `saveRoutine`, `renameRoutine`, `moveRoutineItem`, `deleteRoutine`, `addToRoutine`, `removeFromRoutine`.

**D-110 · 2026-12-04 · 5.3 · user + Claude** — **Routine metrics** (WL 7.7.1.7, 8.5). The user chose the recommended option each time:
- **Each item:** its numbers at the end of its line, between the title and the skip mark, "12/15" (or "80%" with the percentage setting), small and faint. Other options offered: the last 7 days as squares; both; nothing on the line.
- **Routine-wide:** one square per day in the card's bottom strip, darker the more of the routine was done that day (the done shade when all were done, the skipped gray when all were skipped), with the items' total completed over tracked, e.g. "40/52". Other options offered: three colors only (all / some / none); today's progress bar.
- **The piles:** a routine's finished items show as **one pink routine card with a white card per item** under it (at most 3 peeking), labelled with the routine's name. Done items stack in the done pile, skipped ones in the skipped pile. The Finished today sheet still lists items one by one, so each can be put back. Other options offered: a fixed decorative stack; items kept separate with the pink card on top.
- **When it stacks:** at once: the stack grows as items are ticked, and the routine leaves the table when nothing is left on it. Other option offered: only when every item was done.
- *Claude's choices within this:*
  - **A day's share:** on a past day, completed over completed + skipped (blank items aren't counted, as on cards, D-088). Today, completed over the items due, so the square fills in as items are ticked, with a dashed outline until nothing is left. A day where nothing was marked is blank; today, before anything is marked, has the usual dashed "today" square.
  - **Built from the items' own metrics**, so each item's card settings (metrics off, reset, its period) carry over, and the routine has no settings of its own. The routine-wide numbers follow Settings (colors, ratio or percentage). They show once every item's records are loaded.
  - The shade is `color-mix` from the skipped gray to the done shade by the share (new strip cell state `partial`). Screen readers hear each item's numbers as its line's description ("12 done, 3 skipped, this month") and the strip as "40 done, 12 skipped, this month".
  - The white cards take the one-time card's color. Each pile animates its stack on its own (separate layout ids), so a routine that has items in both piles shows a stack in each.
  - Domain: `routineMetrics` (`@domain/metrics`), `pileEntries` (`@domain/advance/routinePile.ts`). UI: `useRoutineMetrics`, `RoutineMetricsStrip`, `routineMetricsText.ts` (`src/features/metrics/`), `TodayRoutineCard`; `metricsNumber` moved to `@ui/MetricsStrip/fit`.

**D-111 · 2026-12-04 · 5.4 · user + Claude** — **Routines in catch-up look and work as on Today.** The user approved Claude's 5.3 choices (D-110) and asked for this tweak, after asking what the drawback was. Claude's answer: no real downside, since catch-up already works exactly like Today (D-086), and separate cards only allow marking items differently, which the routine card's per-item taps also do. It is added as **Part 5.4** in the open Phase 5 PR. *The user's choice.*
- *Claude's choices within this:*
  - On each past day, that day's unmarked routine items show on one routine card: per-item taps and skip marks, the title halves ("Done: all of “Morning” · Fri, Dec 4", "Skipped the rest of “Morning” · …", with one Undo), the pencil, the numbers and the strip. Holding the title and dropping the card on a folder skips the rest of that day. In the day's pile, the done items stack under the pink routine card.
  - **The routine uses its members as they are now** (no membership history is kept). An item added later isn't on days before it was filed. An item since taken out shows on past days as a card of its own.
  - **Order:** catch-up keeps its own order, and a routine sits where its first item is, so it stays put as items are marked (`groupByRoutine`, `@domain/advance/routineGroups.ts`). Today's table keeps its kind-then-age order (`tableEntries`).
  - **Size:** the same 1–3 slots as on Today, from the measured slot width (`useSlotWidth`), since catch-up's grid isn't fitted. `useRoutineCapacity` now serves both screens.
  - Store: `answerAllCatchUp(items, outcome)` and `undoAllCatchUp(changes)` (the changes taken back last first).


**D-112 · 2026-12-04 · 6.1 · user** — **The right half of an idea or project card on Today moves it; the pencil edits it.** This replaces the D-081 and D-083 rule that their right half opens the edit screen. The user wanted editing to come only from the small corner pencil, like every other card, so the halves behave the same everywhere. Asked what the right half should do instead, the user chose *Move it* (*recommended option, chosen*; the others were "nothing" and "done, like the left half"):
- Tapping the right half opens the **same folder menu as the Skip half of a one-time card** ("Move “…” to…", with "Pick a date…" and "Keep it for today"). Picking a folder or a date moves the card there **with no skip recorded** (ideas and projects have no metrics), exactly like dragging it to a folder (D-083). The toast says "Moved “…” → <folder>", with Undo.
- The right half now shows the same faint ↷ mark as the other cards, not a pencil. Its button is named "Move: <title>".
- **Projects get the same change** (*recommended option, chosen*), so ideas and projects keep behaving alike on Today. Phases 6.2–6.4 add the subtask features on top.
- Catch-up is unaffected: it never offers ideas or projects.

**D-113 · 2026-12-04 · 6.1 · user + Claude** — **Idea cards (6.1) were mostly built already**, by 3.2–3.4 and 4.2: yellow, no metrics strip or panel, free text and checklists in Details, File puts them in Someday (custom categories that behave like ideas too), and the tab rail files them anywhere. 6.1 adds the D-112 change and the tests that pin the idea behavior down: domain (an idea's notes and checklist, ticked items included, are kept and link to no subtask cards; a custom idea-like category goes to Someday), RTL, and an E2E journey (`e2e/ideas.spec.ts`).
- **Seeing ideas filed in Someday stays with 7.1** (Card box view, "tap a divider to open that tab's cards"). *The user's choice (recommended)*; the others were a temporary Someday list now, or moving that piece of 7.1 into 6.1. Until then an idea can be reopened from Today if it was filed there by date.
- *Noticed while testing:* the folder menu shows as many later folders as fit (D-083), so **Someday often isn't on it**, even on a desktop screen. For ideas, Someday is the natural place to put one off. Raised with the user as an open question; settled by D-114.

**D-114 · 2026-12-04 · 6.1 · user** — **The folder menu always offers Someday for ideas and projects** (*recommended option, chosen*; answers the open question in D-113). ~~The menu still shows as many folders as fit (D-083). For an idea or project, if Someday isn't among them, it takes the place of the last later folder (e.g. Next month or a season). When only the fixed eight fit (the six days, Next week, This month), it is added after them and the menu scrolls.~~ Placement replaced by D-115: Someday is pinned below the list, never scrolled to. Other card types are unchanged.
- *Claude's choices within this:* the rule is the pure `menuFolders(tabs, kind, fits)` in `@domain/advance` (next to `menuTabs`, with `MENU_ALWAYS`), tested first; `FolderMenu` only measures how many fit. It applies to drags and taps alike, on Today. (Catch-up never offers ideas or projects.)

**D-115 · 2026-12-04 · 6.1 · user** — **Someday is pinned below the folder list for ideas and projects**, so it is always in view without scrolling, on every screen (*recommended option, chosen*). This replaces how D-114 placed it: on short screens (a phone turned sideways, a large text size, or with "Pick a date…" open), D-114 put Someday after the eight fixed folders, where it had to be scrolled to. The user asked for it never to need scrolling. The other options were "put it first in the list" (breaks date order) and "take This month's place when short" (could still scroll on very short screens).
- Someday sits in its own spot between the scrolling list and "Pick a date…" (or at the bottom of the menu while dragging, where it is a drop target like any folder). It is left out of the list, which keeps its date order and its fixed eight. Other card types are unchanged.
- *Claude's choices within this:* `menuFolders(tabs, kind, fits)` now returns `{ folders, pinned }`; `FolderMenu` renders `pinned` as a one-folder `TabRail` outside the list (`.menuPinned`). E2E checks Someday is fully on screen on a 740×360 landscape phone, with the date picker open too.

**D-116 · 2026-12-04 · 6.2 · user** — **Follow-up tasks are logged as a future wish** (WISHLIST "Added later" 1; PLAN Phase 12+). The user's example: making a doctor appointment, they called but had to leave a message, so they need a follow-up task that is easy to create, easy to schedule, and visibly linked to (spawned from) the original. Not scheduled into a phase yet. *Data note (Claude):* a card can already point to a project (`projectId`); a follow-up link would be a similar optional field, added when the feature is designed, so nothing is needed now.

**D-117 · 2026-12-04 · 6.2 · user** — **Projects and subtasks, reshaped.** Asked how the mini subtask cards should look, the user reshaped the feature. **This changes WL 7.7.5.4** (mini cards under the project, the zoomed-in view, the stack):
- **The green project card lists its subtasks as a checkbox list, like a routine card.** No mini cards under it.
- **Each subtask is a one-time task behind the scenes**, but none is scheduled until the user chooses to. Once scheduled, it is a one-time card like any other (with its own metrics: skips and so on), titled "[Project]: [subtask]" so it is easy to see it belongs to a project.
- **On the project card:** tapping a checkbox ticks the subtask; tapping its text opens the subtask's card (*recommended option, chosen*). Dragging a line onto a day schedules it (6.3). The title's left half completes the whole project and the right half moves it (D-112).
- **Ticking stays in step both ways** (*recommended*): ticking the line marks the card done, and finishing the card ticks the line.
- **Removing a subtask line removes its card** (*recommended*). **Deleting a project deletes its subtask cards too**, with one Undo (*recommended*).
- **A scheduled subtask card shows a small tag with the project's name**, which opens the project; its editor says "Part of [Project]" (*recommended*: title plus a tag).
- **Projects can be filed in any folder.** Most will live in Someday; some users will make a custom project tab, file one in the season they want it done, or in the day the last subtask is due.
- **Opening a folder's cards from the card box moves into Phase 6** (from 7.1), so projects (and ideas) can be reopened (*recommended*). The other options were "only the link from a scheduled subtask" and "a temporary Projects list".
- *Claude:* Phase 6 is re-cut as 6.2a (subtasks behind the scenes), 6.2b (project card face), 6.3 (scheduling subtasks), 6.4 (opening folders), 6.5 (project completion).

**D-118 · 2026-12-04 · 6.2a · Claude** — How project subtasks are built (within D-117):
- **Domain** (`@domain/advance/subtasks.ts`, test-first): `syncSubtasks(project, kind, subtasks, today, ctx)` returns the project with its lines linked, the subtask cards to save and the ids to delete. A subtask card is a plain `oneTime` card with `projectId`, titled `"[Project]: [line]"`; it is a draft while the project is one, done while its line is ticked, otherwise active, and keeps its own tab and date (it travels with the project while both are empty). **A line's card id follows from the line** (`subtask-<line id>`), so an older copy of the project (the editor's, without the links) finds the same card instead of making a duplicate. `followSubtask` moves a card's done state and title back to its line (renaming a subtask in its own editor renames the line; the title loses its "[Project]: " part). `withoutSubtask` drops a deleted card's line. `subtaskPlace` gives the tab for the abbreviation (none while travelling or once done).
- **A subtask card needs no tab or date** (`finishProblems`): it travels with the project, so its own editor can save it unscheduled. It is not on Today or in the card-box counts until it has a tab or a date.
- **Store:** every save and filing (`saveDraft`, `fileDraft*`, `saveEdits`) runs the sync. Drafts and filings write the project and its subtask cards in one transaction (new `cards.change(save, remove)`); an edit writes the card with its routine first and its subtask cards right after (projects are never in routines). Every place that changes a card's done state (Today, catch-up, put back, and their Undos) and `saveEdits` then let the card's project follow (`followProject`). `deleteCard` deletes a project's subtask cards with it, or a subtask card's line from its project; `DeletedCard` carries them (`subtasks`, `project`) so `restoreCard` (Undo) puts everything back.
- **Editor:** a filed project's lines end with the abbreviation of where the line's card is (`In Saturday` to screen readers) and an Open button (↗). Open saves the project first (so its edits are kept and a line typed just now gets its card), then opens the card; Back returns to the project. A project still being written has no Open buttons (its subtask cards are drafts too). A subtask card's editor starts with "Part of [Project]" linking to the project. Pages for one card are keyed by the address (`useHash`), so going from a project to its subtask opens a fresh page.
- **Today and catch-up:** a subtask card carries a small pill in the project's color with the project's name, in the top-left corner under the category, above the tap halves (like the pencil). Tapping it opens the project. *Placed in the corner because, in the middle of the card, it sat where the Done half is tapped.*

**D-119 · 2026-12-04 · 6.2b · user + Claude** — **The project card face on Today.** The green card lists its subtasks as a checkbox list:
- **Tapping a box ticks the subtask; tapping its text opens the subtask's card** (D-117). **Ticked lines stay on the card, struck through** (*recommended option, chosen*). The other option was hiding them once ticked.
- **The card grows to 1–3 slots, like a routine card, then scrolls with a fade** (*user's choice* after seeing a phone screenshot where a one-slot card showed only about a line and a half). The first answer, "scroll inside a one-slot card", was replaced by this.
- *Claude's choices within this:*
  - No toast when a line is ticked (the box itself shows it; Undo is unticking).
  - A line whose card doesn't exist yet (a draft) shows as plain text, without the Open button.
  - Each line shows the abbreviation of where its card is filed, like the editor.
  - A project card has no metrics strip, so its notes band runs to the bottom.
  - Lines are 26px tall, a comfortable touch target. Sizing reuses the routine helpers (`routineCapacity` and `routineSpan`) with the project's own chrome (`projectChrome`).
  - The list lies over the middle of the tap halves. Their faint ✓ and ↷ marks move up to the title row on a project card, which is where the left and right halves are meant to be tapped.
  - The pure `projectLines(project, subtasks, today, settings)` lives in `@domain/advance/subtasks.ts`. Ticking goes through the store's `tickSubtask`, which saves the project with its subtasks, so the subtask card follows.

**D-120 · 2026-12-04 · 6.2b · user** — **On the project card, ticked subtasks move below the open ones**, so what's left to do is always at the top. This refines D-119, where ticked lines stayed in place. They are still shown, struck through. Within the open lines and within the ticked ones, the project's own order is kept, and unticking a line moves it back up.
- *Claude's choices within this:*
  - Only the card on Today is reordered. The editor keeps the order the lines were written in, so typing and dragging lines there aren't disturbed.
  - The order comes from `projectLines` in the domain.
  - A line glides to its new place with a short layout animation (instant with reduced motion).

**D-121 · 2026-12-05 · 6.3 · user** — **Scheduling a project's subtasks.** These were the user's choices (all *recommended options* except the last):
- **Subtasks can be dragged onto a folder** from the green card on Today and from the project's editor (onto its tab rail). Holding a line picks up the subtask; holding anywhere else still picks up the whole project.
- **The tap alternative is a small button at the end of each open line.** It shows a calendar while the subtask travels with the project, and the tab's abbreviation (e.g. "Sat") once it's scheduled. Tapping it opens the same folder menu.
- **A scheduled subtask can go back to the project** with "Back to the project" in that menu. Its card leaves its folder, and the line loses its abbreviation.
- **Subtasks can be scheduled while a new project is still being written** (*the user's own answer*). Filing a project usually takes it off the screen, so behind the scenes a new project counts as filed in Someday while it's being written, and its subtasks can be scheduled straight away. When the user then presses File (or drags the project onto a tab), it goes to Someday or to the tab or date they picked, *not* to a subtask's tab. Its "filed on" date and other metrics start from that final File. This replaces WL 7.7.5.5's "File suggests the first subtask's tab" (and D-077's note on it).
- **Discarding a new project discards its subtask cards too**, scheduled or not, with one Undo (*recommended*).
- *Claude:* 6.3 is split. **6.3a** (scheduling from the card on Today) is done in this session. **6.3b** (scheduling from the editor, and while a new project is written) is next.

**D-122 · 2026-12-05 · 6.3a · Claude** — How scheduling from the card on Today works (within D-121):
- **Domain:** `scheduleSubtask(card, target, today, settings, ctx)` files a subtask card like any one-time card (`fileCard`), keeping its status (a draft stays a draft, for 6.3b). The target `'project'` clears its tab and date. `subtaskMenuTabs` puts today's tab first, so a subtask can be scheduled for today, then the folders a one-time card can be moved to. `menuFolders` takes how many folders always show, one more here because today is added.
- **Store:** `scheduleSubtask(cardId, target)` returns the card before and after; `undoScheduleSubtask` saves it back.
- **Today:** each open line with a card is a dnd-kit draggable (`subtask|<card id>`). Its text is a drag handle: a tap opens the card, and holding picks the subtask up. The checkbox and the schedule button keep their taps. dnd-kit hands a press to the innermost draggable, so the project card isn't picked up as well. The carried mini card shows the subtask card's title.
- **The folder menu, when scheduling:** it is headed "Schedule “Call plumber”". It offers today's tab, and Pick a date allows today. "Back to the project" appears once the subtask is scheduled, and "Cancel" replaces "Keep it for today". The project stays on the table while the menu is open.
- **Toasts:** "Scheduled “Call plumber” → Saturday" (or "→ Today"), and "“Call plumber” is back with the project", each with Undo.
- Not added: "Back to the project" when moving a scheduled subtask card off Today (its right half); that menu stays the usual one-time skip.

**D-123 · 2026-12-05 · 6.3b · Claude** — How subtasks are scheduled from the editor (within D-121):
- **The line end:** each open subtask line ends with a schedule button, a calendar or the tab's abbreviation once the subtask is scheduled. It replaces the plain abbreviation from 6.2a; its name is "Schedule “Call plumber”, in Saturday". Tapping it opens the same folder menu as on Today (`SubtaskMenu` wraps `FolderMenu`). Holding it picks the subtask up, to drop on the editor's tab rail. It is a dnd-kit draggable (`line|<line id>`) inside the card's own draggable; `CardEditor` sends a dropped line to the page (`onDropLine`) and shows the subtask's mini card while it's carried. Ticked lines have no schedule button but keep Open.
- **A filed project (pencil):** scheduling saves the project's edits first, like Open does, so a line typed just now gets its card. The editor stays open.
- **A project being written:** the first time a subtask is scheduled, the store's `scheduleWhileWriting` files the project as File would (`fileNewCard`: Someday unless it has a tab or a date; a title is needed, or "Give the project a title first."), saves it with its now-active subtask cards, and schedules the subtask. The editor stays on the project and keeps the user's own tab and date, so it still says "Goes in Someday unless you pick a date or a tab." While it is written, saves that would leave the project with no tab and no date keep it in Someday. File, or a tab, files it again (`fileNewCard`), which resets its "filed on" date. Discard deletes it with its subtask cards, and Undo restores them (as deleting a project already did). If the user leaves without pressing File, the project stays in Someday, as D-121 describes; the next New card is a blank one.
- No Open buttons on the New card screen: opening a subtask would leave it, and coming back starts a new card.
- Opening the menu clears the toast already showing, as on Today. The toast texts are shared (`subtaskScheduledMessage`).

**D-124 · 2026-12-05 · 6.4 · user** — **Opening folders from the card box.** The user's choices:
- **Tapping the little box at the top left blows the card box up front and center**, big enough that every tab can be tapped (*the user's own answer*, instead of the recommended "picture plus a list of folders"). On a phone the box is already full width, so it is **drawn taller**, stretched front to back, so that each tab is at least 44px tall (*recommended*).
- **Three tab positions (left, center, right) instead of five** (*the user's suggestion*), so each tab is about 100px wide on a phone. Used **everywhere**, the little top-bar box included, so both look like the same box (*recommended*). This partly settles the divider look left open by D-045.
- **No card counts** on the tabs, on screen or for screen readers: a real box has none (*the user's own correction* of the proposal).
- **Every folder can be opened** (*recommended*). Today's own tab opens Today.
- **An opened folder shows the same card faces as Today** (projects with their subtask lines), with a **compact list as a toggle** (*the user's own answer*). The Cards / List switch sits in the folder, and the choice is remembered as a setting (*recommended*).
- **The left half completes a card wherever it is in the box** (*the user's own correction*, instead of the proposal to turn Done off in folders). The card goes to today's done pile, condensed. **A repeating card done early counts as the occurrence it was filed for** (Saturday's square, not today's) and moves on to its next date, as D-102 will for pulled cards (*recommended*).

**D-125 · 2026-12-05 · 6.4 · Claude** — How opening folders is built (within D-124):
- **The tall box:** `BoxGeometry` makes the box's proportions a parameter; `BOX` is the usual miniature. `tallBox(sections, widthPx, { cardCount })` raises the rise so that tabs in the same position (three dividers apart) never overlap and each is at least 44px tall, lowers the perspective taper so a tab never reaches over its neighbor further back, and makes the box as deep as its dividers and cards need (cards take at most 40%, then squeeze). `layoutCardBox` now keeps dividers at full thickness while they take at most 60% of the depth and squeezes only the cards, so tabs stay evenly spaced. Tabs show the full folder name when it fits (`tabText`), else the short one.
- **Tap targets:** with `onOpenTab`, `MiniCardBox` lays a real button over each tab (positions from `tabTargets`, in percent), named after the folder, inside a group named "Card box". The overlay (`CardBoxOverlay`) is a modal dialog that grows from the top-left corner (instant with reduced motion), with ✕, Escape and a tap outside to close. The Card box page (`#/box`) shows the same picker.
- **Folders:** `#/box/<tab id>` opens `FolderPage`. `folderCards` (domain) lists the cards `placeCard` puts behind that tab, in table order, so a folder always matches the box picture.
- **In a folder, the right half moves any card** (Move, not Skip), to any folder or a date, today included, with no skip recorded and no change to Today's piles (store `moveInBox`, Undo `undoMoveInBox`). **A repeating card's right half is off in folders** for now: moving it would change its schedule, and pulling a repeating card to an earlier day is 7.1 (D-102).
- **Done from a folder** uses the store's new `completeInBox`: the same `completeCard` as on Today (it already recorded early completions on the occurrence's date), but the card goes straight to the done pile with no gap on the table. Put back returns it to the folder it came from; the Finished today sheet then says "Put back in Someday" and the toast "Back in Someday: …".
- **The folder setting:** `Settings.folderView` (`'cards'` | `'list'`), schema version 5 with a migration that sets `'cards'`.
- Subtask lines on a project in a folder can be ticked, opened and scheduled from their button; holding them doesn't drag (there are no folders to drop on), so the page uses the app's card sensors, which also stops a press from swallowing the next tap.

**D-126 · 2026-12-05 · 6.4 · user + Claude** — **Cards can be dragged from an opened folder** (*the user's request*, after 6.4 first shipped tap-only). Holding a card picks it up and the folders slide out from the right, as on Today; dropping it on one moves it there (no skip, Undo). The right half's tap menu stays as the alternative.
- *Claude's choices within this:* the menu leaves out the folder that is open (the card is already in it) and offers today first, in both the drag and the tap menu. A project's subtask lines can be dragged too, to schedule them, as on Today. A repeating card can't be picked up in a folder, matching its right half (D-125). The compact list stays tap-only (each row opens the card).

**D-127 · 2026-12-05 · 6.4 · user** — **Two follow-ups to D-126:**
- **The compact list's rows can be dragged too**, onto the slide-out folder menu. A tap still opens the card; letting go of a drag doesn't. Repeating cards can't be picked up, as in the card view. *Claude:* each row is a drag handle (`data-drag-handle`, no native link drag, no long-press link preview on touch).
- **The slide-out folder menu is narrower**, so it covers less of the screen: `min(11.5rem, 48vw)` instead of `min(15rem, 62vw)` (about 187px instead of 242px on a 390px phone). It's the same menu everywhere (Today, catch-up, the card box), so all of them change. Long headings wrap onto two lines.

**D-128 · 2026-12-05 · 6.5 · user** — **Finishing a project.** The user's choices:
- **Celebrate, then ask** (*recommended*): confetti and a "Congratulations!" card for about two seconds (a tap skips it), then the question.
- **Only two choices: Archive, or Do it again** (*the user's own answer*, instead of also offering "Keep it as it is"). **Closing the question archives the project.**
- **"Do it again" is the reschedule** (*recommended*): pick a folder or a date; every subtask is unticked, the project reopens there, and its subtasks travel with it again, unscheduled.
- **Completing the whole project from its left half celebrates too** (*recommended*), the same as ticking its last subtask.

**D-129 · 2026-12-05 · 6.5 · Claude** — How finishing a project is built (within D-128):
- **When it fires:** domain `finishesProject(before, after, kind)`: an active project goes from not finished to finished (at least one filled line, all ticked). The store checks it wherever ticks change (saving with subtasks, a subtask finished elsewhere, storing in a routine) and when a project is completed from its left half, and sets `celebration` (`{ projectId, title }`). `ProjectCelebration`, mounted once in `App`, shows it.
- **Archive** files the project behind the Archive tab (`archiveProject`, via `fileCard`), its ticked subtasks unchanged. **Do it again** (`redoProject`) unticks every line, reopens the project (active, not done) and files it where picked; its subtask cards become active again with no tab or date, travelling with the project. If the project was on today's done pile (left-half completion), it leaves the pile. Both have Undo in the toast ("Archived “X”", "“X” is in Next week, to do again"), restoring every card that changed and the table.
- **The question:** a dialog with Archive (primary) and "Do it again…", which opens the usual folder menu titled "Do “X” again in…"; its Cancel goes back to the question. Escape or a tap outside archives.
- **Confetti is our own** small canvas animation (`ui/Confetti`, pure piece physics in `pieces.ts`, tested), in the categories' accent colors: no new dependency. With reduced motion there is no confetti and the card appears without animating. The party lasts 2.2s.

**D-130 · 2026-12-05 · 7.1 · user + Claude** — **The card box looks like a real box of index cards and tab dividers** (settles D-045 item 1). The user kept the current tab shapes and colors, but the opened box looked like "a whole group of boxes in columns": every tab was drawn 44px tall, so the tabs tiled and hid the dividers. From mockups, the user chose (*option C3, after asking to drop a light band under the tabs that made the dividers look like folders*):
- **Shorter tabs** (drawn about 28px tall in the opened box), so a **sliver of each divider** shows below its tab, full width, as one flat piece of card stock with one outline (no light band).
- **Index cards stand as tall as the dividers**, so **their edges peek up between dividers** in their card colors (plain edges, no red rule).
- **Dividers are a touch darker toward the back** of the box (up to 8 lightness points; the front divider keeps its settings color).
- **The top-bar box changes the same way** (*recommended*), so both still look like the same box.
- *Claude's choices within this:* tap areas stay at least 44px: each tab's button covers the tab and the sliver of its divider below, down to the top of the divider in front (`tabTargets`); `tallBox` spaces the dividers so that tab + sliver ≥ 44px (about 16px apart on a phone, as before, so the box keeps its size). `BOX.tabHeight` 5.5 → 3.2, `cardUp` = `dividerUp`, `depthShade(z)`. The style guide's large box now uses `tallBox`, as the opened box does. Option C3 was picked over: plain slivers without card edges (B), a ~50% taller box with 36px tabs (D), and card edges with a red rule (C1).

**D-131 · 2026-12-05 · 7.1 · user + Claude** — **Pulling a recurring card to an earlier day** (builds D-102):
- **How it looks on the earlier day:** a small dashed **"From Sat"** tag by the card's type, on Today and in folders ("From Dec 19" when its day is a week or more away). Screen readers hear "Pulled from Saturday". *The user's choice (recommended)*, over the same tag plus a dashed outline, and no marker.
- *Claude's choices within this:*
  - `Card.pulledFrom` (schema v6) holds the occurrence it was pulled from; a pull records nothing. Pulled again, it keeps the first occurrence. Done, `actOnRecurring` records on `pulledFrom` and moves on from there; skipped, `skipCard` puts it back on `pulledFrom` with no record; rollover does the same when the day it was pulled to ends unmarked (catch-up never offers that day: it isn't an occurrence). Filing it elsewhere or editing its schedule ends the pull; putting it back on Today after Done restores it. It is separate from `movedFrom` (D-091), where a skip is recorded and only kept for now.
  - **Where it can go** (`pullTabs`): the single-day tabs from today's to the day before its occurrence, leaving out the one it is on now. No "Pick a date…" in that menu. In a folder, the right half of a repeating card opens this menu ("Pull “X” to…", "Tap an earlier day."), and holding it drags it onto the same days. The store's `moveInBox` pulls a recurring card instead of filing it; Undo is `undoMoveInBox`. Toast: "Pulled “X” → Friday".
  - **Moving a pulled card off Today:** to a day before its usual one, it is pulled there instead (no skip); to its usual day, it goes back (no skip); later than that, its usual day's occurrence is skipped and moves on, as any move off Today (D-083).

**D-132 · 2026-12-05 · 7.1 · user** — **A temporary skip looks different from a regular one, and D-091 covers pulled cards moved later.** After 7.1, the user reviewed what happens when a card pulled to an earlier day (D-102) is moved off Today to a day after its usual one:
- **D-091 stays as it is, and applies here too** (*the user's choice*, over recording nothing until the next natural occurrence). Moved to before its next natural occurrence, the usual day gets a temporary skip; done by then, it becomes a completion on that day. Moved to its next natural occurrence or later, the skip stands. (This was already how D-131 worked: the card goes back to its usual day, then moves like any card off Today.) A skip on a day that hasn't come yet isn't shown until that day comes, as before.
- **A temporary skip's square has diagonal gray stripes** instead of solid gray (*the user's request*), for any temporary skip (D-091), pulled or not. It still counts as a skip in the numbers. Once the skip stands (the next natural occurrence comes, the new day passes unmarked, the card is filed elsewhere or its schedule edited), the square turns solid.
- *Claude's choices within this:* the metrics cell state `skippedForNow` (domain `cardMetrics`, from `pendingMove`); stripes of the skipped gray, 1px on and 1.2px off, run under the square's border with no solid outline, since the squares are only 6–11px and a border would hide them.

**D-133 · 2026-12-05 · 7.2a · user** — **The Cards page (WL 7.10), and 7.2 split in two.** The user's choices:
- **7.2 is split** (*recommended*): **7.2a** browses every card (list and grid, search, filters, sort); **7.2b** adds selecting cards and the bulk actions (move, retype, edit, delete).
- **A search box, then one row of filter chips** that scrolls sideways (*recommended*): Type, Folder, Status, Due, Routine and Project (these two only when there are any), and Sort. A chip opens a small menu under the row (checkboxes for Type, Folder and Status, with Done; one choice for the others). A chip that is narrowing the list is filled in, says what it is set to ("Type: Idea", "Type: 2"), and has an ✕ to clear it. A List / Grid switch sits by the title, as in a folder.
- **Only the cards in the box show at first** (*recommended*); done, archived and draft cards show when picked under Status.
- **Each row shows the card's title, its color down the left, and where it is** (*recommended*): "Today", "Every day" (daily cards), a day of this week ("Saturday"), a later date ("Sat, Dec 19"), a folder ("Someday"), or "Archive", "Done", "Draft". The type name and schedule were not picked.
- *Claude's choices within this:* domain `src/domain/cards/browse.ts` (`browseCards`, `cardWhere`, `matchesSearch`, `DEFAULT_QUERY`). Search covers the title and the notes and checklist text, ignoring case and accents. Due: Overdue, Today (everything on today's tab, daily cards included), This week (on a day tab), No date. Sort: Box order (default: the day a card comes up, today first, then by folder; within a day by type, then title), Title A–Z, Type, Newest first, Recently changed. Unticking every status goes back to "In the box". The grid shows card faces (with metrics); a tap anywhere on a card, or on a row, opens its editor. The List / Grid choice is remembered as the setting `cardsView` (schema v7, list by default). Filters are not remembered between visits. When nothing matches, "No cards match." with a button to clear search and filters.

**D-134 · 2026-12-05 · 7.4 (planning) · user** — **In the card editor, dragging a card to a folder uses the slide-out folders**, popping out from the right as on Today and in the card box, not the tab rail along the bottom. Noted for later at the user's request; planned as Part 7.4, after 7.3. How the rail's other jobs (tapping a tab, showing where the card will be filed) are handled is to be asked then.

**D-135 · 2026-12-05 · 7.2b · user** — **Bulk actions on the Cards page, and 7.2b re-cut.** The user's choices:
- **Selecting** (*recommended*): a **Select** button by the List / Grid switch. While selecting, every row and card face has a checkbox and a tap ticks the card instead of opening it; the top offers **Select all** (the cards shown) and **Done**. Search and filters still work.
- **A bar along the bottom** (*recommended*) with "N selected" and the actions, in thumb reach.
- **Actions:** Move, Change type, Archive / Restore and Delete in 7.2b; turning metrics on or off and **a color of the card's own** (picked from a large palette of color chips, not a full color picker; the user expects many people to want their own card colors) in 7.2d.
- **Changing cards to a Recurring type:** the frequency picker is shown once and applies to **every** selected card, also those that already have a schedule. If some do, a pop-up warns first, modeled on the Windows "file already exists" dialog: **Replace all**, **Keep theirs** (only the cards without a schedule get it), or **Let me decide for each**, which shows those cards one at a time (current schedule beside the new one) with Replace and Keep and a "Do this for the rest" checkbox.
- **Moving done or archived cards** puts them back in the box, active again, in the folder or on the date picked (*recommended*). **Restore** (archived cards) puts them where their type normally goes.
- **Moving daily or recurring cards pauses them** (the user's own answer): see D-136. Until 7.2c builds pausing, a Move leaves them where they are and says so.
- **7.2b is re-cut** (*recommended*): **7.2b** selecting, Move, Change type (with the pop-up), Archive / Restore, Delete; **7.2c** pausing repeating cards (with the Move pop-up); **7.2d** metrics on/off and per-card colors.

**D-136 · 2026-12-05 · 7.2c (planning) · user** — **Pausing a daily or recurring card by moving it.** The user wants any card to be movable; moving a repeating card pauses it and its metrics. Answers so far:
- **A warning first**, in the same pop-up style as D-135: the first such card is shown with **Pause** and **Don't move** (two choices, no "just the next one"), and a "Do this for the rest" checkbox.
- **It comes back on its new day** (*recommended*): moved to a date, or a day or month folder, it is paused until that day, then back on its schedule (a daily card shows every day again; a recurring card comes up that day and carries on from there). Moved to Someday, it stays paused until it is moved to a date or its schedule is edited.
- **Paused days are left out of the metrics** (*recommended*): no squares and not counted.
- Built in 7.2c (data change, metrics and filing rules); anything else is asked then.

**D-137 · 2026-12-05 · 7.2b · Claude** — **How the bulk actions are built** (within D-135):
- **Domain** `src/domain/cards/bulk.ts`, one card at a time: `moveForBulk` (repeating cards and untitled drafts are left out with a reason; done cards reopen; a subtask card of a project still being written stays a draft, as `scheduleSubtask` does), `archiveForBulk`, `restoreForBulk` (daily: every day from today; recurring: next date, or stays archived if its schedule has ended; a subtask card: with its project; others: Someday), `retypeForBulk` (a card in the box is saved as if edited, through `saveCardEditsInRoutine`, so routines and filing follow the usual rules; drafts, done and archived cards just change type in place), `scheduleConflicts`. **A daily card made one-time goes behind Someday**, since a one-time card needs a folder or a date.
- **Store:** `bulkMove`, `bulkArchive`, `bulkRestore`, `bulkRetype(ids, categoryId, rules)` run the existing save paths card by card (each sees what the one before changed, e.g. a routine losing its cards), then record **one `BulkChange`**: every card and routine changed or removed, as it was, and the ids of new ones (a project's new subtask cards), found by comparing the store's immutable lists before and after. `undoBulk` writes those back. Delete is `deleteAll` / `restoreAll` over the existing `deleteCard` / `restoreCard`, restored last-first so a project and its subtask card selected together come back as they were.
- **UI:** selecting hides the List / Grid switch (the row has Select all / Select none and Done instead); only cards on screen count as selected, so a filter never leaves a hidden card in an action; the selection ends after an action, and the toast has Undo. Move uses the slide-out folder menu (today included, Someday pinned as for ideas, Pick a date…; no Archive there, since Archive has its own button). Restore shows instead of Archive when every selected card is archived. Delete has no extra confirmation: Undo is in the toast, as for a single card. A small `ui/Sheet` modal is shared by the Change type sheet and the schedule pop-up.

**D-138 · 2026-12-05 · 7.5 (planning) · user** — **The card types take one row in the card editor.** The user: the five type buttons should only take up one row, *"even if that means that they shrink down to a single letter abbreviation of their type. The real estate is too valuable to have card type buttons taking up 3 rows."* Noted for later at the user's request; planned as Part 7.5, after 7.4 (also about the editor) and after 7.3, which adds custom categories (more types, possibly sharing a first letter). The details are to be asked then.

**D-139 · 2026-12-05 · 7.2c · user** — **How a paused card looks and comes back** (builds D-136). The user's choices:
- **A small dashed tag with a pause icon** (⏸, not the word "Paused"), by the card's type like the "From Sat" tag: the icon and "till Dec 19", or the icon alone when paused in Someday. Screen readers hear "Paused until …". The Cards row shows the icon before where it is ("⏸ Sat, Dec 19", "⏸ Someday").
- **Coming back early** (*recommended*): move it to Today or another day (from the Cards page or its folder), or tap **Resume now** in the card editor, which shows "Paused till Dec 19". Editing its schedule resumes it too.
- **From folders** (*recommended*): a paused card in a card-box folder moves like any card (to another folder or day, or to Today to resume). Unpaused repeating cards in folders keep the pull to an earlier day (D-102). Pausing itself starts from the Cards page.

**D-140 · 2026-12-05 · 7.2c · Claude** — **How pausing is built** (within D-136, D-139):
- **Data:** `Card.pauses` (schema v8): `{ from, until }` in order, `until` exclusive (the day it is back), null = paused until moved to a day; only the last may be open. Kept as history so past paused days stay out of the metrics.
- **Domain** `advance/pause.ts`: `activePause`, `isPausedOn`, `pauseDate` (a date, a dated folder's first day; **Someday counts as no day**, though the tab engine gives it far-off dates), `pauseCard` (re-pausing keeps when the pause started; moved to today or earlier it resumes; the Archive archives), `resumeCard` (daily: Today; recurring: next date from today, done if the schedule has ended), `endPause` (a pause that started today is removed rather than kept with no days). Wired into `placeCard` (a paused daily card waits on its day or folder), `cardMetrics` and `catchUpItems` (paused days skipped), `rollover` (a daily card back from its pause drops the date; a recurring card's unanswered day moves on as usual), `fileNew` (editing keeps a pause unless the type or schedule changes, which ends it), `restoreForBulk` (ends it).
- **On its day**, a paused recurring card comes up on that day even if it isn't one of its usual days; done or skipped there, it goes on to its next usual date.
- **Move:** the pop-up asks only about repeating cards that aren't paused yet and are going to a later day or Someday. A repeating card that isn't paused, moved to today, stays on its schedule (nothing to pause). A paused card moves without asking. The toast says how many were paused ("Moved 3 cards to Saturday (2 paused).", "Paused 2 cards in Someday.").
- **Folders:** a paused card's move uses `pauseCard` (not the pull of D-102), with "Paused “X” till Sat" or "“X” is back on its schedule". **Editor:** Resume now has Undo, and the editor's copy of the card follows both.

**D-141 · 2026-12-05 · 7.2d · user** — **A card's own color, and metrics on or off, in bulk** (builds D-135). The user's choices:
- **Palette: 36 chips, soft and bolder.** Four rows of six soft "card stock" colors (pinks to oranges, yellows to teals, blues and purples, whites and grays), then two rows of six bolder ones, plus **Type's color** to go back to the default. No free color picker (the user: a full hex picker is too many options).
- **Where it is set** (*recommended*): in bulk from the Cards page (**More → Color**), and for one card in the card editor (a **Color** button by the type buttons, folded away until tapped).
- **Where it shows: everywhere** (*recommended*): the card face, its metrics squares (a shade of its color), mini cards (completed pile, dragging), the card edges in the miniature card box, the Cards row stripe and a project's tag on its subtask cards. The type still shows as its label in the corner.
- **Metrics in bulk: On / Off / As in Settings** (*recommended*). As in Settings takes the card's own switch away, so it follows Settings again.

**D-142 · 2026-12-05 · 7.2d · Claude** — **How card colors and bulk metrics are built** (within D-141):
- **Data:** `Card.color` (schema v9), a hex color or null (= its type's), checked by `cardProblems` (`invalidCardColor`). Metrics use the existing card-level override: only `metrics.enabled` is set or removed, other overrides stay (`withMetricsOverride`).
- **Domain** `cards/bulk.ts`: `colorForBulk` (null when nothing changes; a non-hex color is refused) and `metricsForBulk(card, kind, 'on' | 'off' | 'settings')`, which leaves ideas and projects out (`noMetrics`, they have no metrics) and says when a card is already set that way. **Store:** `bulkColor`, `bulkMetrics` through the same `bulk()` / `undoBulk` as the other actions (D-137).
- **Theme:** `cardSwatch(theme, card)` (the card's own color, else its type's; swatches cached per color) replaces `categorySwatch` wherever a card is drawn; `IndexCard` and `MiniCard` take a `color` prop, `boxSections` passes it to the card box. Routine cards keep their type's color (a routine isn't a card). **Text color:** the usual soft ink, else black, else **white** when black doesn't reach 4.5:1 (`inkFor`); on such a dark paper the metrics squares and the skipped gray are lighter than the paper instead of darker. A test checks every chip's text, squares and grays against its paper.
- **UI:** `ui/CardColorPicker` (radios in rows of six; smaller chips in a narrow column via a container query), shared by the bulk `ColorSheet` (a tap applies it) and the editor's `ColorRow` (applied to the card being edited; Save keeps it, as for any edit). The bulk bar gets a fifth button, **More** (Color, Metrics); long labels wrap onto two lines on a phone. `MetricsSheet` marks what the cards already have and says what Settings is now. Toasts: "Changed 2 cards to Seafoam.", "Changed 1 card back to its type's color.", "Turned metrics off for 1 card. 1 idea or project has no metrics."
- **The Color button shares the type buttons' row on a phone** (beside Project), so it adds no height between the card and the tab rail: a taller editor put the drag handle and the rail too far apart for one screen without the page scrolling mid-drag. Open, the chips take a row of their own. On a wide screen it sits under the type column. 7.5 (one row of types) will revisit this row.

**D-143 · 2026-12-05 · 7.2d · user** — **A different mix of card colors** (changes D-141's palette). The user: 36 chips is plenty, but too many light variants looked alike. Now **12 pastels** (one per color family: Blush, Peach, Butter, Mint, Sky, Lavender, White, Sand, Pear, Seafoam, Periwinkle, Silver) and **24 bolder colors** in rows of six: warm brights, cool brights, **neons** (pink, orange, yellow, green, blue, purple) and deep shades (Burgundy, Rust, Olive, Navy, Cocoa, Slate). The exact colors were Claude's choice within that. Technical knock-on: a saturated mid-tone such as Neon purple made the usual "skipped" gray as bright as the paper, so that gray now steps darker until it shows (contrast at least 1.15); the grays of the existing pastels don't change.

**D-144 · 2026-12-05 · 7.2d · user + Claude** — **Text on the darker card colors stays easy to read.** The user asked whether some darker chips need white text. Measured: every chip met WCAG AA (4.5:1), but five were borderline (Ocean 4.56 and Olive 4.65 with black, Magenta 4.67 and Rust 4.96 with white, Teal 5.42 with black, which looked heavy). Claude darkened those five a little (Teal `#1e6e6c`, Ocean `#2f66a3`, Magenta `#a3407e`, Rust `#a34722`, Olive `#5d6a22`) so white text wins clearly, and changed `inkFor` to pick black or white by whichever reads better (before: black whenever it reached 4.5). Now eleven bold chips use white text (Teal, Ocean, Indigo, Violet, Magenta, Burgundy, Rust, Olive, Navy, Cocoa, Slate), and every chip reads at 5.3:1 or better; the theme test asks for at least 5.

**D-145 · 2026-12-05 · 7.3a · Claude** — **Cards behind a month tab when the Jan–Dec tabs are turned off.** A card filed behind a month tab (undated) would otherwise vanish from the box when the user turns the month tabs off in Settings. It now shows behind the season that holds that month (March → Spring, December → Winter). The card keeps its month tab, so it goes back when the tabs are turned on again, and the month bucket rules (D-062) still move it to Next month and This month on time. Done where cards are placed (`placeCard`), so nothing is rewritten in storage.

**D-146 · 2026-12-05 · 7.3a · user** — **The Settings page layout and two controls.** The user's choices (each was the recommended option unless noted):
- **One scrolling page with headings**: Today, Cards, Calendar, Metrics (Colors, Categories and Backup come in 7.3b and 7.3c).
- **Card text size: a slider** from 75% to 200% in 5% steps, with a sample card underneath that follows it (the user picked the slider over five named steps).
- **Cards on one screen: a − / + stepper** from 4 to 16 (default 8).

**D-147 · 2026-12-05 · 7.3a · Claude** — **How 7.3a is built.** 7.3 split into 7.3a–c (agreed with the user). The card text size is a theme CSS variable, `--card-text-scale`, from `Settings.fontScale` (clamped to 0.75–2). It multiplies the card title and details sizes, not the small corner label, the metrics or the mini cards. Routine cards keep their own text size (D-108). The sample card sets the variable itself, so it follows the slider straight away. Every change saves at once, like the rest of Settings. A stored cards-per-view outside 4–16 (only ≥ 1 is checked) is shown as it is and moves into the range with the first tap. New `ui/Stepper` (44 px buttons, the number read out politely). The review day is saved now but used only from Phase 9.

**D-148 · 2026-12-05 · 7.3a · user + Claude** — **Routine cards follow the card text size unless they have their own.** The user: when no routine size is chosen, routine cards should follow the global size in Settings. A size the user did choose stays, but changing the global size should tell the user and offer to apply it to routines too. The user chose **a note under the slider** (recommended; over a toast or a dialog): *"Routine cards keep their own text size (large)."* with a **Use card text size for routines too** button. It shows only after the slider moves on that visit, and stays until the user acts or leaves. *Built (Claude):* `routineTextSize` gains `asCards` (**Same as card text**), the new default; schema v10 changes a stored `medium` to `asCards`, because medium was the old default and looks the same as 100%. A small or large size stays. `asCards` scales medium (32 px lines, 0.9375 rem text) by `fontScale` (`routineText` in `features/today/routineCardSize.ts`), and the routine card's room on the table (`useRoutineCapacity`) follows it, on Today and in catch-up.

**D-149 · 2026-12-05 · 7.3a (planning) · user** — **Top, middle and bottom of the Today table, logged for later** (WISHLIST "Added later" 2; PLAN Phase 12+). The Today table gets three areas. Dragging a card into an area puts it there, and a daily or recurring card remembers its area for next time; every drag updates it. Condense keeps areas, with no blank space between them. The goal is cards in the rough order of the day (evening cards shouldn't come first). Not scheduled. The user is open to better ideas; Claude's, to offer when it is designed: Morning / Afternoon / Evening names (or names the user picks); an area choice in the editor as the tap alternative to dragging; one-time cards keeping an area too; a faint label or thin rule at each area's first card; ordering within an area. *Data note (Claude):* a later optional `Card.dayPart` field fits the current model, so nothing is needed now.

**D-150 · 2026-12-05 · 7.3a (planning) · user** — **One-time cards start in the middle of Today** (adds to D-149; WISHLIST "Added later" 2.4). When the Today table has top, middle and bottom areas, one-time cards appear in the middle area by default. Still open for when it is designed: whether dragging a one-time card to another area sticks for the rest of that day, and where ideas, projects and routine cards start.

**D-151 · 2026-12-05 · 7.3a (planning) · user** — **Where the other cards start on Today, and how long a drag lasts** (answers D-150's open questions; WISHLIST "Added later" 2.4–2.5). **Ideas, projects and routine cards** also start in the **middle** area. A **one-time card** dragged to another area **stays there for the rest of that day**. The user: *"The idea is to get your day organized the way you want to see it for the rest of the day."* *To confirm when designed (Claude's reading):* ideas and projects, which don't repeat, work like one-time cards (a drag lasts the day); a routine comes back every day like a daily card, so a drag sets its default area for next time.

**D-152 · 2026-12-05 · 7.3b · user** — **Card types and tab colors in Settings.** The user chose the recommended option each time:
- **Cards with their own color keep it** when their type's color changes (confirms D-141). There is **no "clear every card's own color"**: the Cards page already does that (select, More → Color → Type's color). A type's sheet says how many of its cards have their own color.
- **Layout:** a **Card types** section lists every type as a row (color chip, name, "Built-in" or "Works like Recurring · new cards: Every week"); a tap opens a sheet to edit it; **+ Add a card type** is at the end. A **Tab colors** section lists Days of the week, Future dates and Archive.
- **Palette:** the 36 card color chips (D-143) plus **Default** for built-in types and tabs. No free picker. A type of the user's own has no Default, so it always has a color (a free pastel is picked to start).
- **Built-in types keep their names**: only their color (and Recurring's default frequency) changes. Types of the user's own can be renamed.

**D-153 · 2026-12-05 · 7.3b · user** — **A type's default frequency is a simple rule from today** (WL 5.9): None, Every day, Every week, Every month, Every year, the same as the editor's quick choices (e.g. Every week on a Thursday is "Weekly on Thu"). Only types that work like Recurring have one, built-in Recurring included. A card given that type in the editor starts with that rule if it has no repeat yet; a repeat it already has stays.

**D-154 · 2026-12-05 · 7.3b · user** — **Deleting a type of the user's own moves its cards first.** The sheet asks "6 cards are Chores. Move them to:", preselecting the built-in type it works like, then **Delete and move 6 cards**. A toast says what happened, with Undo. *Claude:* only types that work the same way are offered, so the cards keep their schedules and nothing about them has to be asked; every type has at least its built-in one to go to. Drafts, done and archived cards move too.

**D-155 · 2026-12-05 · 7.3b · Claude** — **How 7.3b is built.**
- **Domain** `cards/categories.ts`: names are trimmed, at most 24 characters, unique ignoring case among all types (built-in included). A type's kind (what it works like) is chosen when it is made and **can't be changed later**, because its cards' schedules depend on it; the sheet says so. `typeChange` gives the editor the new type and, when the card has no repeat, the type's default rule (`defaultRuleFor`, from `recurrencePresets`).
- **Data:** `categories.deleteMovingCards(id, toId, updatedAt)` moves the cards and deletes the type in one transaction and returns the cards as they were; `restore` puts both back (Undo). No schema change: `Category` already had `color` and `defaultFrequency` (part 2.1).
- **Store:** `addCategory`, `editCategory` (shown at once, like the other settings), `deleteCategory`, `undoDeleteCategory`. The theme already follows category colors and `Settings.tabColors`, so cards, mini cards and dividers change at once.
- **UI:** a type's sheet edits a draft (Save / Cancel), so a half-typed name never shows on cards; a tab's sheet applies a chip at once (Done closes). `CardColorPicker` takes `defaultLabel` and `noDefault`.

**D-156 · 2026-12-05 · 7.3c · user** — **Backup in Settings** (builds on D-067). The user chose the recommended option each time:
- **A Backup section, last on the page**, with **Export my data** and **Import a backup…**, and under them **Last exported Dec 1, 2026.** (or **Not exported yet.**). No reminders to export; nudges belong to Phase 9.
- **One summary sheet before an import:** *"Import this backup?"*, then what the file holds (*"Backup from Dec 1, 2026: 42 cards, 3 routines and 2 card types of your own."*), then what it replaces (*"Importing replaces everything you have now: 57 cards and 4 routines, and all your settings."*). Buttons: **Export my data first** (it then reads *Exported ✓*), **Replace my data** (red) and Cancel.
- **Undo after an import:** the toast *"Imported 42 cards from the Dec 1, 2026 backup."* has Undo, which puts everything back as it was just before. The copy goes when the toast closes.
- *Claude, wording:* a file that can't be used opens *"Can't import this file"* with the reason: not a Digital Tickler backup, made by a newer version (update the app), a version this app doesn't know, or damaged.

**D-157 · 2026-12-05 · 7.3c · Claude** — **How backup is built.**
- **Export** is `exportBackup` (part 2.5) as a JSON file named `digital-tickler-backup-<date>.json`, saved by the browser's download. The time goes to `meta.lastExported`, which isn't in backups and survives an import.
- **Import:** the file is read and fully checked first (`parseBackup`, which now also returns the backup's `exportedAt`), so the sheet can show what's in it and a broken file is refused before anything is asked. Replace my data runs `importBackup` (one transaction, all or nothing), then loads everything again as on a fresh open (`startDay`), so a backup from an earlier day rolls forward to today as usual.
- **Undo** uses a snapshot taken just before: a full export plus the app's own bookkeeping that isn't in backups (today's pile and gaps, catch-up), so Undo restores exactly. The snapshot is only in memory.
- The state layer imports `parseBackup` and `backupToJson` from `src/data` (pure functions, no database), and the repositories gain `backup` for everything that touches the database.

**D-158 · 2026-12-05 · 7.4 · user** — **The tab rail leaves the card editor.** Asked how the rail's other jobs are handled once dragging uses the slide-out folders (D-134), the user chose the recommended option: remove it entirely. Dragging the card (or a project's subtask line) slides the folders out from the right, as on Today. Tapping to file uses the quick-date chips and the Date field, and the Date field's hint says where the card will go. A season, or Someday, is reached by tap through a date in its range (or File, for ideas and projects, which go to Someday by default). The wide-screen layout drops the rail column, except for daily cards, which keep the routines rail.

**D-159 · 2026-12-05 · 7.4 · Claude** — **How the editor's slide-out folders are built.** The editor reuses `FolderMenu` in drag mode inside its own `DndContext`, so the folders are droppables with their tab ids and the existing drop handling (`onFileIn`, `onDropLine`) is unchanged. The folders are `subtaskMenuTabs` (today, then every later folder; ideas and projects get Someday pinned), the same set the rail offered. A new `offersToday` prop lets the menu show today's folder, which the rail offered too. Its heading is "File “…” in…" for the card and "Schedule “…”" for a subtask line. Like Today, the editor re-measures droppables while dragging, since the folders slide in after the drag starts. Daily cards don't open the folders: they still drag onto routines. RTL tests drive a real dnd-kit mouse drag through a shared helper (`src/test/carry.ts`), which gives the aimed folder a box under the pointer and waits out dnd-kit's 50 ms click guard after the drop.

**D-160 · 2026-12-05 · 7.4 · user** — **Someday is pinned below the folder list for every card, everywhere** (extends D-115, which pinned it for ideas and projects only). The user expected Someday always to be in view at the bottom of the slide-out folders. Asked how far that goes, they chose the recommended option: every card type that is offered Someday, in the card editor, on Today, in catch-up and in the card box. `menuFolders` no longer takes the card's kind: it pins Someday whenever it is among the folders offered. Pulling a card to an earlier day (D-102) offers only day folders, so nothing is pinned there.

**D-161 · 2026-12-05 · 7.5 · user** — **Card type buttons in rows of five on a phone** (builds on D-138). The user's choices:
- **Labels:** full names when they fit, otherwise short labels: one letter each for the built-in types (D R O I P), two or more when types share a first letter (e.g. Pr and Pe for Project and a custom Pets). The card's own corner label still names the type picked.
- **Rows:** at most five types on a row on a phone. The built-in types fill the first row, and custom types go on a second row of up to five. *Claude's reading:* more than ten types would give a third row in the same pattern.
- **Color:** at the end of the first row as a swatch and ▾ only, still named "Color: …" for screen readers. Opened, its chips take a row of their own under the types.
- *Claude's choices within this:* on a wide screen the types stay a column beside the card with full names (it uses no extra height). Labels come from `typeAbbreviations` in `src/domain/cards/typeLabels.ts`: each type takes its shortest label no other type has at the same step (first letter; then initials for names of two or three words, or two letters; then three letters, and so on), ignoring case, with the whole name when nothing shorter tells them apart. The picker measures whether every full name fits its button (equal columns, so the result can't flip back and forth) and shows the short labels if any name doesn't. Built-in types are sorted first, so custom types always start the second row. Each button keeps its full name as its accessible name and tooltip.

**D-162 · 2026-12-06 · 8.1 · user** — **Cards/Zones, and the creation chooser** (WL 7.1, 7.2). The user's choices:
- **+ New card still goes straight to the card editor.** The chooser is not in front of it.
- **"Cards" in the top bar becomes "Cards/Zones".** It opens the wish list's half-and-half landing page: **Cards** (a picture of one index card, "Every card, to find and change") opens the card list as before, and **Zones** ("Lists of tasks for one area or group", worded by the user so zones read as more than housecleaning) opens the zones. Zone creation and management are reached from there.
- **The halves are side by side on every screen size**, phones in portrait included. They stay simple (a picture, a name, one line) so they aren't crowded; the pages they open have the full width.
- **The Zones picture is animated:** a dozen little cards drift in and settle into three neat groups with just their top edges peeking out, as zones group cards together. It plays when the page opens and again on hover or focus; with reduced motion the groups are simply there.
- **The app calls them "Zones"** ("+ New zone").
- *Claude's choices within this:* routes `#/cards` (landing), `#/cards/all` (the card list) and `#/zones`; the top-bar link stays current on all three, and the two lists get a "‹ Cards/Zones" back link (a new optional `back` on `Page`). The Zones page in 8.1 lists zones by name with "N tasks, M with cards" (`src/domain/zones/summary.ts`; a task counts once its card still exists) or explains zones when there are none. Making and opening a zone come with 8.2. The store now loads the zones. On narrow phones the top bar's spacing tightens so the longer "Cards/Zones" label still fits on one line with Settings.

**D-163 · 2026-12-06 · 8.2 · user + Claude** — **The zone page** (WL 7.11.2–4). The user's choices (the recommended option each time, except the card mark):
- **One line per task:** the task's text, a D / W / M switch for how often, and the card mark, lined up like the wish list's table, with nothing scrolling sideways on a phone.
- **Adding:** there is always an empty line at the bottom; typing in it makes a task, and Enter moves on to the next line, so a long list can be typed straight through. New tasks start as Weekly.
- **Saving:** every change is saved as it is made. Delete zone sits at the bottom, with Undo.
- **Card mark:** ✓ opens the task's card; – means no card yet. **Renaming a task renames its card** (the user's choice over "edits stay here"); changing D / W / M doesn't touch the card's schedule.
- *Accepted with the plan:* "+ New zone" on the Zones page opens a new zone with its name ready to type; it is saved once it has a name, and leaving it unnamed keeps nothing. The zone's color uses the card color chips plus "No color", folded away like the card editor's. A task is removed by clearing its text or with its ×; its card stays in the box, no longer in the zone, and Undo is offered. Deleting a zone keeps its cards too. "Create cards" comes with 8.3.
- *Claude's choices within this:* pure steps in `src/domain/zones/editing.ts`; the store shows each change at once and saves zone writes one after another, so a quick run of edits is saved in order (a zone whose name is blank mid-typing isn't written; an emptied name goes back to the last one when the field is left). The card follows its task's title when the task field is left, in one transaction with the zone (`zones.saveWithCards`). A removed task's card loses its `zoneId`; Undo gives it back (or brings the task back without a card if the card was deleted meanwhile). Routes `#/zone/<id>` and `#/zone/new`; the new zone's address is swapped in place, so typing isn't interrupted.

**D-164 · 2026-12-06 · 8.3 · user** — **Creating a zone's cards, and the review** (WL 7.11.5–6). The user's choices:
- **Card types:** Daily tasks become Daily cards (they show every day and can join routines); Weekly and Monthly tasks become Recurring cards repeating every week or every month (recommended).
- **Which day, until moved:** all on one day. Weekly cards repeat on the last day of the week (or of next week), monthly cards on the last day of the month (or of next month). *Not the recommended option (spread across the period).*
- **Moving cards:** as on Today, holding a card slides the folders out from the right to drop it on; tapping a card opens the same folders (recommended over a fixed tab rail).
- **Leaving early:** nothing is made until File. Going back leaves the tasks without cards, and Create cards can be pressed again later (recommended).
- *Claude's choices within this:* "Create N cards" sits under the task list (turned off, with a hint, when every task has a card or there are none). The review page "New cards for <zone>" shows the sections Today / This week / This month (only those with cards), each heading with a two-option switch beside it (Today | Tomorrow, …) and a line saying how its cards repeat ("Every Saturday, starting Sat, Dec 12."). The sections alternate a lighter and darker shade. A card put in a folder moves to a last section, "In folders you chose", labelled "→ Wednesday", and tapping it again offers "Back to This week". File reads "File N cards", along the bottom; it goes back to the zone page with "Filed N cards for “Kitchen”" and Undo. The new cards take the zone's color (none: their type's color). Archive isn't offered.

**D-165 · 2026-12-06 · 8.3 · Claude** — **How zone cards are made.**
- Pure steps in `src/domain/zones/generate.ts`. A task gets a card when it has text and no card, or its card no longer exists. A card put in a folder starts on that folder's first day if it is daily and on its last day if it repeats, as the sections do; a picked date is that date. Weekly rules repeat on the start's weekday (week start from Settings); monthly rules on its date, with a month's last day stored as day 31 so it stays on the last day in short months.
- File goes through the editor's own filing (`fileNewCard`), so the cards are filed exactly like ones made one at a time. A daily card starting later (Tomorrow, or a later folder) is paused until that day (D-136), so it records no skips first; a card put in Someday is paused there until moved to a day, with a rule ready.
- The store writes the cards and the zone's links in one transaction (`zones.saveWithCards`). Undo deletes the new cards (`cards.change`, which also clears them from their tasks) and clears the links in the store. The drafts are made once when the review opens; nothing is stored before File.
- Also in this part: the zone's name shows under the card's type on card faces (WL 7.4.2) through `useZoneName`, and the card list gains a Zone filter (`CardQuery.zoneId`), which part 7.2a left for Phase 8.

**D-166 · 2026-12-06 · 8.3 · Claude** — **Room to spare in the phone top bar** (fixes D-162 on CI). The app uses the device's system font. CI's Ubuntu runner falls back to a wider font than this container's, and at phone width the top bar had only about 2 px to spare, so it wrapped onto two lines and `e2e/cardsZones.spec.ts` failed on every push since 8.1. On narrow phones (≤ 26rem) the bar's spacing is a little tighter, the mini card box is 48 px wide instead of 56, and the links never wrap. That leaves about 26 px to spare with DejaVu Sans (about 8% wider text). The look is otherwise unchanged. Also in this fix: `e2e/routines.spec.ts` checks the newest "Added to …" toast, since the previous one can still be sliding out (a test race seen once in CI).


**D-167 · 2026-12-06 · 9.1 · user + Claude** — **How the weekly review is offered** (WL 8.9). *The user's choices (the recommended option each time):*
- **A banner on Today**, like the catch-up banner: "Weekly review: N cards to look over." with **Not now** and **Review**. Today stays usable. The other options were opening the review automatically, or a small badge in the top bar.
- **On offer from the review day until the next one.** A review opened later in the week is still that review day's review. **Not now** hides the banner until tomorrow (with Undo). A new review day replaces an old review that was never done (D-063: only the current review).
- **No on-demand review** for now: there's no starting a review on other days.

*Built (Claude):*
- Domain (`@domain/advance/review.ts`): `currentReviewDate` (the latest review day on or before today) and `pendingReview` (the current review, unless it's done or has no cards). A review opened late keeps its review day's **sections and skip rules** but places cards **where they are now** (`reviewSections`' new `placedOn`), so they match the card box. `finishReview` gives **no skip to a card filed after the review day**. Example: a card filed in Next week on Monday and kept at Sunday's review finished on Tuesday gets no skip, and neither does a Next month card that moved to This month on the 1st.
- **The very first open marks the current review as done**, so a new user isn't offered a review from before they started. This works like catch-up's first day (D-085).
- Meta keys `reviewDoneOn` (the review day of the last finished review, written by Finish in 9.2) and `reviewSnoozedOn` (the day Not now was tapped). Neither is in backups, like `catchUpFrom`. Store: `reviewDoneOn`, `reviewSnoozedOn`, `snoozeReview` and `undoSnoozeReview`. Selectors: `currentReview` and `showsReviewBanner`.
- Route `#/review` (`features/review/ReviewPage`): one section per folder up for review, alternating lighter and darker, with the cards as mini cards (a tap opens the editor). Sections that skip say "Cards left here get a skip." When nothing is on offer, the page gives the next review's date. Moving cards, collapsing sections and Finish come in 9.2.

**D-168 · 2026-12-06 · hotfix · user + Claude** — **The Finished today sheet crash** (WISHLIST "Added later" 3). *The user* reported the crash, asked for the fix straight away rather than with Phase 9, and agreed to the fix proposed: upgrade the saved copies, an error screen instead of a blank page, and a regression test. *Claude* chose the details:
- **Cause:** the Today table in `meta` keeps a copy of each finished card (`finished[id].before`) for Put back. Schema migrations upgrade the cards table but not these copies. A daily card finished on the Phase 6 version, before Phase 7 (v8, `pauses`) was deployed the same afternoon, made the sheet's "back to" lookup (`placeCard` → `activePause`) throw.
- **Fix:** `upgradeCard` (`@domain/model/card`) fills in the fields an older copy lacks, from the same defaults `createCard` uses (now shared as `cardDefaults`). `tableFor` upgrades every copy when the table is loaded and drops copies it can't read (not an object, no id or type, or failing `cardProblems`). Their cards stay on the piles, without Put back. A table that's already current comes back as the same object.
- **Error screen:** `app/ErrorBoundary` wraps the current screen (it resets when the hash changes, and the top bar stays usable) and the whole app. It shows "Something went wrong", "This screen couldn’t be shown. Your cards are safe.", Reload, and the error's message under Details.
- **Branch:** this fix isn't part of a phase, so it has its own branch, `hotfix-finished-sheet-crash`, made from `main`, with a PR to `main`. The rule of one branch per phase (CLAUDE.md §3) doesn't cover hotfixes. The user asked for the fix to reach `main` on its own.

**D-169 · 2026-12-06 · 9.2 · user + Claude** — **The weekly review screen** (WL 8.9.2–5). *The user's choices:*
- **Moving cards works like the zone review** (recommended): hold and drag a card and the folders slide out from the right; or tap the card and choose from the same menu. There's no always-visible tab rail (the wish list's first idea), so it matches D-158 and D-164.
- **A move happens right away, with Undo** (recommended), like moving a card from an opened folder. Leaving halfway loses nothing.
- **After Finish, the screen shows a summary** (the user's choice over the recommended toast and return to Today). It says "Review done", lists the cards that got a skip, says how many stayed and how many were moved, and has a Back to Today button.
- **Mini cards** (recommended). A tap opens the folder menu, which on this screen has an **Edit card** button.

*Built (Claude):*
- **Sections:** each section has its folder's divider as a **mini tab on its side at the left**, in the tab's color. Tapping it folds the section away and back (`aria-expanded`). Folding isn't remembered. The hint counts the cards that would really get a skip: "Cards left here get a skip." when all of them would, "N cards left here get a skip." when only some would, and no hint when none would. Dated cards and cards filed after the review day get no skip (`skipsIfKept`, the same rule `finishReview` uses).
- **Moved cards** leave their section and are listed under **"Moved this review"** ("These don't get a skip."), each with "→ <folder>". They get no skip wherever they went, even into another section that's up for review.
- **Moves are stored** in meta `reviewMoves` (`{ reviewDate, cardIds }`, not in backups), once per move, so Undo takes back one move. They survive a reload, and moves from an earlier review are ignored. Store: `moveInReview` (uses `moveInBox`, so a repeating card is pulled to an earlier day, and a paused one is paused or resumed, D-102, D-139), `undoMoveInReview`, and `completeReview`. `completeReview` applies `finishReview`, saves the cards and skip records (dated on the review day), sets `reviewDoneOn`, clears the moves, and returns the summary.
- **No Undo after Finish:** the summary has no way to take the review back. A wrong skip can be cleared from the card's metrics, as usual.

**D-170 · 2026-12-06 · 9.3 · user + Claude** — **The "hard to start" nudge** (WL 8.10). *The user's choices:*
- **A skip counts the same wherever it came from:** a tap on Today or Catch-up, or a card left in a folder at a weekly review (D-062). So "every third skip" covers "third stay through a review".
- **Counting:** skips since the card was last done or last asked about; the question comes at the third (recommended).
- **Review skips:** the question isn't asked mid-review; the summary marks such cards "Looks hard to start" with a **Break it up** button that opens it (recommended).
- **"Yes, make it a series of tasks":** type the steps, one per line. Each becomes a one-time card, **all behind Next week**. None goes in Tomorrow, so the user gets a clean shot at deciding when to start (the user's change to the recommended option). The original one-time card is marked done.
- **"Yes, make it a project":** the card's editor opens as a project with an empty checklist line; nothing changes until Save (recommended).

*Built (Claude):*
- Domain `@domain/advance/hardToStart.ts`: `looksHardToStart` counts skip records made after the later of the last completion and the card's new `nudgedAt` (schema v11, `null` by default), and asks at 3 or more. A skip missed elsewhere still triggers the question at the next one. Only active one-time and repeating cards that aren't subtasks are asked about (dailies, ideas and projects never are).
- **The question counts as asked as soon as it's shown** (`nudgedAt` is set), whatever the answer, so "No, just skip" waits for three more skips.
- `breakIntoSteps`: the steps take the original's color and zone. A one-time original becomes done with no completion record (it wasn't really done, so its metrics don't count it). A **repeating original keeps repeating** unchanged, and the steps page says so. Undo (from the "Made N cards in Next week" toast) deletes the steps and restores the original.
- `projectDraft`: a repeating card turned into a project drops its repeat.
- Routes `#/card/<id>/steps` (`StepsPage`) and `#/card/<id>/project` (the editor). `HardToStartDialog` is shared by Today, Catch-up and the review summary; Escape or the backdrop means "No, just skip".

**D-171 · 2026-12-06 · 9.4 · user + Claude** — **A setting for the "hard to start" nudge** (WL 8.10; WISHLIST "Added later" 4). *The user asked* for the number of skips to be configurable, and reachable quickly from the question. *The user's choices (the recommended option each time):*
- **A new Nudges section** in Settings (after Calendar): "Ask when a card looks hard to start" (on by default) and, while it's on, "Ask after N skips" with − and + (2 to 10, 3 by default), with the hint "Skips since the card was last done or last asked about."
- **"Asked after N skips · Change"** under the question's buttons. Change closes the question (the skip has already happened) and opens Settings at the Nudges section.
- **Added to the open Phase 9 PR (#11)** as part 9.4, rather than after it merges.

*Built (Claude):*
- `Settings.hardToStart: { ask, afterSkips }`. It's added by the v11 migration, which isn't on `main` yet, so there's no v12. Turned off, no card is asked about and `nudgedAt` isn't touched, so skips made while it was off count when it's turned back on. The number is kept while the nudge is off. A stored value only needs to be a whole number ≥ 1 (the 2–10 range is the stepper's).
- Route `#/settings/<section>`: Settings scrolls the section's heading into view and focuses it. Only `nudges` is linked for now.


**D-172 · 2026-12-06 · 10.1 · user + Claude** — **Classic tickler mode** (WL 4.2). *The user's choices (all the recommended options):*
- **Tabs:** 1–31 (pink), January–December (blue), **Someday and Archive**, as in Days + Seasons.
- **Rolling month:** today's tab and the tabs after it are this month; tabs for earlier days hold next month's dates. A tab whose day doesn't exist that month (31 in a 30-day month, 29–31 in February) has no date. The rest of next month goes behind its month tab, then the months after it.
- **No Next week tab, so "next week" means 7–13 days out:** the weekly review shows the day tabs for 7–13 days after the review day, plus next month's tab when that month starts in the coming week. The **Next week** quick chip files on the day a week from today. **Break into steps** files the steps a week from today.

*Built (Claude):*
- `@domain/tabs/classic.ts` (`classicMode`), plugged into the tab engine. Tab ids `d1`–`d31` and the existing `jan`–`dec`. The day tabs run from today to the day before today's day-of-month next month, or to the end of next month when it lacks that day (from Jan 31: Jan 31 and all of February). **Month tabs reach 12 months ahead**, so this month's own tab is next year's month, with Someday after that. That's one month more than Days + Seasons (D-055), so that each of the twelve month tabs has a month. `showMonthTabs` is ignored: the months are always there, and Settings hides that switch in Classic. The every-date property check runs on Classic too.
- **Filing behind a day tab** gives the card the next date with that day of the month (`nextDateWithDay`). A tab with no date this time round gives the next month that has the day.
- **Month tabs at month start:** an undated card behind a month tab waits there until its month starts. Then it comes to today's tab (`needsReschedule`, still behind its month tab) to be given a day, as cards are sorted out of a paper month tab. `advanceBucket` and `rollover` take the mode for this.
- **Folders when dragging off Today:** the coming days in date order, then the months, then Someday. Day tabs with no date this time round are left out.
- **Wording:** in Classic the steps page says "Each becomes a card a week from today", and the toast says "Made N cards a week from today". The week-start hint is "Sets the day a week begins."
- **First run:** Classic can be chosen. Daily / Weekly / Monthly is still "Coming soon" (10.2). Changing mode later is 10.3.

**D-173 · 2026-12-07 · 10.2a · user + Claude** — **Daily / Weekly / Monthly mode** (WL 4.3). *The user explained* that this layout organizes **how often** things are done, not when: tasks done every day, once a week or once a month, with no hard dates. *The user's choices:*
- **Tabs:** Daily (pink), Weekly (a new **warm white** tab color, which can be changed like the others, D-072), Monthly (blue), Someday and Archive.
- **Nothing comes to Today on its own**, except daily cards, which live there. The user pulls a Weekly or Monthly card to Today when they choose.
- **Optional schedules:** by default a Weekly or Monthly card has no schedule. A card *can* have one ("Mondays", "the first Friday"); it then **comes to Today on its day** by itself.
- **A pulled card:** done, it goes back behind its tab and counts as done. If the day ends first, it goes back quietly, with no skip unless the user taps Skip.
- **Quick-file chips:** Today · Daily · Weekly · Monthly (no Next week / Next month). Today makes a one-time card for today; Daily a daily card; Weekly and Monthly a repeating card behind that tab, with no schedule. The chip sets the card's type.
- **Done this week or month (added by the user):** a card done from Weekly shows a shade darker until the week ends; one from Monthly until the month ends; then the colors reset. **Done cards move to the bottom of their tab**, so the ones still to do stay at the top.
- **Weekly review:** shows Weekly every week, and Monthly at the month's last review. Cards left where they are get no skip.

*Built (Claude), the rules (10.2a):*
- `@domain/tabs/broad.ts` (`broadMode`). Tab ids `daily`, `weekly`, `monthly`, `someday`, `archive`; new tab color id `weekly` (default `#f3ead6`, a shade deeper than the One-time card's warm white so the divider shows). Since the engine needs every date to have a tab, the tabs also stand for dates: Daily today, Weekly the next 7 days, Monthly to the same date next month, then Someday. They only matter for dated one-time cards. The week start and the month-tab switch don't change the tabs.
- **Data:** a Weekly or Monthly card is a recurring card behind `tabId: 'weekly' | 'monthly'` (its home). With no schedule it has `recurrence: null`, which `finishProblems` now allows behind those two tabs only. With a schedule it keeps its home tab and is dated with its next day (`fileNewCard`). Moving it between Weekly and Monthly keeps its day. No schema change.
- `@domain/advance/frequency.ts`:
  - `homeTab`: the card's tab, or for a card with only a schedule, the one that suits it: up to weekly → Weekly, otherwise Monthly.
  - `pullToToday` dates a card with no schedule today, still behind its home. A scheduled card is pulled with `pullCard` (D-102).
  - `backHome`, and `moveRepeatingInBox` for moves from an opened folder.
  - `doneThisPeriod`: a completion since the start of the week (by "Week starts on") or of the month.
  - `periodRecordsFrom`: the earlier of the two starts.
  - `bucketOrder`: still-to-do first, done at the bottom, each keeping table order.
- **Placement:** a scheduled card waits behind its home until its day, however far off, then shows on Daily. **Nothing moves on its own** (`advanceBucket`). **Rollover** sends an undone pulled card home with no record, and a scheduled card moves on to its next day as usual (D-063).
- **Completing or skipping** a card with no schedule records it on today and sends it home. Daily as a target means today.
- **Dragging off Today onto Weekly or Monthly** *(Claude's choice, to confirm in 10.2b)*:
  - A card the user pulled goes back **with no skip**: pulling it was a choice, and so is putting it back.
  - A card that came on its scheduled day is skipped, as any card due today.
  - Folders offered: Weekly, Monthly and Someday. Repeating cards get only Weekly and Monthly.
- **Break into steps** puts the steps behind Weekly (Claude's choice; the user wasn't asked).
- **Store:** `periodRecords`, the records from `periodRecordsFrom` to yesterday. Loaded with the day, kept up to date by every change, and reloaded when the week start changes. `folderCards` takes records and sorts done cards to the bottom; the folder screen passes them.
- **Settings:** the Weekly tab color row shows only in this mode. The darker shade, the editor, pulling from a folder by tap, and first run come in 10.2b.

**D-174 · 2026-12-07 · 10.2b · user + Claude** — **Daily / Weekly / Monthly: colors, the editor and first run.** *The user's choices:*
- **Card colors, in this mode only:** Daily **yellow**, Weekly **blue**, Monthly **white**; ideas a soft **lavender** here (so they don't clash with Daily yellow). **The tabs match the cards.** The other modes keep their colors. This replaces D-173's warm-white Weekly tab.
- **The type row:** Daily · Weekly · Monthly · One-time, then Idea, Project and custom types. Weekly and Monthly *are* the card's type, not a separate frequency choice.
- **An optional day:** a Weekly card can be given days of the week ("Mondays"), a Monthly card a date ("the 3rd") or a day ("the first Friday"). With a day, it comes to Today by itself on that day. With none, it waits until the user pulls it.
- **The Repeats button is removed** from the editor's bottom tray in every mode (the quick fix of 2026-12-06): the schedule is already in view.
- **Chips:** Today · Daily · Weekly · Monthly. Today files for today only; the others file behind that tab and set the type.
- **For 10.2c (agreed now):** done cards a **medium** shade darker, plus "✓ done this week / month"; dragging a pulled card back onto Weekly or Monthly gives **no skip** (confirms D-173); metrics count **weeks or months done**; the folder's choice to pull a card is worded **"Do it today"**.

*Claude's choices:*
- `@domain/cards/typeOptions.ts`: `typeOptions(categories, mode)` splits Recurring into `recurring:weekly` / `recurring:monthly` in this mode. `typeKeyOf` gives the picked one. `frequencyChange` sets the tab, clears the date, and keeps a schedule only if it suits the tab (a weekly rule for Weekly, a monthly one for Monthly). Picking another type takes the card out of a Weekly/Monthly tab. `typeName` gives the corner label ("Weekly" / "Monthly"), and is used on Today, the folders, Cards, Catch up and the editor.
- `weeklySchedule(days, today)` and `monthlySchedule(pattern, today)` in `@domain/recurrence/editing.ts`; `FrequencySchedule` in the editor in place of the full recurrence picker for Weekly/Monthly cards in this mode.
- Theme: tab color ids `daily`, `weekly`, `monthly` (`#f5e39a`, `#bfd7f1`, `#faf6ec`); `Theme.mode` and `Theme.frequencies`; `typeSwatch` and `cardSwatch` take the card's tab. Tab colors in Settings list Daily, Weekly, Monthly, Someday and Archive in this mode.
- The Weekly and Monthly **card** colors can't be changed in Settings yet (only their tabs can). A custom color the user gave a type still applies in every mode.
- A one-time card in this mode keeps the "Pick a day…" calendar button, since it can still have a date.
- First run offers the mode, with sample tabs in its own colors.

**D-175 · 2026-12-07 · 10.2c · user + Claude** — **Daily / Weekly / Monthly: the folders.** *The user's choices (asked in 10.2b, D-174):* a card done this week or month shows a **medium** shade darker plus a **"✓ Done this week / month"** tag until the period ends; the folder's choice to bring a card to Today is **"Do it today"**; a pulled card dragged back gets **no skip**; metrics count **weeks or months done**.

*Claude's choices:*
- **Shade:** `doneSwatch` in the theme: the paper 9 points darker and 14 points less saturated (the sample the user picked), lighter instead on a dark paper. `IndexCard.done` (`data-done`), `TodayCard.done` (the tag, in the corner where "From Sat" goes). The list view shades the row and shows "✓ Done this week" in place of the type.
- **The folder menu** for a Weekly or Monthly card in this mode offers **Daily** (do it today) and the **other** frequency tab (move it there, keeping any set day), with a **Do it today** button and no date to pick. Hint: "Do it today, or tap a folder to move it there." / "Drop it on Daily to do it today, or on another folder." Toasts: "Doing “X” today" and "Moved “X” → Monthly", each with Undo. A card done this week can still be done again.
- **Metrics** for a Weekly or Monthly card with **no set day**: one square per week (by "Week starts on") or month from when it was filed, dated by the period's first day. Done that week beats a skip; the current period is "today" until done; a week or month paused all through is left out. The auto reset interval for these cards is **yearly**, as for weekly and monthly schedules (D-089). A card **with** a set day keeps counting its days.

**D-176 · 2026-12-07 · 10.3 · user + Claude** — **Switching the card box layout** (WL 4 "crossover later"). *The user's choices:*
- **Where:** a **Card box layout** section at the top of Settings, with the three layouts named and described as on first run. Picking another opens a preview; nothing changes until **Switch to …**. A toast offers **Undo**.
- **Undated cards keep their timing.** Days + Seasons → Classic: Next week = the day a week from today; This month = the last day of this month; Next month and seasons = that month's tab. → Daily / Weekly / Monthly: Next week = Weekly; This month and Next month = Monthly; a season or month tab = dated the 1st of it. From Daily / Weekly / Monthly: Weekly = Next week (Classic: a week from today); Monthly = This month (Classic: the month's last day). Someday and Archive stay.
- **Weekly or Monthly cards with no set day**, leaving Daily / Weekly / Monthly: they repeat every week on the last day of the week (by "Week starts on"), or every month on its last day, as the zone review does (D-164).
- **The preview:** "N cards stay where they are. M cards move:" then one line per move, e.g. "Next week → Weekly (3)", each opening to show the card titles.

*Claude's choices:*
- `@domain/advance/modeSwitch.ts`: `modeSwitchTarget(tabId, to, today, from)` and `modeSwitch({cards, from, to, today})` → `{moves, groups, stay}`. Only active cards move; done, archived and draft cards are left alone. Dated cards never change (every layout places by date). A season's month is the first of its months to start after today (winter in December → January); a month tab's date is that month's next 1st (December's own tab → next December). Classic and Days + Seasons share month tab ids, so those stay (a month tab shows behind its season when Jan–Dec is off, D-145).
- A Weekly/Monthly card **with** a set day just leaves its tab and keeps its day and date. A Weekly card **pulled to Today** keeps today's date when it gets its new day.
- Store: `planModeSwitch(mode)`, `switchMode(mode)` (saves the moved cards, then the setting), `undoModeSwitch(change)` (saves the cards as they were and the old layout). The radio stays on the current layout until Switch.
- Preview labels: tabs by name in each layout; dates as "Thu, Dec 10"; a new schedule as its summary ("Weekly on Sat").

**D-177 · 2026-12-07 · quick fix · user + Claude** — **Keeping the cards for good.** The user's cards were lost twice on an Android phone, opening the installed app several times a day, shortly after a low-storage warning. The code never empties the database except on Import (one transaction), and the database name and schema have only ever grown; the empty box came from the browser. The app never asked for persistent storage, so Chrome treated the database as "best effort" cache it may evict under storage pressure. *The user's choices:* make sure no browser deletes the data unexpectedly; show the storage status in **Settings → Backup**; offer **"Restore from a backup…"** on the welcome screen, so an empty box is one tap from the last export. No export reminder on Today.

*Claude's choices:*
- `@data/storage.ts`: `keepStorage(storage)` calls `navigator.storage.persist()` unless `persisted()` is already true; `kept` / `notKept` / `unsupported`. Errors count as not kept. The store asks on every open (`load`, after the day starts), and `keepStorage()` asks again from the Settings button: Firefox prompts only from a tap, and Chrome may say yes later (e.g. once installed). Chrome grants it to an installed app without a prompt; Safari grants it to a home-screen app.
- Settings wording: kept → "✓ Your cards are kept on this device for good. Only clearing this site's data or uninstalling the app removes them." Not kept → "Your browser may clear your cards if this device runs low on space." with **Keep my cards**; if still refused → "The browser said no. Adding the app to your home screen usually helps. Until then, export your data often." Unsupported → "This browser can't promise to keep your cards. Export your data often."
- Welcome screen: "Have a backup from before?" and **Restore from a backup…** under Start. It imports straight away (the box is empty, nothing to replace) and opens Today with the toast "Restored N cards from the <date> backup." A bad file shows the import error under the button.
- `AppStoreDeps.storage` (optional) is the browser's storage manager; `testStore` takes a fake as its third argument.
- No guarantee is possible against the user clearing the site's data or uninstalling the app; exporting stays the safety net.

**D-178 · 2026-12-07 · quick fixes · Claude** — **Layout quick fixes** (the user's quick-fix list in STATUS; the user asked for them, Claude chose how).
- **Routine titles left-aligned:** the name sits in its own span in the title band, left-aligned and cut off with "…" at the end. It used to be centered in a flex box, where "…" can't work, so a long name showed its middle and ran under the skip mark. With the pencil, the title now also stops short of the skip mark.
- **Three routines across:** on a phone the editor's routines take a third of the row each (less the gaps and 6px for the stack of cards underneath), however narrow the screen, instead of a fixed 7.5rem. Names show two lines at most, with "…"; the button's label keeps the whole name.
- **Cards/Zones fits the phone:** the Cards list (shared with folders) is a grid whose one column grew to the longest title's unbroken width, so the whole screen scrolled sideways. Its column, and every page's, is now `minmax(0, 1fr)`: a long title is cut off with "…" instead. The filter chips still scroll inside their own row, as before.
- **Less of each card showing in the card box (user's choice: a thin line):** in the blown-up card box (`tallBox`), a card is a quarter as thick as before (`TALL_CARD_THICKNESS`, 0.25 against a divider's 2.4), so seven cards behind one tab take less room than one divider. The small box at the top left keeps its thicker cards, where their depth shows roughly how full each tab is.
- **Hold to drag works the first time while typing:** dnd-kit cancels a drag (and a press still waiting to become one) on any window `resize`. On a phone, holding the card while typing closes the keyboard, and with `interactive-widget=resizes-content` that resizes the window: the folders slid out and straight back in. The card sensors (`dragToTab.ts`, shared by the editor and Today) now ignore resize events; Escape, leaving the app and a cancelled touch still cancel. dnd-kit's `handleCancel` is private in its types, so it is wrapped on our sensor classes' prototypes. The drop targets are re-measured while dragging, so the folders' new places after the resize are found.
- **Select a card's whole text (user's choice: a select-all view):** each line of the details is its own text field, so a selection can't run across lines. A **Select text** button (an icon, next to Checklist in the editor's bottom tray, only when the card has any text) opens a sheet with the card's whole text as one block: the title, a blank line, then each line, checklist items as "☐ item" / "☑ item" (`wholeText` in `@domain/model/details.ts`). It can be selected by hand, or with **Select all**, then copied with the phone's own menu; **Done** goes back to editing. Hint: "Hold to select, or select it all, then copy."

**D-179 · 2026-12-07 · 11.1 · user + Claude** — **Animation pass.** *The user's choices:*
- **No flip:** cards don't turn over; "flip" is dropped from 11.1.
- **Quick and light:** movements take about 0.2 s and settle softly, with no bounce. The springy drop (`dropSpring`) is gone.
- **Into the folder:** a card dropped on a folder in the slide-out menu shrinks and slips behind that folder's tab; the menu stays open until it has gone in.

*Claude's choices:*
- **Lift:** the carried card (`CarriedCard`, in each `DragOverlay`) rises 6px, grows 4% and tilts 3° over 0.12 s (`carryVariants`, transforms only). The fixed CSS tilt on the overlays is gone; their drop shadow stays.
- **Slide-to-file** is dnd-kit's drop animation (`fileDrop.ts`, `aimedFileDrop`), played with the Web Animations API: the overlay moves to the folder's centre while the card shrinks to a quarter and fades over the last 40%, in 0.22 s with the exit easing. Dropped on no folder, the card fades out in 0.12 s where it is.
- `useFileDrop` keeps what the folder menu showed for those 0.22 s (`settling`), so the menu doesn't close under the card. Used on Today, Catch-up, the weekly review and the card editor (cards and subtask lines; a card dropped on a routine slides into it the same way).
- With reduced motion: no lift, no slide; the card is filed at once, as before.
- Timing: `settle()` (0.22 s, standard easing) replaces `dropSpring`; MotionCard's filed state also takes 0.22 s (was 0.4 s). Condense (cards closing up) and miniaturize (layout moves) already used 0.22 s.
- Smoothness check: an E2E test at 4× CPU slowdown records frame times while lifting, filing and completing, and expects a median under 34 ms and a 95th percentile under 100 ms (tolerant, to catch an animation that stalls, not to measure exact frame rates).

**D-180 · 2026-12-07 · 11.2 · Claude** — **Performance.** Nothing the user sees changes, so Claude decided (the user approved the approach).
- **Measured first.** On a cold first visit, Lighthouse (mobile, slow 4G, 4× CPU) scored 98–99 as a median of 3 runs (first paint 0.95 s, largest paint 2.2 s, interactive 2.3 s). With 1,000 cards and a year of history (`e2e/bigBox.ts`), on a desktop CPU: open to Today 0.3 s, a folder of about 95 cards 0.5 s, the Cards list 0.4 s, search under 0.1 s, filing 0.5 s. At 4× CPU slowdown, the folder took 2.5 s and was the one slow screen.
- **Changes kept:**
  - The service worker is registered by an inline script (`injectRegister: 'inline'`) instead of a separate `registerSW.js` in the page head, which held up the first paint: first paint 0.95 s → 0.75 s.
  - A folder's cards skip layout and painting while off screen: `CardSlotGrid skipOffscreen` puts `content-visibility: auto` on each slot (the rows have a fixed height; `overflow-clip-margin` keeps the shadows). Only where cards stay in their slots: not on Today, where cards slide when the table condenses.
  - Project checklist lines are measured for their slide only when they move (`layoutDependency`), not on every render: with many project cards, measuring them all forced a full layout.
  - Together: a folder of 95 cards at 4× CPU slowdown 2.5 s → about 1.1 s.
- **Tried and dropped:** libraries split into their own files (React, Framer Motion, dnd-kit, Dexie): 18 more requests made the cold first visit slower (largest paint 2.2 s → 2.7 s). `content-visibility` on the Cards list's rows: 0.4 s → 2.4 s (Chrome's tracking of 1,000 rows costs more than it saves).
- **Budgets, checked automatically:**
  - Lighthouse: `npm run lighthouse` (`scripts/lighthouse.mjs`) serves `dist/`, runs Lighthouse 3 times with Playwright's Chromium and fails if the median score is under 90, interactive over 3.5 s or blocking over 300 ms. A new CI job runs it and uploads the reports. Lighthouse (pinned 13.7.0) is fetched with npx, not added to `package.json`: it is about 100 MB that every install would download.
  - First load: `npm run budget` (`scripts/bundle-budget.mjs`) adds up the entry script, the scripts it preloads and the entry style sheet, gzipped: at most 210 KB JS (now 191) and 10 KB CSS (now 7). Part of `npm run check` and the CI check job. Raise a budget only on purpose, with a DECISIONS entry.
  - 1,000 cards: `e2e/performance.spec.ts` times opening Today, the card box, a folder, the Cards list, search and filing, with loose budgets (1–1.5 s on a desktop CPU) and the timings in the report. `PERF_CPU=4` slows the CPU down and scales the budgets, to look at a slow phone by hand.
- **Testing note:** Playwright's fixed clock (`page.clock.setFixedTime`) also holds back the page's animations and timers, which made every screen look several seconds slow. Timing tests use the real date.

**D-181 · 2026-12-08 · 11.3 · user + Claude** — **Accessibility.** *The user's choices:*
- **The card halves' hints stay faint:** the ✓ and ⏩ marks on a card's Done and Skip halves keep their light look (28%). They are decoration: each half has a full label ("Done: Pay rent"), and the halves are big enough to tap.
- **Focus goes to the next card:** after completing or skipping a card with the keyboard, focus moves to the same half (Done or Skip) of the card that takes its place, or of the one before it if it was the last.

*Claude's choices:*
- **Automated check:** `@axe-core/playwright` (a new dev dependency, only for E2E tests) scans every screen and dialog in both phone and desktop projects against WCAG 2.0, 2.1 and 2.2 AA (`e2e/a11y.spec.ts`), and the test fails on any problem. The first scan found none; the problems below were found by measuring.
- **Contrast:**
  - Muted text (`inkMuted`) is a shade darker, `#625b68` (was `#6a6370`), to reach 4.5:1 on the table, the darker past-days table and the pastels.
  - A card's type label and its zone and metrics count used CSS opacity (80% and 70%), which fell below 4.5:1 on the bolder card colors. Each swatch now has its own `label` and `soft` text colors (`fadedInk` in `theme.ts`): the ink faded toward the paper by that much, but never past 4.5:1. On the pastels they are exactly the old 80% and 70%, so nothing looks different; on a bold color they are a little stronger.
  - `src/ui/theme/contrast.test.ts` checks every default, preset, tab and card color, and that the focus ring reaches 3:1.
- **Focus in dialogs:** `useDialogFocus` (`@ui/focus`), used by the folder menu, sheets, the card box, the hard-to-start question, the finished-today sheet and the project celebration. Opening a dialog moves focus into it; Tab and Shift+Tab stay inside; closing it gives focus back to where it was, if that's still there.
- **The card box dialog is a real box:** it used `display: contents`, which can't take focus, so the card box opened without moving focus. It now lays out the same way with flexbox.
- **Focus after a card leaves:** `useFocusNextItem` in `CardSlotGrid` (Today, catch-up, folders). It acts only when focus was lost, so it never takes focus from something that has it, such as a dialog. It also covers a card filed from the folder menu: when the menu closes, its card has gone, and focus goes to the next card.
- **A new screen focuses its heading:** `useScreenFocus` in the app shell. When the screen changes, focus moves to the screen's `h1` (with `tabindex="-1"`, no focus ring), so a screen reader says where you are and Tab starts at the top. It does nothing on the first screen, or if the new screen already put focus somewhere (the new card's title). Elements that are hidden while the next screen loads don't count.
- **Toasts are announced:** the toast area is now one live region (`role="status"`, polite) that is always there. A region added together with its message is often not read out. A toast that is fading out is hidden from screen readers and can't be pressed (`inert`), so only the new toast's Undo is offered.
- **Drag alternatives (audit):** every drag already has a tap and keyboard alternative: the Skip half's folder menu, the editor's folder chips and File button, a subtask's schedule button, and a routine's Up/Down buttons (with dnd-kit's keyboard sensor). Nothing new was needed.
- **What a screen reader hears during a drag** (`@ui/dnd/announcements.ts`): dnd-kit's own messages read out internal ids. Every draggable and drop target now carries its name. For cards: "Picked up “Pay rent”." / "“Pay rent” is over Next week." / "“Pay rent” was dropped on Next week." / "“Pay rent” was put back." For a routine's items: "Picked up “Shoes”, at position 1 of 3." / "“Shoes” was dropped at position 2 of 3."

**D-182 · 2026-12-08 · 11.4 (planning) · user** — **Morning, afternoon and evening on Today: moved up and designed** (WISHLIST "Added later" 2; builds on D-149–D-151). The user uses the app daily and keeps wishing it had this, so it moves from Phase 12+ to Phase 11 as part 11.4 (split 11.4a–c), before the starter templates (now 11.5) and the regression suite (now 11.6). The user's choices:
- **Names:** Morning / Afternoon / Evening, renamable in Settings.
- **Moving by drag:** the same drag as today. Picking up a card slides out the folders and lights up the three areas on the table; drop on a folder to file it, or on the table to move it to that area.
- **Seeing the areas:** a faint label before each area's first card (none for an empty area), plus a faintly different background tone for each area (the user's addition). No blank rows.
- **Order inside an area:** where you drop it. A card dropped between two cards stays at that spot.
- **Without dragging:** three area buttons at the top of the folder menu (tap the Skip half), and an area choice in the card editor.
- **Remembering:** daily cards, recurring cards and routines remember their area and their place in it until moved again. One-time cards, ideas and projects keep a move for that day only (confirms D-151 and Claude's reading of it).
- **Newcomers** (a new card, or one back from a folder, with no place yet) go at the end of their area. Cards with no area start in Afternoon, the middle area (D-150, D-151), so nothing moves until the user arranges it.

**D-183 · 2026-12-08 · 11.4a · Claude** — **Morning, afternoon and evening: how they are stored and ordered** (the user's design is D-182; these are the technical choices).
- **On the card or routine:** `dayPart` (`morning` / `afternoon` / `evening`, or null) and `dayPlace` (a number, or null), for daily and recurring cards and routines, which remember their spot. A daily card in a routine lies with its routine; its own fields aren't used there. Schema version 12 adds both as null to every card and routine, so the table looks exactly as before until the user moves something.
- **For the day only:** one-time cards, ideas and projects keep a move in the Today table (`TodayTable.placed`, by id). A new day starts a clean table, so the move is forgotten. Tables saved before this version get an empty `placed`.
- **Order on the table:** area (morning, afternoon, evening), then place, then the old order (kind, then age). Anything with no place yet (a new card, one back from a folder, or everything before the first move) lies after the placed ones in its area, in the old order. Gaps keep their card's spot, so they stay in their area; condense closes them up inside each area.
- **Places are renumbered on each move:** a move gives everything in the target area the places 1, 2, 3… in the order on screen, so what you see is what is kept (including cards that had no place yet). The area the card left keeps its numbers; gaps between them don't matter. Whole numbers, renumbered, are simpler to check and debug than fractional places, and an area holds only a few cards.
- **One write:** `arrangeOnTable(id, part, index?)` in the store; the repository saves the changed cards, routines and today's table in one transaction (`meta.arrangeToday`). No Undo toast: a move is undone by moving the card back.
- **Names:** `settings.dayPartNames`, default Morning / Afternoon / Evening; each needs some text. Shown and edited from 11.4b–c.
- **Folders don't change:** the card box keeps its own order; areas are only for Today.

**D-184 · 2026-12-08 · 11.4b · user + Claude** — **Morning, afternoon and evening on the Today table** (the look and the drag; D-182, D-183).
- **Area bars on the left (user):** on a phone the folders cover the right of the table while a card is carried. So picking up a card also slides in three slim bars down the left edge, one per area, with its name. Dropping on a bar puts the card at the end of that area. Dropping on a card that shows puts it right there: before that card if the carried card's middle is on its left half, after it if on its right half. A line in the gap shows where it will go.
- **Labels in the gap above the first card (user):** the area's name sits in small, muted text in the gap above its first card. The rows have a little more space between them when areas are shown.
- **A narrower folder menu while carrying (user request):** carrying a card that started on the right, the menu forced the user to drop it. While carrying, the menu is now `min(8.5rem, 36vw)` wide, with a smaller title and less padding. A long folder name is cut off with "…". Opened by a tap, it keeps its full width (`min(11.5rem, 48vw)`), with the date picker and buttons. On a phone the menu still covers part of the right column. A card there can be put after another by dropping before the next card, or at the end of its area with a bar.
- **Tones (Claude):** each area's slots sit on a faint tone (`tableMorning`, `tableAfternoon`, `tableEvening` in `neutrals.ts`). Afternoon is close to the table color, so a table that was never arranged looks as before. While a card is carried, the tones are a little stronger (`...Bar` tokens), and the bars use the same tones. `contrast.test.ts` checks the muted text against each.
- **Drop targets (Claude):** droppable ids `area|<part>` for the bars and `at|<id>` for each slot (only while arranging). The collision check (`tableOrFolder`) prefers folders, then bars, then slots, so a folder or bar is never lost under a card. `dropOnTable` turns the target and half into the area and index for `arrangeOnTable`. Dropping a card on its own spot changes nothing. Dragging a subtask or a routine's item doesn't arrange the table.
- **Announcements (Claude):** the bars and slots carry their area's name, so a screen reader hears "“Stretch” is over Morning." (D-181 style).

**D-185 · 2026-12-08 · quick fix (weekly review) · user** — **A missed weekly review stays on offer until it's done or the next review day.** If the review day passes without a finished review, the banner is offered every day until the user finishes it or the next review day comes. Once finished, it isn't offered again until the next review day. This keeps D-167 as it is. The banner that came back after a finished review is a bug: an import forgets `reviewDoneOn` (see the quick fix in STATUS).
- **The fix (Claude, 2026-12-08):** backups now include `reviewDoneOn` next to `lastOpened`. An import keeps the later of the backup's and the device's, so importing an older backup (or one from before this change) doesn't offer a review already finished. Undo of an import still puts back everything as it was. The banner after filing a card behind Next week had the same cause: with `reviewDoneOn` lost, the review was offered as soon as a card was waiting for it.

**D-186 · 2026-12-08 · 11.4c · user + Claude** — **Choosing Morning, Afternoon or Evening without dragging, and renaming them** (D-182 planned the menu buttons and the editor choice; the user changed both).
- **Off by default, behind one switch (user):** the user wants cards fast to make and fast to file, without being asked when in the day to do them. Detailed planning can wait until the day comes. So the time-of-day rows don't appear unless the user turns on Settings → Today → "Time of day in the menu and editor". One switch covers the folder menu, the card editor and the routine screen. Dragging on Today and the area bars always work.
- **In the folder menu (user):** one row of three (Morning · Afternoon · Evening) under the heading, with the card's area marked. It shows only when the menu is opened by a tap on a card on today's table. A tap moves the card to the end of that area, for today, and closes the menu. The menu while carrying has no row; the area bars do that job. With the arrow keys, the next area is picked at once, so this is also the keyboard way to move a card.
- **In the editor and the routine screen (user, the recommended "Time of day" row):**
  - A daily or recurring card picks its usual area. It's saved with the card, at the end of the area, and kept until moved again.
  - A one-time card, idea or project already on today's table shows "Time of day (today only)" and moves at once, for today only (D-151, D-183). Claude's reading: such a card has no area of its own to save, and this matches the menu. It has no row anywhere else.
  - A card in a routine has no row; it lies with its routine. The routine screen has the row under the name, saved at once like the rest of that screen.
- **Renaming (user):** Settings → Today → "Names of the areas", three short fields (20 characters at most). A name left empty goes back to the default when the field is left.
- **Look (Claude):** `@ui/AreaChoice`, a radio group styled as one row, each choice on its area's tone, the picked one stronger with a dark underline. The folder menu is only about 11.5rem wide when tapped open, so there the row is `compact` (each choice as wide as its name, small text) and runs the menu's full width. The default names fit on a phone; a long custom name is cut off with "…". On a phone the editor row sits under the type row; on a wide screen, under the dates.
- **Data (Claude):** `settings.dayPartChoices` (false), added to the same schema version 12 as the other area fields, since version 12 hasn't been released. `todayAreaOf(state, id)` in `@state/selectors` gives an entry's area on today's table.
- **Default names stay (user, 2026-12-09):** asked about AM / Aft / PM as the defaults, the user kept Morning / Afternoon / Evening and will rename them in Settings if they want.

**D-187 · 2026-12-09 · 11.5a · user + Claude** — **Starter packs** (PLAN 11.5; WL "Notes from the Sidetracked Home Executive").
- *The user's choices:*
  - **Where:** Settings at any time, plus an optional last step on the first run (11.5b).
  - **Adding:** a preview of everything in the pack, each with a tick box; untick what you don't want, then Add. A toast says what was added, with Undo.
  - **Packs:** all four offered. *Up and dressed* (morning routine), *Evening wind-down* (evening routine, the notes' "evening plan"), *Room lists* (zones), and *Basic week plan*. Make the bed is an item of the morning routine, not a pack of its own.
  - **Week plan:** a day for each job, with sensible days already chosen, plus a meal plan (what kind of meal each day). The user asked for an easy way to skip it.
- *Claude's choices:*
  - **Skipping the meals:** one tick box, "Add a meal plan to “Plan meals”", on by default. Untick it and the seven meal choices disappear. The meal plan goes in the notes of the Plan meals card, one line a day in the user's week order ("Monday: Simple"), so it is in front of you when you plan meals. Without the Plan meals job there is no meal plan. The meal kinds are Simple, Elaborate and Crockpot (from the notes), plus Leftovers and Eat out.
  - **Contents:**
    - The morning routine: Get up before everyone else; Get dressed, down to your shoes; Make the bed; Eat breakfast; Look over today's cards. In Morning.
    - The evening routine: Tidy up for 15 minutes; Set out tomorrow's clothes; Look over tomorrow's cards; Lights out on time. In Evening.
    - The room lists: Kitchen, Bathroom, Bedroom and Living room, each with daily, weekly and monthly tasks. They are zones only; the user makes their cards on each zone's page, with the usual review (D-164), so nothing lands on Today unasked.
    - The week plan: Laundry (Monday), Clean the house (Thursday), Plan meals (Friday), Grocery shopping (Saturday), Free day (Sunday). They are weekly recurring cards; in Daily / Weekly / Monthly they live behind Weekly (D-173).
  - **No doubles:** a routine or zone the user already has by that name starts unticked, with a note saying so.
  - **Wording:** Settings → "Starter packs", with "Look inside" on each pack (read out as "Look inside “Up and dressed”"). The sheet's button reads "Add N" and is off when nothing is ticked.
  - **Structure:** pack content and building in `src/domain/packs/` (pure; `buildPack` files cards the same way the editor does). Repository `packs.add` / `packs.remove` save or take away everything in one transaction. Store `addStarterPack` / `undoStarterPack`. The screens are in `src/features/packs/` (`PackList`, `PackSheet`), shared with the first run in 11.5b.

**D-188 · 2026-12-09 · 11.5b · Claude** — **The starter packs on the first run** (the user chose to offer them there, D-187).
- After Start on the welcome screen, one more screen: "Want a head start?", a line saying the packs are also in Settings, the same pack list as Settings, and a button. It reads **Skip** until a pack is added, then **Go to Today** (dark). Each pack's preview, Add and Undo work as in Settings, and the toast shows on this screen.
- It shows once, right after the layout is chosen. Restoring a backup from the welcome screen goes straight to Today, as before (D-177). Reloading on this screen goes to Today too, since the first run is already done. That keeps the step optional, with no setting to store.
- The app sets the step before saving the layout, so Today never flashes in between; if saving fails, the welcome screen stays.
- Pack rows keep "Look inside" on one line.
- Tests: the E2E helper `finishFirstRun` now skips this step (`skipHeadStart`), and the journeys that click Start themselves do too. A test that restores a backup now waits for its toast to finish fading in; it failed now and then under load.

**D-189 · 2026-12-09 · 11.6a · Claude** — **The regression journeys and the coverage map** (PLAN 11.6).
- 11.6 is split: 11.6a journeys and the coverage map, 11.6b visual baselines. The baselines must be made on CI, so they get their own part.
- `e2e/journeys.spec.ts` walks across features and days. Each journey moves the clock and reloads, as a person opening the app on a later day would. They check what a person would notice (what is on Today, banners, toasts, metrics strips), not each feature's details, which the feature specs already cover.
- **A household fixture** (`e2e/household.ts`) instead of building everything by hand in each test. It has fixed ids and times, so the order of cards and every screen drawn from it are the same on every run; cards made in one test second otherwise sort by random id. It is built at test time from a real export, like the big box (D-180), so its settings and categories always match the current schema, and it is restored through Settings → Import like any backup.
- **Files for upload go to a plain path** (`e2e/files.ts`). Found while writing the first journey: a backup saved under `testInfo.outputPath`, whose folder name carries the test title with its curly apostrophe or emoji, reached the welcome screen's file input empty, so the restore silently did nothing. This is a test-harness limit, not an app bug: the same file restores from a plain path.
- `docs/TESTS.md` maps each wish-list item to the specs and unit folders that cover it, with follow-up tasks marked as not built yet.

**D-190 · 2026-12-09 · 11.6b · Claude** — **Visual baselines for the key screens** (PLAN 11.6b).
- `e2e/visual.spec.ts` compares 14 screens per project with `toHaveScreenshot`, full page: the welcome screen, the head start, an empty Today, and, from the household fixture (D-189), Today, the card box, a folder, the editor for a project and for a recurring card, a routine, Cards, a zone, catch-up, Settings, and the weekly review on the next Sunday. The fixture's fixed ids let the spec open screens by address (`#/card/h-hall`).
- **Made and checked on CI only.** CI's fonts differ from the cloud container's (D-166), so baselines made here would never match. On CI a missing baseline is written (`updateSnapshots: 'missing'`) and that run fails once, as Playwright does; the `screenshots` artifact carries `e2e/__screenshots__/`, and the files are committed from there. The first set came from CI run 48239321809. Elsewhere `ignoreSnapshots` skips the comparison, but the steps still run; `VISUAL=1` compares locally on a machine with CI's fonts.
- **To accept a changed screen:** delete its file in `e2e/__screenshots__/<project>/`, push (that run fails once while it writes the new picture), and commit the new one from the CI artifact. A deliberate UI change thus shows up in review as a changed picture.
- Each screen is a soft check, so one changed screen still lets the rest be compared. A screen may differ by 0.2% of its pixels (antialiasing), no more. Motion is reduced and the toast dismissed first; Playwright also stops animations and hides the caret.
- The household fixture gained the project's four subtask cards (D-117), as the app would have made them.

**D-191 · 2026-12-09 · 12 · user** — **How follow-up tasks work** (WL "Added later" 1; D-116; PLAN Phase 12). Asked at the start of Phase 12; the user chose the recommended option each time.
- **Where it starts:** "Follow up" beside Undo in the toast after finishing a one-time card. Finishing stays one tap. (Not chosen: asking "Done" or "Done, needs a follow-up" on every finish; a button only in the editor.)
- **Scheduling:** the editor opens on a new card titled "Follow up: <original>", filed behind Tomorrow, with the quick dates above the keyboard. (Not chosen: a date sheet first; onto today's table unfiled.)
- **The link:** a faint "↳ from <original>" line on the follow-up card's face; in the editor both cards show the link and open each other. (Not chosen: editor only; a chain icon.)
- **Chains:** a follow-up can have its own follow-up, and the editor lists the whole chain, oldest first. (Not chosen: the step before only; one level only.)
- Phase 12 becomes follow-up tasks (`phase-12-follow-ups`, parts 12.1–12.3); the rest of the future outline moves to Phase 13+.

**D-192 · 2026-12-09 · 12.1 · Claude** — **The follow-up link in the data** (PLAN 12.1).
- **`followUpOf` on the card** (the card it follows up), schema v13 with `null` for existing cards. No index: the store already holds every card in memory, and the chain is found there.
- **The link may point to a deleted card.** Deleting a card leaves its follow-ups' links as they are; `followUpOrigin` reports it as `'missing'`, and the chain starts at the first card still there. Nothing has to be cleaned up on delete, and a backup keeps the link. Integrity checks refuse only an empty link or a card that follows itself up.
- **`makeFollowUp`:** a one-time draft dated tomorrow (`dueDate`), which files behind Tomorrow in every mode, including Classic and Daily / Weekly / Monthly, which have no Tomorrow tab. It keeps the original's zone, owner and assignee, but not its notes, color, project or schedule.
- **Title:** "Follow up: <title>". A follow-up of a follow-up keeps that title instead of stacking ("Follow up: Follow up: …"); an untitled original gives "Follow up".
- **Chain order:** from the first card, depth first, follow-ups of one card by creation time (then id). A card followed up twice lists the first follow-up and its own follow-ups before the second. A loop from broken data is followed once.

**D-193 · 2026-12-09 · 12.2 · Claude** — **Follow up from the toast** (PLAN 12.2; D-191).
- **A toast can carry a second action** (`secondary` on `Toast` and the store's `ToastMessage`), shown before the first. Undo keeps its usual place at the end, next to the close button, so the toast after finishing a one-time card reads "Done: “…”  Follow up  Undo  ×". It closes after the usual 5 seconds; the card's Edit and the done pile are still there after that. On a phone the message wraps to two lines and both actions fit.
- **Only one-time cards** offer Follow up (D-191), subtask cards included; daily, recurring, routine, idea and project cards don't. Only finishing on Today offers it in this part.
- **The follow-up draft lives in memory** (`followUpDraft` in the store, made by `startFollowUp` with `makeFollowUp`) until the new-card editor opens on it; the editor takes it and clears it. It is saved like any draft once the user changes it, so a follow-up left untouched leaves nothing behind, with no clean-up step. An older unfinished draft waits in the box as before and comes back the next time New card is opened.
- The editor's title stays "New card"; the follow-up's title and, in 12.3, its "↳ from" line say what it is. Tomorrow shows as the chosen quick date, and the date, quick dates and folders can change it before File.

**D-194 · 2026-12-09 · 12.3 · Claude** — **Showing the follow-up link** (PLAN 12.3; D-191).
- **The "↳ from <original>" line sits in the card's top-left corner**, under the type and zone, one line with an ellipsis. First drawn in the notes area under the title, it vanished on a phone: a two-line title takes the notes' space on a one-slot card. The corner always shows. It is on every card drawn with `TodayCard`: Today, opened folders and catch-up. Screen readers hear "Follows up “<original>”". Nothing shows if the original was deleted.
- **The chain sits above the editor** (`FollowUpChain`), like "Part of <project>", on both Edit card and New card (so a follow-up being written already shows where it came from). Oldest first, one line each: the other cards are links that open them in the editor, this card is bold with "(this card)", done cards have "✓ done", and later cards start with "↳". A deleted original shows as "A card since deleted" at the top. Nothing shows for a card in no chain.
- The chain is flat: a card followed up twice lists both branches one after the other (D-192), without indenting. Real chains are short and almost always one line.
- **Visual baselines unchanged:** the household fixture (D-189) has no follow-ups, so no key screen changes. The follow-up screens are covered by `e2e/followUps.spec.ts` and its screenshots (`follow-up-toast`, `follow-up-editor`, `follow-up-on-today`, `follow-up-chain`).

**D-195 · 2026-12-10 · 13 / 13.1 · user + Claude** — **Phase 13 is polish from daily use; the button row fits one line.**
- *User:* asked what Phase 13 should be (cloud sync, the app-store wrapper, routine suggestions, or polish), the user chose to put sync, family, assigning, the app-store wrapper and routine suggestions on hold, and to work through the log of small improvements first: "get the 1-player version dialed in before we start giving it team participation." Phase 13 (`phase-13-solo-polish`) takes the logged quick fixes one part at a time; the rest moves to Phase 14+, on hold. The user approved Checklist showing only its icon on very narrow screens.
- *Claude, 13.1:* measured on the phone project (iPhone 14, 390 px), the bar's content was 342 px, and Checklist (133) + Select text (44) + trash (44) + File (112, its 7rem minimum) + three 12 px gaps needed 369, so File wrapped to a second line. File, the trash, Checklist and Select text now sit in their own row (`.tools`) that never wraps, with 8 px gaps and File at a 5.5rem minimum: 333 px, so the label still fits at 390 px. Under 21rem of row width Checklist shows only its icon; the label stays for screen readers. The limit is in rem, so a larger phone text size hides the label sooner, as the buttons grow with it.
- In the page, File still comes first after the details for Tab (D-073); the quick dates now come after the row's buttons instead of between the trash and Checklist.
- The editor visual baselines (`editor-project`, `editor-recurring`) were made again on CI (D-190).

**D-196 · 2026-12-10 · 13.2 · Claude** — **Swiping a toast away** (PLAN 13.2; the user's quick fix of 2026-12-09).
- **The rule** (`src/ui/Toast/swipe.ts`): a press becomes a swipe after 8 px sideways (less is a tap; mostly up or down is left to the page, with `touch-action: pan-y`). Let go past 60 px, or 30% of a wide toast, and it closes; a flick of 500 px/s or more the same way closes it after only 20 px. Otherwise it springs back. Either direction works. It fades as it moves.
- **Plain pointer events and CSS transitions, not Framer Motion's drag.** The first try used `drag="x"` with `animate` and motion values; the first load grew from 198.8 to 205.6 KB gzipped (budget 210, D-180). With pointer events and the toast's own style, it is 199.4 KB. The toast region keeps Framer Motion for coming in and going out.
- **Taps stay taps.** Once a swipe starts, the toast captures the pointer, and a press that turned into a swipe doesn't run Undo, Follow up or ✕ when it lets go. The ✕ stays for keyboard and mouse.
- **Reduced motion:** a swipe closes the toast at once, with no slide.
- The toast still closes itself after 5 seconds, also mid-swipe.

**D-197 · 2026-12-10 · 13.3 · Claude** — **Typing in a long checklist stays quick** (PLAN 13.3; the user's report of 2026-12-10).
- **Cause, measured:** a Playwright profile of typing a checklist on the phone project, with the CPU slowed four times, showed each keystroke taking about 170 ms on the first line and 700 ms by the sixth; two thirds of it in `autosize`. After every keystroke `DetailsEditor` sized every line again (height `auto`, then read `scrollHeight`), and each read forced a layout of the page: one forced layout per line, per keystroke.
- **Fix:** `DetailsEditor` remembers each line's text when it was last sized and sizes only new or changed lines. `autosize` does nothing where the browser supports `field-sizing: content`, which the CSS already sets, so the browser sizes the boxes itself. After the fix: about 60–80 ms per keystroke at four times slower, the same on every line, also with 300 cards in the box.
- **Guard:** `e2e/performance.spec.ts` times keystrokes on the 12th line (under 60 ms on a desktop CPU, scaled by `PERF_CPU`). With the old code it measured 323 ms on the phone project and 78 ms on desktop.

**D-198 · 2026-12-10 · 13.5–13.7 · user** — **Swiping between days on Today** (PLAN 13.5–13.7). Asked by the user: "swipe left and right in order to see yesterday or tomorrow."
- **How far:** a week back and a week ahead. (Not chosen: one day each way; any day.)
- **Where:** a sideways swipe anywhere on Today; holding a card still drags it; ‹ › buttons by the date for keyboard and mouse. (Not chosen: only on the date header.)
- **Past days:** Finished, Skipped and Not marked, and they can be changed there: mark done or skipped, or clear the mark. (Not chosen: read-only; only undo.)
- **Future days:** laid out like Today, without daily cards or routines ("I don't think it makes much sense to show the daily cards on future days"). A one-time or recurring card can be finished right there; it goes onto today's done pile "as though you had refiled it on today and then completed it." (Not chosen: read-only; a plain list.)
- **Order:** three parts, 13.5 the pager (read-only), 13.6 finishing ahead, 13.7 changing a past day; after the checklist fix (13.3) and the routine scrolling fix (13.4), which the user asked for first.

**D-199 · 2026-12-10 · 13.4 · user + Claude** — **Today scrolls over a routine** (PLAN 13.4). The user: "I cannot scroll today's screen up or down when I'm trying to scroll over the top of a routine box. Is that by design?" Not by design. The user chose to fix it before the day pager.
- **Cause, measured** with touch swipes on the phone project: a swipe from a routine's items scrolled the page 0 px; from the routine's header or another card, about 245 px. The item list scrolls by itself when a routine is too long for its card, and had `overscroll-behavior: contain`, which keeps a swipe from passing on to the page even when the list has nothing to scroll.
- **Fix:** no `overscroll-behavior` on the list. A long routine still scrolls its own items first; at their end, or when they fit, the page scrolls. Project cards' subtask lines don't catch touches (`pointer-events: none`), so they never had the problem.
- **Test:** `e2e/routineScroll.spec.ts` gives the page room below the table, then swipes (phone) or turns the wheel (desktop) over a routine's items; the old CSS fails it on both.

