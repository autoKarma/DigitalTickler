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
