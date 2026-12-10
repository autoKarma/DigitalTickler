# Digital Tickler — Phased Project Plan

Each **phase** is one branch (`phase-NN-slug`) and one PR to `main`. Each **part** is sized to fit in one Claude session. Parts within a phase are done in order unless noted. "WL x.y" refers to sections of [`WISHLIST.md`](WISHLIST.md).

Every part has the same implicit requirements: tests in the same part, a green local check, STATUS and DECISIONS updated, and changes pushed. See [`../CLAUDE.md`](../CLAUDE.md) §6–7.

---

## Phase 0 — Project plan · `phase-00-project-plan`

### 0.1 Plan, working rules, status docs
- **Deliverables:** `CLAUDE.md`, `docs/PLAN.md`, `docs/STATUS.md`, `docs/DECISIONS.md`, `docs/WISHLIST.md`, `docs/GLOSSARY.md`, `.github/pull_request_template.md`, `README.md`.
- **Tests:** none (no code).
- **Accept:** a fresh session can read the docs alone and propose 1.1.

---

## Phase 1 — Foundation · `phase-01-foundation`

### 1.1 Project scaffold
- Vite + React 18 + TypeScript strict; folder layout `src/{domain,data,state,features,ui,app}`; ESLint (typescript-eslint, react-hooks, jsx-a11y) + Prettier; Vitest + React Testing Library + jsdom; path aliases; npm scripts (`dev`, `build`, `test`, `test:coverage`, `lint`, `typecheck`, `check`).
- Fill in the Commands table in CLAUDE.md.
- **Tests:** a sample domain test and a sample component test.
- **Accept:** `npm run check` passes on a clean clone.

### 1.2 Continuous integration and E2E harness
- GitHub Actions `ci.yml` on push and PR: install (cached), lint, typecheck, unit + coverage (thresholds: `src/domain` ≥ 90%, overall ≥ 75%), build.
- Playwright: projects `phone` (iPhone 14) and `desktop` (Desktop Chrome), `webServer` on the preview build, smoke test that the app loads. `--trace off` by default.
- E2E job in CI; screenshots and the HTML report uploaded as artifacts; a PR comment links to them.
- **Accept:** CI runs green on the phase branch; a deliberately failing test turns it red (verify, then revert).

### 1.3 PWA and hosting
- vite-plugin-pwa: manifest (name, pastel theme color, icons), service worker, offline app shell.
- `deploy.yml`: build and deploy to GitHub Pages on push to `main` (correct `base` path).
- **Tests:** E2E checks that the manifest is served and the app loads offline after first visit.
- **Accept:** install prompt available on desktop Chrome; offline reload works in E2E. (Pages becomes live once this phase merges. Note in the PR that Pages must be enabled in repo settings with source "GitHub Actions".)

### 1.4 Design system and style guide ✋ *user approval checkpoint*
- Design tokens: pastel palette for categories and tabs (pink daily, blue recurring/future tabs, white one-time, yellow ideas, green projects, purple archive), darker metric variants, gray skip, typography (including a handwritten-feel option for card text), spacing, card aspect ratio (3×5), shadows, motion durations.
- Components: `IndexCard` (category label top-left, zone line, centered title in top third, unlined notes area in middle, metrics strip in bottom fifth, pencil icon top-right), `TabDivider`, `MiniCardBox`, `MiniCard`, `CardSlotGrid`, buttons, toast.
- Base animations with Framer Motion: lift/drop, slide-to-file, miniaturize. Respect `prefers-reduced-motion`.
- `/styleguide` route showing everything in phone and desktop sizes.
- **Tests:** component tests; E2E screenshots of the style guide.
- **Accept:** user reviews the style-guide screenshots and approves (ask before closing the phase).

---

## Phase 2 — Domain core (pure logic, test-first) · `phase-02-domain-core`

### 2.1 Data model
- Types and factories: `Card` (id, title, typeId, details as rich blocks of text and checklist items, tabId, dueDate, routineId, zoneId, projectId, recurrence, metrics overrides, `ownerId`, `assigneeId`, timestamps, status), `Category` (built-in: daily, recurring, one-time, idea, project; custom with color and default frequency), `Tab`, `Routine`, `Zone`, `CompletionRecord` (date, outcome: completed/skipped/blank), `Settings`, `schemaVersion`.
- Validation helpers (e.g. `canFinish(card)`: title required; recurring needs recurrence; one-time needs a tab or date).
- **WL:** 5, 7.3, 7.4, 7.7.
- **Accept:** types compile; validation fully tested.

### 2.2 Tab engine and the Days + Seasons mode
- Mode = a tab-layout definition. Implement **Days+Seasons**: Sun–Sat (pink), Next week, This month, Next month, optional Jan–Dec, Spring/Summer/Fall/Winter (meteorological, N. hemisphere), Someday, Archive (purple).
- Functions: `tabsForMode(mode, settings)`, `tabForDate(date, today, mode)`, `dateRangeForTab(tab, today)`, short abbreviations for tabs (used later on project cards).
- There is **no "This week" tab** (D-052). Day tabs roll over the coming 7 days (D-054).
- **WL:** 4.1, 6. **Tests:** boundary-heavy (week rollovers, month ends, Dec→Jan, season edges, configurable week start).

### 2.3 Recurrence engine
- Own small engine on `LocalDate` (D-060; `rrule` dropped): daily, every N days, weekly on chosen days, monthly by date or by nth weekday, yearly, with end conditions (never/until/count). Matches Google Calendar's options.
- `nextOccurrence(rule, after)`, default "start on" date, human-readable summary text.
- **WL:** 7.7.2. **Tests:** DST, leap years, 31st-of-month, 5th-weekday cases.

### 2.4 Time advancement and filing rules
- `rolloverDay(state, from, to)`: daily cards reappear, recurring cards move to their next occurrence, one-time cards stay put until acted on.
- Missed days: allow back-fill up to 7 days. Beyond that, metrics are left blank (not misses) and missed one-time cards are refiled (WL 8.8).
- **Settled (D-061–D-063):** undated cards are buckets moved only by the user or the review; missed and skipped one-time cards stay on Today; skips only come from user actions. WL 8.9.1 is dropped.
- Weekly-review advancement rules (WL 8.9.1–5) as pure functions (UI comes in Phase 9).
- Skip handling: daily → next day; recurring → next occurrence; one-time → stays pending a reschedule (WL 8.7).
- **Tests:** table-driven scenarios over calendar boundaries.

### 2.5 Persistence
- Dexie schema and repositories for all entities, migrations framework, seed of default categories and settings.
- JSON export/import (full backup) with schema version check.
- **Tests:** integration with fake-indexeddb: CRUD, migration from v1, export→import round-trip.
- **Settled (D-066, D-067):** one migration list upgrades both the database and old backups; import replaces all data, all or nothing.

---

## Phase 3 — MVP: cards and the Today view · `phase-03-mvp-today-view`

### 3.1 App shell and first run
- Routing (Today, Cards, Card box, Settings, Style guide). First-run mode chooser (Days+Seasons active, the other two shown as "coming soon").
- Top bar: mini card box (top-left, reflects the user's own tab dividers, real counts and colors). ~~This-week icon~~ dropped (D-069).
- Zustand stores wired to repositories.
- **WL:** 4, 8.1. **Tests:** component and E2E for first run.

### 3.2 Card editor
- New card (white by default); title (required); details area with free text and checklist items (no visible lines/boxes); off-card type selector as large tap targets; card color animates to the type's color; category label and zone line. ~~Enter finishes~~ → Tab order title → details → File, File above the phone keyboard (D-073). File button and Checklist button (D-074); auto-new blank card after File (D-076).
- **WL:** 7.3, 7.4, 7.6, 7.7 (basic parts). **Tests:** RTL for validation and type switching; E2E create flow.

### 3.3 Filing
- Date picker that auto-files to the right tab, drag a card onto a tab in a tab rail, pencil icon to edit with Delete inside. (Done in 3.2: the File button and its name (D-074), validation messages, auto-new blank card (D-076).) Dropping on a tab files at once; day tabs fill in their date, range tabs file undated (D-078). Discard on the New card screen, Delete with Undo (D-079).
- Recurring cards: recurrence picker from 2.3 and a "start on" default (Google-style quick choices plus Custom…, D-079).
- **WL:** 7.7.2–3, 7.8, 7.9. **Tests:** RTL plus E2E drag and keyboard/tap alternative.

### 3.4 Today view
- Cards due today laid out like index cards on a table; visible count configurable (default 8): cards are sized so that many fit on one screen, the rest scroll (D-081).
- Tap the left half to complete, the right half to skip (faint ✓ / ↷ corner marks, tint on press, Undo toast). Ideas and projects: the right half opens the edit screen (D-081).
- Each card shows the pencil (`IndexCard onEdit`) leading to `#/card/<id>` (3.3, D-080).
- Completed cards miniaturize into a pile at the bottom-left, and their slot stays empty. Condense button appears in the heading row after the first gap (D-083); a Settings toggle turns gaps off. Skipped cards leave no gap (D-081).
- Hold a card to drag it: a folder menu slides out from the right (next six days, Next week, This month, then as many as fit); a drop is a skip for today, by type (D-083). Tapping a one-time card's Skip half opens the same menu with "Pick a date…".
- **Moved here from 3.5 (D-081):** skipping a one-time card takes it off the table and files it at once: drop it on a folder, tap a folder, or pick a date. No "Later" pile.
- **WL:** 8.1, 8.4, 8.5, 8.7 (one-time skips). **Tests:** RTL plus E2E on phone and desktop.

### 3.5 Skips, rollover and catch-up UX
- Recurring cards: double-tap the skip half for a one-off date (WL 8.7). It opens the folder menu with "Pick a date…"; a single tap still skips (D-084). ~~"Later" parks the card bottom-right~~ and ~~immediate reschedule of one-time skips~~ (done in 3.4, D-081).
- First open of a new day: run `rollover` (2.4), and again if the app is left open past midnight (D-085). ~~"Reschedule yesterday's skips" prompt~~: no longer needed, since skips are always filed at once (D-081). Overdue one-time cards stay on Today, tagged "Due …" (D-061, D-084).
- Catch-up for unmarked days up to 1 week back: a banner on Today, and a screen laid out like Today, one section per day, on its own table color, with the same tap halves, pile, Undo, drag to folders and double tap (D-086, D-087). Missed one-time cards show "Also on Today". Unmarked days go blank once dismissed (D-084).
- **WL:** 8.7, 8.8. **Tests:** E2E with a mocked clock across days.
- **🎯 Milestone:** ✅ E2E journey create → file → complete/skip → next day → catch-up passes. The app is usable daily.

---

## Phase 4 — Metrics · `phase-04-metrics`

### 4.1 Metrics domain
- Per-card completion history → grid cells (completed / skipped / blank), ratio and percentage.
- Reset intervals: monthly for daily and several-times-a-week tasks; yearly for weekly/monthly; manual for rarer. One-time cards: skip count only.
- **Tests:** test-first, all intervals and boundaries.

### 4.2 Metrics strip UI
- Small grid of gently colored squares plus a ratio/percentage, in the card's bottom fifth. Darker pink/blue for completed, light gray for skipped. Unobtrusive, no guilt.
- **WL:** 7.5.
- ✅ Done 2026-12-04: up to two rows of squares (latest last) and "12/15"; one-time cards show "Skipped 2×" once skipped (D-093). Records load per card (D-092). The Today hints moved to mid-height (D-094). Skipped squares use a per-card gray (D-095, D-097).

### 4.3 Metrics settings
- Global: show/hide, colors, reset interval, ratio vs percentage. Per-card override by tapping the strip **in the editor**, reached with the card's pencil (D-096). Manual reset.
- **Tests:** RTL for overrides; E2E for tap-to-configure.

### 4.4 Review and put back today's finished cards
- **Done 2026-12-04** (D-100, D-101). The table remembers each finished card's place; the sheet closes after Put back.
- **Added by the user on 2026-12-04 (D-100)**, after using the app: a way back from an accidental Done or Skip once the Undo toast has gone. Not in the wish list. It sits in Phase 4 because the Phase 4 PR was still open and putting a card back removes its metrics record.
- Skipped cards get a small gray pile of their own at the bottom right ("N skipped"), next to the "N done" pile at the bottom left.
- Tapping either pile opens a **Finished today** sheet with two sections, Done and Skipped, newest first. Each card has a **Put back on Today** button.
- Putting a card back removes today's done or skip record, so its metrics are as if it was never marked, puts the card back on the table (in its old slot if the gap is still there, otherwise in its place in the table order, D-101), and shows an Undo toast. A completed one-time card is re-opened. A skipped one-time card that was filed to another day or folder comes back to Today. A recurring card skipped to a one-off date gets its occurrence back.
- Only today's table. Past days are handled by catch-up.
- Keyboard and screen reader: both piles are buttons, and the sheet is a dialog that closes with Escape.
- **Tests:** test-first domain/store tests for putting back each kind (daily, recurring, recurring moved to a one-off date, one-time done, one-time skipped and refiled), the record removed and metrics updated, the slot restored or appended, Undo, and the state kept after reopening the app; RTL for the piles and the sheet; E2E on phone and desktop: complete and skip by mistake, then put back from the sheet. Screenshots: `today-piles`, `finished-today-sheet`.
- ✅ Done 2026-12-04: a "Metrics" section in Settings, and an inline panel under the card in the editor, opened by tapping the strip, with every change saved by Save (D-098). Presets plus a custom color. Ratio or percentage (schema v3, D-099).

### 4.5 Quick dates above the keyboard
- **Added by the user on 2026-12-04 (D-103)**, after using the app: on a phone, the keyboard and the File bar hide the Date and Repeats controls, so you have to close the keyboard and scroll to reach them. In the open Phase 4 PR at the user's choice. Not in the wish list.
- **Quick date chips** (one-time, idea and project cards): a row riding just above the File bar, so it stays above the keyboard: **Today · Tomorrow · Next week · Next month · 📅** (changed by the user, D-103; the last is a calendar icon named "Pick a day…", D-104). A chip **files the card at once**, like dropping it on that tab (D-078): Today and Tomorrow fill in the date; Next week and Next month file undated. A missing title shows the usual message and nothing is filed. "Filed …" with Edit/Undo as now. On the pencil's edit screen a chip saves the card there, like the rail.
- **Pick a day…** (the calendar chip) closes the keyboard and scrolls the Date controls into view, with focus on the date field.
- **Recurring cards:** no chips. A **Repeats** button in the chip row above the File bar closes the keyboard and scrolls the repeat controls into view. Daily cards get neither (they have no date).
- The chip the card is currently set to is marked (`aria-pressed`). Keyboard and screen reader: the chips are a labelled group of buttons, reachable with Tab.
- **Tests:** domain: the chip → tab mapping for every weekday, week starts and a month/year boundary (test-first). RTL: chips per card type, filing at once, missing title, Pick a day…/Repeats moving focus, edit mode. E2E on phone and desktop: write a card and file it with a chip without closing the keyboard; Repeats on a recurring card. Screenshots: `card-editor-chips`, `card-editor-repeats-button`.

---

## Phase 5 — Daily cards and routines · `phase-05-routines`

### 5.1 Building routines
- Drag a finished daily card onto an existing routine or a "new routine" drop zone; finishing by dropping; notification if the card has no title. Tap alternative.
- **WL:** 7.7.1. **Done** (D-105, D-106): Routines rail in the editor, naming on drop, and moving or taking out with the pencil.

### 5.2a Routine cards on Today
- In-place checkbox per item; card occupies 1×, 2× or 3× slots so the grid stays aligned; completed items hide temporarily and the card shrinks back to whole-slot sizes; tap the left of the title to complete all; configurable font size.
- **WL:** 8.2, 8.3. **Tests:** sizing logic test-first; E2E check-off flow.
- **Done** (D-108): a skip mark per item, the title's right half (or a drag to a folder) skips the rest, one text-size setting, and the list scrolls beyond three slots.

### 5.2b Managing routines
- **Managing routines** (moved here from Phase 7 by the user, D-107): a **pencil** in the routine card's top-right corner, as on other finished cards, opens a routine screen. There: rename the routine, reorder its items (drag, with a keyboard/tap alternative), remove an item (it stays a daily card on its own), delete the routine, and a **+ Add item** line at the bottom: type a title, Enter, and it becomes a new daily card in the routine, ready for the next one.
- **Tests:** add-item and reorder rules test-first; RTL for the routine screen; E2E building a routine from inside it.
- Split from 5.2 (CLAUDE.md §8): 5.2a was a full part on its own.
- **Done** (D-109): deleting a routine keeps its cards; reorder by dragging or with Reorder's ▲ ▼.

### 5.3 Routine metrics
- Per-item metrics beside each item, routine-wide metrics colored by fraction completed. A completed routine miniaturizes as a pink card with a white stack under it.
- **WL:** 7.7.1.7, 8.5. **Done** (D-110): numbers per item, a square per day shaded by the share done, and a pink stack with white cards in each pile.

### 5.4 Routine cards in catch-up
- Added by the user after 5.3 (D-111): on each past day in catch-up, a routine's unmarked items show on one routine card that works as on Today, and done items stack under the routine in the day's pile.
- **WL:** 8.8 with 8.2–8.3. **Tests:** grouping test-first; store "all" with one Undo; RTL catch-up screen; E2E catching up a missed routine. **Done** (D-111).

---

## Phase 6 — Ideas and projects · `phase-06-ideas-projects`

### 6.1 Idea cards
- Yellow, no metrics, free text and checklist, filed to Someday by default (drag to any tab or File). Mostly built in Phases 3–4 (D-113); 6.1 pins it down with tests.
- **Added by the user (D-112):** on Today, the right half of an idea or project card moves it to a folder (no skip), like a one-time card's Skip half; the corner pencil is the only way to edit. The folder menu always offers Someday for ideas and projects, pinned below the list so it never needs scrolling (D-114, D-115).
- **WL:** 7.7.4.

### 6.2a Project subtasks behind the scenes
- Reshaped by the user on 2026-12-04 (D-117): **no mini cards under the project** (this changes WL 7.7.5.4). The green project card's checklist *is* its subtask list. Each subtask line is backed by a one-time card titled "[Project]: [subtask]" that stays with the project and shows up nowhere else until the user schedules it (gives it a tab or a date).
- Typing, renaming or removing a line creates, renames or removes its card; renaming the project renames them all. Ticking a line marks its card done and unticking re-opens it; finishing or re-opening the card ticks or unticks the line (both ways). Deleting a project deletes its subtask cards (one Undo brings all back); deleting a subtask card removes its line.
- In the editor, each line of a filed project shows where its card is filed (tab abbreviation) and a button to open the card, where it can be dated like any one-time card (with its own metrics).
- A scheduled subtask card shows it belongs to a project: a small tag with the project's name (tap to open the project) on Today, and "Part of [Project]" in its editor.
- **WL:** 7.7.5.4.

### 6.2b Project card face
- The project card shows its subtasks as a checkbox list, like a routine card: tap a box to tick the subtask, tap its text to open its card. The title's left half completes the whole project; the right half moves it (D-112); the pencil edits. Ticked lines stay, struck through, below the open ones (D-120). The card grows to 1–3 slots like a routine card, then scrolls (D-119). A project can be filed in any folder (Someday by default); it is usually not in a day folder, but may be.
- **WL:** 7.7.5.4.

### 6.3a Scheduling subtasks from the card on Today
- Split from 6.3 (D-121). Hold a subtask line on the green card and drop it on a folder, or tap the button at the end of the line (calendar, or the tab's abbreviation once scheduled) to pick a folder or date. Today is offered too. A scheduled subtask can go "Back to the project". Undo for each (D-122).
- ~~Tap the subtask area to zoom in; over N subtasks, show a stack under the green card~~ (replaced by D-117: there are no mini cards).
- **WL:** 7.7.5.4.

### 6.3b Scheduling subtasks from the editor
- Drag a subtask line onto the editor's tab rail, or use the same button at its end, in a filed project and in one still being written (D-121).
- A new project counts as filed in Someday behind the scenes while it's written, so its subtasks get real cards and can be scheduled. File (or a drop on a tab) then puts the project in Someday or the tab or date picked, and its "filed on" date and other metrics start from then. Discard removes the project and all its subtask cards, with one Undo.
- ~~File for a project suggests the first scheduled subtask's tab~~ (replaced by D-121).
- **WL:** 7.7.5.4–5.

### 6.4 Opening folders from the card box
- Moved here from 7.1 by the user (D-117): tap a divider in the card box to see that folder's cards, so projects and ideas (most often in Someday) can be opened. 7.1 keeps the full card-box visual.
- As built (D-124, D-125): tapping the top-bar box blows the card box up front and center, taller so every tab is at least 44px, with three tab positions and no card counts. Every folder opens (today's opens Today) and shows Today's card faces, with a remembered Cards / List switch. The left half completes a card from any folder (to today's done pile; a repeating card counts as the occurrence it was filed for). The right half moves a card to another folder with no skip, and holding a card (or a list row) drags it onto the slide-out folder menu, now narrower (D-126, D-127); both off for repeating cards until 7.1.
- **WL:** 3.

### 6.5 Project completion
- When the last subtask is completed: confetti and congratulations overlay, then reschedule or archive (Archive tab).
- As built (D-128, D-129): confetti and "Congratulations!" for about 2s (tap to skip), then Archive or "Do it again…" (closing archives). Do it again picks a folder or date, unticks every subtask and reopens the project there. Completing a project from its left half celebrates too. Undo for both.
- **WL:** 8.6.

---

## Phase 7 — Card box, management and settings · `phase-07-card-management`

### 7.1 Card box view
- Full card-box visual: dividers in order and card colors stacked per tab, with no card counts (D-124); tap a divider to open that tab's cards (done in 6.4). The mini box in the top bar shares this rendering.
- ✅ **Divider look (D-045, settled by D-130):** short tabs with a sliver of each divider below, index-card edges peeking up between dividers, dividers a touch darker toward the back; same in the top-bar box. Tap areas stay ≥44px.
- **Pull a recurring card to an earlier day (added by the user on 2026-12-04, D-102):** open a later tab (e.g. Saturday) and drag a recurring card onto any earlier day tab, Today included (with a tap alternative). On that day:
  - Done: it moves on to its next natural occurrence, and the occurrence it was pulled from counts as done (Saturday's square, not an extra one on the day it was done).
  - Skipped, or left unmarked when the day ends: it goes back to its usual day, with no skip and no blank.
  - Tests: domain test-first (pulled across a week or month boundary, onto Today or another earlier day, done, skipped, untouched at rollover, metrics on the occurrence), store, RTL and E2E.
  - ✅ On the earlier day it shows a "From Sat" tag (D-131).
- **WL:** 3.

### 7.2a Browsing every card (split from 7.2, D-133)
- List and grid views of all cards regardless of tab: search, filter chips (type, folder, status, due, routine, project) and sort. The cards in the box by default; rows show where each card is. Zones come with Phase 8 (a Zone filter then).
- **WL:** 7.10.

### 7.2b Bulk actions (split from 7.2, D-133; re-cut by D-135)
- A **Select** button on the Cards page; checkboxes on rows and card faces; Select all (shown) and Done; a bottom bar with "N selected" and the actions.
- **Move** (the slide-out folder menu, Pick a date…): one-time cards, ideas and projects go there; done and archived cards go back in the box there, active again. Daily and recurring cards stay put for now, with a note (pausing is 7.2c).
- **Change type**: the type picker; to a Recurring type, the frequency picker once, for every selected card; if some already have a schedule, a pop-up first: Replace all, Keep theirs, Let me decide for each (one card at a time, Replace / Keep, "Do this for the rest").
- **Archive / Restore** (Restore puts archived cards where their type normally goes) and **Delete**. Every action has one Undo.
- Tests: domain test-first (`cards/bulk.ts`), store, RTL, E2E with screenshots.
- **WL:** 7.10.

### 7.2c Pausing repeating cards (added by the user, D-136)
- Moving a daily or recurring card (bulk Move first) pauses it and its metrics, after a pop-up: Pause / Don't move, with "Do this for the rest".
- Moved to a date or a day/month folder: paused until that day, then back on its schedule. Moved to Someday: paused until moved to a date or its schedule is edited.
- Paused days are left out of the metrics (no squares, not counted). Data change (schema bump), domain test-first (metrics, rollover, Today, filing), store, RTL, E2E.
- ✅ Built as D-140. Looks and resuming (D-139): a dashed tag with a pause icon ("⏸ till Dec 19"); the icon on the Cards row; Resume now in the editor; moving to Today resumes; paused cards move from their folder too.
- **WL:** 7.10, 7.5.

### 7.2d Metrics and colors in bulk (D-135)
- Bulk: turn metrics on or off for the selected cards; give them a color of their own from a large palette of color chips (not a full color picker). A card's own color overrides its type's color everywhere it is drawn. Data change (schema bump).
- ✅ Built as D-142. The user's choices (D-141): 36 chips plus Type's color (now 12 pastels and 24 bolder, neons included: D-143); set from the Cards page (More → Color) and in the editor (a Color button by the type buttons); shown everywhere the card is drawn; metrics On / Off / As in Settings.
- **WL:** 7.10, 5.9.

### 7.3 Settings (split into 7.3a–c on 2026-12-05)
- **WL:** 5.9, 8.1, 8.9.

#### 7.3a Page layout and preferences ✅
- One scrolling page with headings (D-146): Today (cards on one screen, gaps, routine text size), Cards (text size slider with a sample card, handwriting), Calendar (week start, review day, Jan–Dec tabs), Metrics.
- Cards behind month tabs show behind their season while the month tabs are off (D-145).
- Tests: domain, theme, RTL, E2E (`e2e/settings.spec.ts`).

#### 7.3b Colors and categories ✅
- A color for each type (its tab and its cards; a card's own color wins, D-141), custom categories with a name, color and default frequency; the editor pre-fills a new card's frequency from its category.
- Settled (D-152–D-155): cards keep their own colors (no clear-all); a Card types list with sheets and a Tab colors list; the 36 card chips plus Default; built-in names fixed; default frequency = a simple rule from today; delete moves the cards to a type that works the same way, with Undo.
- Tests: domain (category rules, deleting a category that has cards), repositories, RTL, E2E.

#### 7.3c Backup ✅
- Export and import (import replaces everything; offer an export of the current data first, then confirm — D-067).
- Tests: RTL, integration round trip, E2E download and upload.
- Settled (D-156, D-157): a Backup section last; one summary sheet with Export my data first / Replace my data / Cancel; Undo after an import; Last exported date.

### 7.4 Slide-out folders in the card editor (added by the user on 2026-12-05, D-134) ✅
- When a card (or a subtask line) is dragged in the card editor, the folders slide out from the right, as on Today and in the card box, instead of the tab rail along the bottom.
- ✅ Settled (D-158): the rail goes away entirely. Tapping files through the quick dates and the Date field. Built as D-159. Someday is pinned below the folders for every card, everywhere (D-160).
- Tests: RTL and E2E for dragging onto the slide-out folders from the editor (new card, editing, a subtask line), updated screenshots.

### 7.5 Card types on one row in the editor (added by the user on 2026-12-05, D-138) ✅
- On the card editor (new card and editing), the card type buttons fit on **one row**, even if that means shrinking each to a one-letter abbreviation of its type (e.g. D, R, O, I, P). Today they can wrap onto three rows on a phone, which takes too much room.
- ✅ Settled (D-161): full names when they fit, else short labels (D R O I P, more letters when shared); rows of five on a phone with the built-in types first and custom types on a second row; the Color swatch ends the first row.
- Tests: RTL (every type still reachable and named for screen readers), E2E at phone and desktop widths (one row, no sideways scroll), updated screenshots.
- **WL:** 7.4.6.

---

## Phase 8 — Zone/group creation · `phase-08-zones`

### 8.1 Creation chooser ✅
- "Cards" area: half-screen split, individual card (picture and short explanation) vs zone/group (a list turning into cards).
- ✅ Settled (D-162): + New card stays a shortcut to the editor; "Cards" becomes "Cards/Zones", a landing page with the Cards and Zones halves side by side on every screen; Zones opens a list of zones (creating and opening a zone is 8.2).
- **WL:** 7.1, 7.2.

### 8.2 Zone page ✅
- "+ New zone" on the Zones page (D-162); tapping a zone in the list opens its page.
- ✅ Settled (D-163): one line per task (text, D / W / M, card mark), always an empty line to type into, saved as you go; ✓ opens the card and renaming a task renames its card.
- Title, optional zone color, a table of task / frequency (daily, weekly, monthly) / card-exists indicator. Revisit and extend later.
- **WL:** 7.11.1–4.

### 8.3 Bulk generation and review ✅
- ✅ Settled (D-164): Daily → Daily cards, Weekly/Monthly → Recurring; weekly cards on the last day of the week and monthly on the last day of the month until moved; slide-out folders and tap; nothing is made until File. Built as D-165, with the zone shown on card faces and a Zone filter in the card list.
- Create cards for rows without one (title, zone line, category, prefilled recurrence). Review screen sections: today / this week / this month, each with a toggle to tomorrow / next week / next month, alternating background shades, tab rail on the right to drag cards, File-all for the rest.
- **WL:** 7.11.5–6.

---

## Phase 9 — Weekly review and nudges · `phase-09-weekly-review`

### 9.1 Review trigger and selection
- On the review day (Sunday by default), show the sections from `reviewSections` (2.4, D-062): Next week and This month every time; Next month and the coming month's season when a month starts in the coming week. A missed review is not made up later: only the current one is offered (D-063).
- ✅ Done (D-167): a banner on Today from the review day until the next one (Not now hides it until tomorrow), and a first, read-only `#/review` page.
- **WL:** 8.9.

### 9.2 Review screen
- Sections per tab with a mini tab on the left (tap to collapse), alternating backgrounds, tab rail for dragging. On finish, apply `finishReview` (2.4): skips for cards left in Next week, and in This month at the month's last review.
- **WL:** 8.9.2–5 (8.9.1 dropped, D-061).
- ✅ Done (D-169): mini tabs that fold sections, drag or tap to move (right away, with Undo), Finish with a summary.

### 9.3 "Hard to start" nudge
- ✅ Confirmed (D-170): a skip from a review counts like any other, so "every third skip" covers "third stay through a review".
- After every third skip, or third stay in This week through a review, prompt: "This task looks hard to start. Want to break it into smaller tasks?" with options: no, just skip / make it a project / make it a series of tasks.
- **WL:** 8.10.
- ✅ Done (D-170): asked at the third skip since last done or asked (Today, Catch-up, review summary); a series of tasks becomes one-time cards behind Next week; a project opens the editor as a project.

### 9.4 Setting for the "hard to start" nudge
- Added at the user's request after 9.3 (WISHLIST "Added later" 4). A Nudges section in Settings: ask or not, and after how many skips (2–10, 3 by default). The question shows "Asked after N skips · Change", which opens Settings at that section.
- **WL:** 8.10; "Added later" 4.
- ✅ Done (D-171).

---

## Phase 10 — Additional modes · `phase-10-modes`

### 10.1 Classic tickler mode
- 1–31 day tabs plus Jan–Dec on the tab engine.
- **WL:** 4.2.

### 10.2 Daily / Weekly / Monthly mode
Split in two (D-173): the mode organizes how often things are done, not dates.
- **10.2a The rules:** the tab layout (Daily, Weekly warm white, Monthly, Someday, Archive); Weekly/Monthly cards with no schedule, or an optional one that brings them to Today on their day; pulling to Today and back; done this week/month and its order; rollover, chips, review, folders; the store's records for the period.
- **10.2b Colors, the editor and first run:** the mode's card and tab colors (D-174); the type row Daily · Weekly · Monthly · One-time; the optional day for Weekly/Monthly cards; the Today · Daily · Weekly · Monthly chips; no Repeats button; first run offers the mode; E2E and screenshots.
- **10.2c The folders:** cards done this week/month a medium shade darker with "✓ done this week / month"; "Do it today" from a folder by tap and by dragging onto Daily; metrics counted in weeks or months done; E2E and screenshots.
- **WL:** 4.3.

### 10.3 Switching modes
- Change mode in settings and remap cards across layouts with a preview before applying.
- **WL:** 4 ("crossover later").

---

## Phase 11 — Polish and hardening · `phase-11-polish`

### 11.1 Animation pass
- Lift, slide-to-file, miniaturize, condense; tuned for 60 fps on mid-range phones. Quick and light (about 0.2 s, soft settle, no bounce); a card dropped on a folder shrinks and slips behind its tab. No flip (the user's choice, D-179).

### 11.2 Performance
- Budget: Lighthouse performance ≥ 90 on mobile; time-to-interactive targets; 1,000-card data set stays smooth. Lighthouse CI job.
- Targets set in 11.2 (D-180): Lighthouse (mobile, median of 3) score ≥ 90, interactive ≤ 3.5 s, blocking ≤ 300 ms; first load ≤ 210 KB JS and 10 KB CSS gzipped; with 1,000 cards, Today, the card box, a folder, the Cards list, search and filing each appear within 1–1.5 s on a desktop CPU (E2E).

### 11.3 Accessibility
- axe checks in E2E, keyboard and screen-reader alternatives for every drag, pastel contrast fixes, focus management.
- Done (D-181): axe scan of every screen and dialog (WCAG 2.2 AA, phone + desktop); contrast tests for every color; focus kept in dialogs and given back; focus to the next card after one leaves; focus to the heading on a new screen; toasts in an always-present live region; drag announcements with names; a keyboard-only E2E journey.

### 11.4 Morning, afternoon and evening on Today (moved up from Phase 12+ by the user, 2026-12-08, D-182)
The Today table in three areas, so the cards lie in the order of the day (WISHLIST "Added later" 2; D-149–D-151, D-182). Split in three parts:

#### 11.4a Areas in the domain and data
- `Card.dayPart` (`morning` / `afternoon` / `evening`, or none) and `Card.dayPlace` (its place inside the area) for repeating cards (daily, recurring, routines): remembered until moved again. Routines get the same two fields.
- A one-time card, idea or project moved to another area keeps it only for that day: stored with the day's Today table, not on the card.
- Table order: by area, then by place inside the area. A card with no area starts in Afternoon (the middle area, D-150/D-151). A card with no place yet (new, or back from a folder) goes at the end of its area. Gaps left by finished cards stay in their area; condense closes them inside each area.
- Area names in Settings (`dayPartNames`), default Morning / Afternoon / Evening.
- Migration (no change for existing cards: all start in Afternoon, in today's order), backups include the new fields.
- Tests: ordering, newcomers at the end, a one-time move lasting the day, the next day's table, condense per area, migration and import.
- Done (D-183): `Card`/`Routine` `dayPart` + `dayPlace`, `TodayTable.placed`, `settings.dayPartNames`, schema v12; `@domain/advance/dayParts.ts` (spots and their order) and `arrangeTable.ts` (`arrange`, `applyArrangement`, `tableItems`); store `arrangeOnTable`; repository `meta.arrangeToday`. Nothing visible yet.

#### 11.4b Areas on the Today table
- Each area has a faintly different table tone, and a small, light label ("Morning") before its first card. An empty area shows nothing and takes no room.
- Drag: picking up a card slides out the folders as now, and the three areas light up on the table. Dropping on a folder files the card; dropping on the table moves it to that area, at the spot where it was dropped (between two cards). An empty area can still be dropped on while a card is carried.
- Screen-reader announcements for the area moves (D-181 style).
- Tests: component tests for the tones, labels and order; E2E for dragging between areas and within one, on phone and desktop, with screenshots.
- Done (D-184): the user chose area bars down the left edge while carrying, and the labels in the gap above each area's first card. Drop on a card's left or right half to go before or after it. The folder menu is narrower while carrying (user request).

#### 11.4c Choosing an area without dragging, and the names
- The folder menu (tap the Skip half) gets three area buttons at its top ("Move to Morning"); the card goes to the end of that area.
- The card editor gets an area choice for repeating cards (their usual area) and routines; for a one-time card, idea or project on today's table, it moves it for today.
- Settings: rename the three areas.
- Tests: component tests; E2E keyboard journey (move between areas with the menu), editor and Settings.
- Done (D-186): the user made the menu row and the editor row optional, off by default, behind one switch in Settings → Today. The names are renamed there too.

### 11.5 Starter templates
- Optional packs from the SHE notes: "up and dressed" morning routine, make the bed, room-by-room zone lists, basic week plan.
- **WL:** SHE notes.
- Split in two (2026-12-09, D-187):

#### 11.5a The packs, and adding them from Settings
- Four packs: Up and dressed (a morning routine, Make the bed one of its items), Evening wind-down (an evening routine), Room lists (zones with daily, weekly and monthly tasks), Basic week plan (weekly cards on chosen days, with an optional meal plan).
- Settings → Starter packs: each pack opens a preview with a tick box per item; Add makes what is ticked, with Undo.
- Tests: domain (content, picks, building each pack), store and repository (add, Undo), the preview sheet, E2E from Settings.
- Done (D-187).

#### 11.5b The packs on the first run
- An optional last step of the first run, "Want a head start?", with the same packs and a Skip button.
- Tests: component and E2E (skip, and add a pack during the first run).
- Done (D-188).

### 11.6 Regression suite
- Full E2E journey suite and visual baselines for key screens.
- Split in two (2026-12-09, D-189):

#### 11.6a Journeys and the coverage map
- `e2e/journeys.spec.ts`: long journeys across features and days (first run with a pack, Today, catch-up, weekly review, zones, a layout switch, a backup moved to a new browser).
- A household fixture with fixed ids and times (`e2e/household.ts`), the base for the visual baselines.
- `docs/TESTS.md`: each wish-list item and the tests that cover it.
- Done (D-189).

#### 11.6b Visual baselines
- `toHaveScreenshot` baselines for the key screens, drawn from the household fixture with a fixed clock and no motion.
- The baselines are made on CI (its fonts differ from the cloud container's, D-166) and committed; they are checked on CI only.
- Tests: the baseline spec; the phase PR follows.
- Done (D-190).

---

## Phase 12 — Follow-up tasks · `phase-12-follow-ups`
WL "Added later" 1 (D-116). Finishing a one-time task that needs another step (e.g. "called the doctor, left a message") makes a follow-up card that is easy to create, easy to schedule, and clearly linked to the card it came from. Designed with the user on 2026-12-09 (D-191):
- **Start:** the toast after finishing a one-time card offers **Follow up** beside Undo.
- **Schedule:** the editor opens on a new card titled "Follow up: <original>", filed behind Tomorrow, with the quick dates one tap away.
- **Link:** the follow-up card's face shows a faint "↳ from <original>" line; in the editor, both cards show the link and open each other.
- **Chains:** a follow-up can have its own follow-up; the editor lists the whole chain, oldest first.

### 12.1 The link behind the scenes
- Cards gain `followUpOf` (schema v13, no new index; backups carry it; a card can't follow itself up).
- `src/domain/advance/followUps.ts`: `followUpTitle`, `makeFollowUp` (a one-time draft dated tomorrow, same zone and people), `followUpOrigin` (a deleted original is `'missing'`), `followUpsOf`, `followUpChain` (the whole chain from any card in it, oldest first; stops at a deleted original; guards against loops).
- Tests: domain unit tests, the migration, and backup round trips.
- Done (D-192).

### 12.2 Follow up from the toast
- Finishing a one-time card on Today offers Follow up in the toast; it opens the editor on the new follow-up draft.
- Closing the editor without changes throws the draft away.
- Tests: component tests and a Playwright journey (phone and desktop) with screenshots.
- Done (D-193).

### 12.3 Showing the link
- The faint "↳ from <original>" line on the follow-up card's face, in its top-left corner under the type (D-194).
- The chain in the editor, oldest first; tapping a card opens it. A deleted original shows as gone.
- Tests: component tests and E2E with screenshots. The visual baselines (D-190) don't change: the household fixture has no follow-ups (D-194).
- Done (D-194).

---

## Phase 13 — Polish from daily use · `phase-13-solo-polish`
Chosen by the user on 2026-12-10 (D-195): get the one-person app dialed in before anything for families or teams. The phase works through the improvements the user logs in STATUS ("Quick fixes to make later"), one small part each; new ones become new parts.

### 13.1 The new-card button row on one line
- File, the trash, Checklist and Select text share one row that never wraps, under the quick dates. File is a little narrower; on a narrow row (under 21rem) Checklist shows only its icon.
- Tests: `e2e/editorBar.spec.ts` (phone, desktop, 320 px) with screenshots; the editor visual baselines are made again on CI.
- Done (D-195).

### 13.2 Swipe a toast away
- A sideways swipe past a threshold, or a quick flick, slides the toast off and closes it; a short drag springs back. The ✕ stays for keyboard and mouse. Reduced motion: closes at once.
- Tests: unit tests for the swipe rule (`swipe.test.ts`); Playwright swipes with touch on the phone project and the mouse on desktop (`e2e/toastSwipe.spec.ts`): either way, the spring back, a swipe from Undo, taps, reduced motion.
- Done (D-196).

### 13.3 Typing in a long checklist stays quick
- The user found the editor getting very slow after the third or fourth checklist item. Cause: after every keystroke, every line of the details was sized again to fit its text, and each sizing forced the browser to lay out the page, so each keystroke cost more with every line. Now only a new or changed line is sized, and not at all where the browser sizes text boxes by itself (`field-sizing: content`, already in the CSS).
- Tests: `DetailsEditor.test.tsx` (only the changed line is sized), `autosize.test.ts`, and a keystroke timing on the 12th line in `e2e/performance.spec.ts`.
- Done (D-197).

### 13.4 Scrolling Today over a routine
- The user found that Today doesn't scroll when a swipe starts on a routine's items, so a screen full of routines hardly scrolls. Cause: the routine's item list, its own scroll area for long routines, kept every swipe (`overscroll-behavior: contain`), even when it had nothing to scroll. Now a swipe it can't take (the list fits, or is at its end) scrolls the page.
- Tests: `e2e/routineScroll.spec.ts`, a touch swipe on the phone and the mouse wheel on desktop over a routine's items.
- Done (D-199).

### 13.5 Swiping between days: the day pager
Asked by the user on 2026-12-10 (D-198): swipe left and right on Today to see the days before and after.
- A sideways swipe anywhere on Today, or ‹ › buttons by the date, moves a day at a time, up to a week back and a week ahead. Holding a card still drags it. Today's header names the day shown ("Yesterday", "Tomorrow", or the weekday and date) with a way back to Today.
- **Past days** show what happened: Finished, Skipped and Not marked, from that day's records and done cards. Read-only in this part.
- **Future days** are laid out like Today, by area, with the one-time, recurring, project and idea cards that will be on the table that day; no daily cards and no routines. Read-only in this part; tapping a card opens it in the editor.
- Tests: domain tests for what a past and a future day show (month/year edges, DST, leap day, schedules moved, pulled and paused); component tests (`TodayDays.test.tsx`); Playwright swipes with touch on the phone and the buttons on desktop (`e2e/dayPager.spec.ts`), with screenshots `day-tomorrow` and `day-yesterday`. The Today visual baselines are made again on CI (the ‹ › buttons).
- Done (D-200).

### 13.6 Finishing a card from a future day
- On a future day, a one-time or recurring card can be marked done right there. It counts as done today and goes onto today's done pile, as if it had been moved to today and finished; Undo and Put back work as for any finished card. A recurring card moves on to its next occurrence after that day's.
- Tests: domain tests for finishing ahead (a recurring card's occurrence, metrics); component and Playwright tests.
- Done (D-201): a card on its own next date only; a recurring card's later occurrences, projects and ideas stay read-only. Built on `completeInBox`, as finishing a card from an opened folder (6.4). Tests: `canFinishAhead` in `otherDay.test.ts`, `TodayDays.test.tsx`, `e2e/dayPager.spec.ts` (screenshot `day-finished-ahead`).
- Added (D-202, the user's ask): a project on a day ahead works as on Today, by tap: its subtask lines tick and schedule, Done finishes it today, and its right half moves it. Tests: `otherDay.test.ts`, `TodayDays.test.tsx`, `e2e/dayPager.spec.ts` (screenshot `day-ahead-project`).

### 13.7 Changing a past day
- On a past day, a card can be marked done or skipped, or its mark cleared, for daily, recurring and one-time cards. A one-time card no longer done goes back on today's table.
- Tests: domain tests for each change and its metrics; component and Playwright tests.
- Done (D-203): a tap opens a sheet with the other marks and Open card; a one-time card is skipped with the folder menu. `changePastMark` and `pastMarkChoices` in `otherDay.ts`, the store's `changePastDay` (Undo: `undoCatchUp`). Tests: `otherDay.test.ts`, `src/state/pastDay.test.ts`, `TodayDays.test.tsx`, `e2e/dayPager.spec.ts` (screenshot `day-past-mark`).

---

## Phase 14+ — Future (on hold; detail when reached)
On hold by the user's choice (2026-12-10, D-195) until the one-person app is dialed in.
- **Follow-up tasks:** Phase 12 (D-191).
- **Top, middle and bottom of Today:** moved up to Phase 11, part 11.4 (D-182).
- Cloud sync and accounts (data already has `ownerId`).
- Family groups and roles; Delegate tab.
- Assigning cards: auto-accepted for kids, accept/reject for adults, rejection returns ownership to the originator.
- Capacitor wrapper for app stores.
- Role-based routine suggestions.
