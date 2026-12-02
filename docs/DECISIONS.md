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
