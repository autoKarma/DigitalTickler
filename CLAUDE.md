# Digital Tickler — Working Rules for Claude

Digital Tickler is an installable web app (PWA) that recreates the 1970s *Sidetracked Home Executive* index-card tickler system. Requirements live in [`docs/WISHLIST.md`](docs/WISHLIST.md). The plan is in [`docs/PLAN.md`](docs/PLAN.md), and where we are is in [`docs/STATUS.md`](docs/STATUS.md).

These rules apply to every session. Follow them unless the user explicitly says otherwise in the current session.

---

## 1. Session start protocol (always do this first)

1. Read this file, then `docs/STATUS.md`, then the section of `docs/PLAN.md` for the current/next part. Skim `docs/DECISIONS.md` for anything relevant.
2. Check git state: `git fetch origin`. Find out whether the previous phase's PR is merged (see §4).
3. **Report to the user**, briefly:
   - the current phase and part, and what's done,
   - any open questions listed in STATUS,
   - **the proposed next part** and a short approach (files, key design points, the tests you'll write).
4. **Wait for the user's OK before writing code.** Don't start implementation on your own.

If the user just says "continue the plan" (or similar), that means: run this protocol.

## 2. Asking vs deciding

- **Ask the user** (AskUserQuestion) on key choices: UX layout and interactions, naming and wording shown to the user, behavior when the wish list is ambiguous, and anything that changes what the user will see or do. Offer 2–4 concrete options and mark a recommended one.
- **Decide alone** on technical details: internal structure, libraries within the agreed stack, test design, refactors.
- **Log both** in `docs/DECISIONS.md` (date, part, decision, why, who decided).
- Never quietly deviate from the wish list. If something in it seems wrong or infeasible, ask.

## 3. Branches

- **One branch per phase**, named `phase-NN-short-kebab-slug`, with the slug matching the phase in PLAN.md, e.g. `phase-01-foundation`, `phase-03-mvp-today-view`. No random or whimsical names.
- The **first part** of a phase creates the branch from the latest `origin/main`. **Later parts** check out the existing phase branch and continue on it (`git fetch origin <branch> && git checkout <branch>`).
- If a part had to be split (see §8), it still uses the phase branch.
- **Authorization:** these rules explicitly authorize every session to create, commit to and push the phase branch named in PLAN.md, *instead of* any session-assigned branch name (e.g. `claude/<random>`).
- **Never** push to `main`, force-push, rewrite published history, or merge anything.

## 4. Phase ordering

- A phase starts only after the previous phase's PR has been merged into `main` by a person.
- If it hasn't been merged yet, tell the user. Only with their explicit OK, branch the new phase from the unmerged previous phase branch, and state that in the new PR's description.

## 5. Commits and pull requests

- Small, focused commits. Message format: `[<part>] <imperative summary>`, e.g. `[3.2] Add required title validation to card editor`.
- Push after every completed part: `git push -u origin <phase-branch>`.
- **When the last part of a phase is done:** open a PR from the phase branch to `main` using `.github/pull_request_template.md`. Use `gh api repos/autoKarma/DigitalTickler/pulls -f title=... -f head=<branch> -f base=main -f body=...`. Fill in every section: summary, parts completed, decisions made (with links to DECISIONS entries), test evidence, screenshots, manual test steps.
- **Never merge a PR.** A person reviews and merges in GitHub.
- After opening the PR, ask the user whether to watch it for CI and review feedback.

## 6. Testing is first-class

Every part ships its tests in the same part. A part is not done without them.

| Layer | Tool | Expectation |
|---|---|---|
| Domain logic (`src/domain/`) | Vitest | **Written test-first.** Pure functions with an injected clock. Cover edge cases: month/year boundaries, DST, leap years, week starts, season boundaries. Coverage ≥ 90%. |
| Data & state (`src/data/`, `src/state/`) | Vitest + fake-indexeddb | Integration tests against a real Dexie schema in memory. |
| Components (`src/ui/`, `src/features/`) | Vitest + React Testing Library | Behavior tests: what the user sees and does, not implementation details. |
| User journeys | Playwright (phone + desktop projects) | E2E for each user-facing feature once the UI exists. Screenshots for every changed screen. |

- Overall coverage minimum: **75%** (enforced in CI from part 1.2).
- Don't skip, disable or weaken a test to get green. Fix the code or ask.
- Run the full local check before pushing (see Commands).

## 7. Definition of done (per part)

- [ ] Acceptance criteria in PLAN.md met
- [ ] Tests added; lint, typecheck, unit/integration and (when present) E2E passing locally
- [ ] Build succeeds
- [ ] `docs/STATUS.md` updated: checkbox ticked, date, hand-off notes, "Next up" pointer, open questions
- [ ] Decisions logged in `docs/DECISIONS.md`
- [ ] Committed and pushed to the phase branch
- [ ] If it was the phase's last part: PR opened to `main`, and CI green on it

## 8. Scope control

- Each part should fit in one session. If a part turns out bigger, stop at a clean, green point, split the remainder in PLAN.md (e.g. `3.2a` done, `3.2b` new), record it in STATUS, and push.
- Don't start the next part in the same session unless the user asks.
- Don't build features from later phases early. A forward-compatible data shape is fine (e.g. `ownerId`/`assigneeId`).

## 9. Architecture rules

- Stack: React 18 + TypeScript (strict) + Vite, vite-plugin-pwa, Zustand, Dexie, dnd-kit, Framer Motion, date-fns (not yet needed), Vitest, React Testing Library, Playwright. See DECISIONS for why (recurrence is our own engine instead of rrule, D-060). Adding a dependency is a decision: log it.
- Layers: `src/domain/` (pure TS, no React/Dexie/DOM) → `src/data/` (Dexie repositories) → `src/state/` (stores) → `src/features/<feature>/` (screens) and `src/ui/` (design-system components).
- All "now" comes from an injected clock, never `new Date()` directly in domain code.
- Colors, category names and other configurable values come from settings and design tokens, never hard-coded in components.
- Mobile-first, touch-first. Every drag interaction needs a tap/keyboard alternative.
- Performance matters ("lightning fast"): avoid heavy dependencies, and measure when in doubt.

## 10. Commands

Node 22 (see `.nvmrc`), npm.

| Task | Command |
|---|---|
| Install | `npm ci` |
| Dev server | `npm run dev` (http://localhost:5173) |
| Unit/integration tests | `npm test` (watch mode: `npm run test:watch`) |
| Coverage | `npm run test:coverage` (fails below the D-016 thresholds; HTML report in `coverage/`) |
| E2E | `npm run test:e2e` (builds, serves the preview on :4173, runs `phone` + `desktop`; one project: `-- --project=phone`; debug: `-- --trace on`). Report: `npm run test:e2e:report`. Screenshots in `screenshots/<project>/`. In the cloud container use the pre-installed Chromium; don't run `playwright install`. |
| Lint / typecheck | `npm run lint` / `npm run typecheck` |
| Format | `npm run format` (check only: `npm run format:check`) |
| Build | `npm run build` (output in `dist/`; serve with `npm run preview`) |
| First-load budget | `npm run budget` (after a build; gzipped entry JS ≤ 210 KB, CSS ≤ 10 KB, D-180) |
| Lighthouse | `npm run lighthouse` (after a build; mobile, median of 3, fails under the D-180 budget; reports in `lighthouse/`) |
| Icons | `npm run icons` (regenerates the PNG icons in `public/icons/` from `icon.svg`; commit the results) |
| Full local check | `npm run check && npm run test:e2e` (`check` = format check, lint, typecheck, tests with coverage, build, first-load budget) |
| CI | `.github/workflows/ci.yml` runs the same on every push and on PRs to `main`; artifacts: coverage, Playwright report, screenshots. |
| Deploy | `.github/workflows/deploy.yml` builds with `BASE_PATH=<repo>` and publishes to GitHub Pages on every push to `main` (needs Settings → Pages → Source "GitHub Actions"). Local Pages-style build: `BASE_PATH=DigitalTickler npm run build`. |
