# Project Status

> Update this file at the end of every part (see CLAUDE.md §7).

## Current position
- **Phase:** 13 — Polish from daily use
- **Branch:** `phase-13-solo-polish` (started again from `main` after PR #17, 13.1–13.2, merged)
- **State:** 13.1 and 13.2 merged in PR #17. 13.3 (checklist typing lag) done 2026-12-10 (D-197). 13.4 (scrolling over a routine) done 2026-12-10 (D-199). 13.5 (the day pager) done 2026-12-10 (D-200). 13.6 (finishing ahead) done 2026-12-10 (D-201), with projects on a day ahead added (D-202). 13.7 (changing a past day) done 2026-12-10 (D-203). The phase's PR is open.

## Next up
**Phase 13's PR** (13.3–13.7) from `phase-13-solo-polish` to `main` waits for review and merge by a person. Phase 13 can take more parts if the user logs more improvements.

## Deferred design decisions (D-045)
- ✅ **Tab divider look:** settled in 7.1 (D-130): short tabs, a sliver of each divider, card edges between them, darker toward the back.
- ✅ **This-week icon:** dropped (D-069). The top-left mini card box shows the user's own dividers instead.

## Quick fixes to make later
Small changes the user asked for, not tied to a part. Pick them up when the user says so, or in a part that touches the same screen. Tick and date each one when it's done.
- [x] **Cards lost: keep the data for good (2026-12-07):** the user's cards vanished twice on Android (the welcome screen came back). The browser evicted the database, which was never marked persistent. Done 2026-12-07 (D-177): the app asks for persistent storage on every open, Settings → Backup shows whether the cards are kept, and the welcome screen offers "Restore from a backup…". Confirmed by the user on 2026-12-09: their Android phone's Settings → Backup says the cards are kept for good.
- [x] **Routines across the bottom (2026-12-06):** done 2026-12-07 (D-178). when dragging a daily card to a routine, the routines along the bottom of the screen should fit three across on small screens. Only two fit now.
- [x] **No Recurring button in the editor's bottom tray for recurring cards (2026-12-06):** done 2026-12-07 in 10.2b (D-174). it repeats what the card already is, and it covers the recurrence picker.
- [x] **Less of each card showing in the card box (2026-12-06):** done 2026-12-07 (D-178): each card is a thin line. show less of the top of each card behind a tab. With six or seven cards behind one tab, that tab takes up a large share of the box.
- [x] **Cards/Zones fits the phone's width (2026-12-07):** done 2026-12-07 (D-178): long card titles stretched the Cards list. the Cards/Zones screen is wider than the phone, so it scrolls sideways. Everything should fit within the screen's width.
- [x] **Select a card's whole text and checklist (2026-12-07):** done 2026-12-07 (D-178): Select text in the editor's tray. selecting text in a card's notes or checklist stops at one line. It should be possible to select the whole list at once, for example to copy it.
- [x] **Routine titles left-aligned (2026-12-07):** done 2026-12-07 (D-178). routine titles are centered now. Align them left, so a long title that is cut off shows the start of its first word rather than the middle words.
- [x] **Hold to drag works the first time while typing (2026-12-07):** done 2026-12-07 (D-178): the keyboard closing resized the window, which cancelled the drag. in the card editor (and maybe elsewhere), when the cursor is in the card's text and the user holds the drag area, the folder menu slides out and straight back in, and the user has to let go and hold again to drag. A hold should start the drag at once, so the card can be dropped on a folder without letting go.
- [x] **Weekly review only on review day, and once (2026-12-07):** done 2026-12-08 (D-185): backups now keep the last finished review, and an import keeps the later of the backup's and the device's. the review banner came back on Monday after the user had finished the review on Sunday night, again after re-importing their cards, and again after filing a new card behind Next week. It should come up only on the review day, and once finished, not again until the next review day. Two causes found: (1) `reviewDoneOn` is not in backups, and an import clears it (the meta table is emptied), so a re-import forgets the finished review; keep it across an import, as `lastExported` is, or put it in backups. (2) D-167 offers the review from its review day until the next one whenever a card is waiting, so a missed or unfinished review stays on offer all week. The user's answer (2026-12-08, D-185): a missed or unfinished review is offered every day until it's finished or the next review day comes; once finished, not again until the next review day. That is what D-167 already does, so (2) needs no change: the fix is (1), keeping `reviewDoneOn` across an import. Check that the banner after filing a card behind Next week came from the same lost `reviewDoneOn`.
- [x] **Swipe a toast away (2026-12-09):** done 2026-12-10 in 13.2 (D-196). the user likes the toasts but sometimes wants to dismiss one early. A swipe should dismiss a toast, as the ✕ does now; keep the ✕ for keyboard and mouse.
- [x] **The new-card button row on one line (2026-12-09):** done 2026-12-10 in 13.1 (D-195). in the new-card editor, adding the copy-text icon (Select text, D-178) made the row with Checklist, the copy icon, the trash and File wrap to two lines on the user's phone. It should only ever take one line; two cover too much of the screen.

## Open questions for the user
None.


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
- [x] 2.2 Tab engine and Days+Seasons mode — 2026-12-02
- [x] 2.3 Recurrence engine — 2026-12-02
- [x] 2.4 Time advancement and filing rules — 2026-12-03
- [x] 2.5 Persistence — 2026-12-03

### Phase 3 — MVP: cards and the Today view
- [x] 3.1 App shell and first run — 2026-12-03
- [x] 3.2 Card editor — 2026-12-03
- [x] 3.3 Filing — 2026-12-03
- [x] 3.4 Today view — 2026-12-03
- [x] 3.5 Skips, rollover and catch-up UX 🎯 — 2026-12-03

### Phase 4 — Metrics
- [x] 4.1 Metrics domain — 2026-12-04
- [x] 4.2 Metrics strip UI ✋ — 2026-12-04
- [x] 4.3 Metrics settings — 2026-12-04
- [x] 4.4 Review and put back today's finished cards — 2026-12-04 (added by the user, D-100)
- [x] 4.5 Quick dates above the keyboard — 2026-12-04 (added by the user, D-103)

### Phase 5 — Daily cards and routines
- [x] 5.1 Building routines — 2026-12-04
- [x] 5.2a Routine cards on Today — 2026-12-04
- [x] 5.2b Managing routines — 2026-12-04 (split from 5.2; D-107, D-109)
- [x] 5.3 Routine metrics — 2026-12-04 (D-110)
- [x] 5.4 Routine cards in catch-up — 2026-12-04 (added by the user, D-111)

### Phase 6 — Ideas and projects
- [x] 6.1 Idea cards — 2026-12-04 (D-112–D-115)
- [x] 6.2a Project subtasks behind the scenes — 2026-12-04 (reshaped and split, D-117, D-118)
- [x] 6.2b Project card face — 2026-12-04 (D-119, D-120)
- [x] 6.3a Scheduling subtasks from the card on Today — 2026-12-05 (split, D-121, D-122)
- [x] 6.3b Scheduling subtasks from the editor — 2026-12-05 (D-121, D-123)
- [x] 6.4 Opening folders from the card box — 2026-12-05 (moved from 7.1, D-117; D-124 to D-127)
- [x] 6.5 Project completion — 2026-12-05 (D-128, D-129)

### Phase 7 — Card box, management and settings
- [x] 7.1 Card box view — 2026-12-05 (D-130, D-131, D-132)
- [x] 7.2a Browsing every card — 2026-12-05 (split from 7.2, D-133)
- [x] 7.2b Bulk actions — 2026-12-05 (D-135, D-137; re-cut into 7.2b–d)
- [x] 7.2c Pausing repeating cards — 2026-12-05 (D-136, D-139, D-140)
- [x] 7.2d Metrics and colors in bulk — 2026-12-05 (D-141, D-142)
- [x] 7.3a Page layout and preferences — 2026-12-05 (split from 7.3; D-145–D-148)
- [x] 7.3b Colors and categories — 2026-12-05 (D-152, D-153, D-154, D-155)
- [x] 7.3c Backup — 2026-12-05 (D-156, D-157)
- [x] 7.4 Slide-out folders in the card editor — 2026-12-05 (added by the user, D-134; D-158–D-160)
- [x] 7.5 Card types on one row in the editor (added by the user, D-138) — 2026-12-05 (D-161)

### Phase 8 — Zone/group creation
- [x] 8.1 Creation chooser — 2026-12-06 (D-162)
- [x] 8.2 Zone page — 2026-12-06 (D-163)
- [x] 8.3 Bulk generation and review — 2026-12-06 (D-164, D-165)

### Phase 9 — Weekly review and nudges
- [x] 9.1 Review trigger and selection — 2026-12-06 (D-167)
- [x] 9.2 Review screen — 2026-12-06 (D-169)
- [x] 9.3 "Hard to start" nudge — 2026-12-06 (D-170)
- [x] 9.4 Setting for the "hard to start" nudge — 2026-12-06 (D-171; added to the open Phase 9 PR)

### Phase 10 — Additional modes
- [x] 10.1 Classic tickler mode — 2026-12-06 (D-172)
- [x] 10.2a Daily / Weekly / Monthly: the rules — 2026-12-07 (split from 10.2, D-173)
- [x] 10.2b Daily / Weekly / Monthly: colors, the editor and first run — 2026-12-07 (D-174)
- [x] 10.2c Daily / Weekly / Monthly: the folders — 2026-12-07 (D-175)
- [x] 10.3 Switching modes — 2026-12-07 (D-176)

### Phase 11 — Polish and hardening
- [x] 11.1 Animation pass — 2026-12-07 (D-179)
- [x] 11.2 Performance — 2026-12-07 (D-180)
- [x] 11.3 Accessibility — 2026-12-08 (D-181)
- [x] 11.4a Today areas: domain and data — 2026-12-08 (D-183)
- [x] 11.4b Today areas: on the table — 2026-12-08 (D-184)
- [x] 11.4c Today areas: menu, editor and names — 2026-12-08 (D-186)
- [x] 11.5a Starter packs: the packs, from Settings — 2026-12-09 (D-187)
- [x] 11.5b Starter packs: on the first run — 2026-12-09 (D-188)
- [x] 11.6a Regression suite: journeys and the coverage map — 2026-12-09 (D-189)
- [x] 11.6b Regression suite: visual baselines — 2026-12-09 (D-190)

### Phase 12 — Follow-up tasks
- [x] 12.1 The link behind the scenes — 2026-12-09 (D-191, D-192)
- [x] 12.2 Follow up from the toast — 2026-12-09 (D-193)
- [x] 12.3 Showing the link — 2026-12-09 (D-194)

### Phase 13 — Polish from daily use
- [x] 13.1 The new-card button row on one line — 2026-12-10 (D-195)
- [x] 13.2 Swipe a toast away — 2026-12-10 (D-196)
- [x] 13.3 Typing in a long checklist stays quick — 2026-12-10 (D-197)
- [x] 13.4 Scrolling Today over a routine — 2026-12-10 (D-199)
- [x] 13.5 Swiping between days: the day pager — 2026-12-10 (D-198, D-200)
- [x] 13.6 Finishing a card from a future day — 2026-12-10 (D-201, D-202)
- [x] 13.7 Changing a past day — 2026-12-10 (D-203)

## Hand-off notes (latest first)

### 2026-12-10 — Part 13.7
- Built (D-203): `pastMarkChoices` and `changePastMark` in `src/domain/advance/otherDay.ts`; the store's `changePastDay` (reuses `changeCatchUp`; Undo is `undoCatchUp`); `PastDay` and `PastMarkSheet` in `OtherDay.tsx` (the sheet, and `FolderMenu` for a one-time skip). Tests: `otherDay.test.ts`, `src/state/pastDay.test.ts`, `TodayDays.test.tsx`, `e2e/dayPager.spec.ts` (screenshot `day-past-mark`).
- A tap on a past day's card now opens the sheet, not the card: E2E steps that opened a card from a past day click Open card.
- Phase 13 is complete for now; its PR is open.

### 2026-12-10 — Part 13.6, projects on a day ahead
- Built (D-202): `FutureDay` in `OtherDay.tsx` draws a project with `ProjectLines` and its span, and opens `FolderMenu` (tap mode) to move the project or schedule a subtask; `canFinishAhead` takes projects. Tests: `otherDay.test.ts`, `TodayDays.test.tsx`, `e2e/dayPager.spec.ts`.
- On a project with lines, the lines cover the middle of the right (move) half, on Today as well; only its top, with ▷▷, takes a tap. The E2E test taps there.

### 2026-12-10 — Part 13.6
- Built (D-201): `canFinishAhead` in `src/domain/advance/otherDay.ts`; `FutureDay` in `OtherDay.tsx` finishes with `completeInBox` and shows the toast. Tests: `otherDay.test.ts`, `TodayDays.test.tsx`, `e2e/dayPager.spec.ts`.
- For 13.7: catch-up already marks past days (`catchUpOutcome`, `reopenCard` in `src/domain/advance/catchUp.ts`, and the catch-up screen's store actions); `PastDay` in `OtherDay.tsx` lists the cards. Clearing a mark means deleting that day's record (and, for a one-time card, `reopenCard`). Past records come from the store's `pastRecords`.
- A swipe within a moment of a put-back (while Today's cards are still sliding into place) can spring back without changing the day. The E2E helper waits for `document.getAnimations()` to be empty first. Not looked into further.

### 2026-12-10 — Part 13.5
- Built (D-200): `src/domain/advance/otherDay.ts` (`futureDayCards`, `pastDay`, `pagerOffset`, `DAY_PAGER_DAYS`); `src/features/today/dayPager.ts` (the day shown, `dayTitle`), `useDaySwipe.ts`, `OtherDay.tsx` (`PastDay`, `FutureDay`); `TodayPage` wraps the page in the swipe area, renders the table through `renderTable()` (a render function, so the table keeps its state) and `DayNav`. Tests: `otherDay.test.ts`, `TodayDays.test.tsx`, `e2e/dayPager.spec.ts`.
- For 13.6: `FutureDay` draws `TodayCard` with `disabled`; give it `onComplete`. The finish should go through the table's store action so it lands on today's done pile with Undo and Put back (`completeOnTable`, `finished` in `TodayTable`). A recurring card finished ahead counts on that day's occurrence (`pulledFrom`-like, D-102): see `pullCard` in `src/domain/advance/pull.ts`.
- Visual baselines: `today`, `today-empty` and `card-box` (both projects) made again on CI run 48555074261 for the ‹ › buttons; desktop `editor-project` from run 48548707365 (13.3: the browser now sizes the details lines, 1 px higher). The environment now also allows `productionresultssa3` and `productionresultssa14.blob.core.windows.net` for artifacts.
- Swiping in E2E: swipe from the heading, not the middle of `main`: on a long page that point can be under the toast, which has its own swipe. Wait for `document.getAnimations()` to be empty before a screenshot.

### 2026-12-10 — Part 13.4
- Built (D-199): `.items` in `RoutineCard.module.css` no longer sets `overscroll-behavior`. Test: `e2e/routineScroll.spec.ts`.
- Touch scrolling in tests: CDP `Input.dispatchTouchEvent` moves scroll the page; `Input.synthesizeScrollGesture` did nothing here. Whether a contained list traps a swipe depends on the layout: in a short viewport the old CSS passed, so the spec adds room below the table instead.

### 2026-12-10 — Part 13.3
- Built (D-197): `DetailsEditor` sizes only new or changed lines; `autosize` is a no-op where `field-sizing: content` works (`sizesByItself`). Tests: `DetailsEditor.test.tsx`, `autosize.test.ts`, the checklist timing in `e2e/performance.spec.ts`.
- To profile typing: a throwaway Playwright spec with `Emulation.setCPUThrottlingRate` 4 and `Profiler.start/stop` over CDP, then sum self time by function. A `requestAnimationFrame` in the page under test stalls `keyboard.type` here; time with `setTimeout(0)` instead.
- For 13.5: Today is `src/features/today/TodayPage.tsx` (dnd-kit table, 742 lines); `todayCards` / `placeCard` in `src/domain/advance/today.ts` decide what is on a day's table; past days come from `CompletionRecord`s by date plus `doneAt` for done one-time cards. The toast's swipe rule (`src/ui/Toast/swipe.ts`) can serve the page swipe.

### 2026-12-10 — Part 13.2
- Built (D-196): `src/ui/Toast/swipe.ts` (`swipeDismisses`, `SWIPE_START`) and pointer handling in `Toast.tsx` (`data-swipe` on the toast). `e2e/toastSwipe.spec.ts` swipes with CDP touch events on the phone project and the mouse on desktop.
- Budget: Framer Motion's `drag`, `animate` and motion values cost ~7 KB of first load; prefer plain styles for small gestures.
- CI artifacts: the environment now allows `productionresultssa5` and `productionresultssa6.blob.core.windows.net`; another artifact host number may need adding.

### 2026-12-10 — Part 13.1
- Built (D-195): `.tools` row in `CardEditor.tsx` / `CardEditor.module.css` (container `tools`, label hidden under 21rem). `e2e/editorBar.spec.ts` checks one row at 390 px, on desktop and at 320 px (screenshots `editor-bar-new`, `editor-bar-edit`, `editor-bar-320`).
- The editor visual baselines were deleted and made again on CI.
- For 13.2: the toast is `src/ui/Toast/Toast.tsx` (Framer Motion `motion.div` in `ToastRegion`); `drag="x"` with `onDragEnd` (offset or velocity) can close it. Keep it from starting the Today table's dnd-kit drag.

### 2026-12-09 — Part 12.3
- Built (D-194): the "↳ from" line in `TodayCard`'s corner (`useFollowUpOf`), and `src/features/cardEditor/FollowUpChain.tsx` above Edit card and New card. Tests: `TodayFollowUpLine.test.tsx`, `FollowUpChain.test.tsx`, and the chain journey in `e2e/followUps.spec.ts` (screenshots `follow-up-on-today`, `follow-up-chain`).
- A notes-area line on a one-slot card disappears when the title takes two lines; put small always-on facts in the corner (`badge`).
- Phase 12 is complete; its PR is open.

### 2026-12-09 — Part 12.2
- Built (D-193): `Toast` `secondary` action; store `followUpDraft`, `startFollowUp`, `clearFollowUpDraft`; Today's `complete` offers Follow up for one-time cards; `CardEditorPage` opens on `followUpDraft` first. E2E `e2e/followUps.spec.ts` (screenshots `follow-up-toast`, `follow-up-editor`).
- For 12.3: the card face is `src/features/today/TodayCard.tsx` (and the card box / folder faces may share a component); the editor for a saved card is `EditCardPage.tsx`. Use `followUpOrigin` and `followUpChain` from `@domain/advance`. The visual baselines (D-190) will change where a follow-up is drawn; the household fixture has none yet.

### 2026-12-09 — Part 12.1
- Built (D-192): `Card.followUpOf`, schema v13 (`SCHEMA_VERSION = 13`), and `src/domain/advance/followUps.ts` (`followUpTitle`, `makeFollowUp`, `followUpOrigin`, `followUpsOf`, `followUpChain`). Backups carry the link; a v12 backup imports with no links.
- For 12.2: the Today toast is built in `TodayPage.tsx` (`showToast` with Undo, around the one-action-per-card handler). `makeFollowUp(original, today, ctx)` gives a draft; open the editor on it the way a new card is opened, and drop it if the editor closes untouched. Only one-time cards offer Follow up.
- For 12.3: `followUpOrigin` returns `'missing'` for a deleted original; `followUpChain(id, cards)` gives the editor's list.

### 2026-12-09 — Part 11.6b
- Built (D-190): `e2e/visual.spec.ts`, 14 full-page baselines per project in `e2e/__screenshots__/<project>/`, made on CI (the `screenshots` artifact) and committed. Compared on CI only; `VISUAL=1` compares locally.
- To accept a deliberate UI change: delete the screen's baseline, push, and commit the new one from the CI artifact.

### 2026-12-09 — Part 11.6a
- Built (D-189): `e2e/journeys.spec.ts` with three journeys: a new household's first week (head start → Today → catch-up → weekly review → backup restored in a fresh browser), a lived-in household's Monday to Wednesday (overdue card, routine, weekly card, skip to a date, zone cards, Leave blank), and a layout switch there and back. Screenshots `journey-first-day`, `journey-household`, `journey-household-weekly`.
- `e2e/household.ts`: `openHousehold(page, testInfo)` restores a fixed household on Monday 7 December 2026. The cards need `filedOn` (catch-up offers a daily card's days from it) and a recurring card needs its next date in `dueDate`.
- `e2e/files.ts` `plainPath`: write files for upload there, not under `testInfo.outputPath`. A file in a folder whose name has a curly apostrophe or an emoji reaches the file input empty-handed.
- `docs/TESTS.md` maps the wish list to the tests.
- For 11.6b: a `visual.spec.ts` on the household with `toHaveScreenshot`; generate on CI with `--update-snapshots=missing`, download the artifact with `gh api`, commit, and skip the comparison off CI.

### 2026-12-09 — Part 11.5b
- Built (D-188): `src/features/firstRun/HeadStartPage.tsx`, shown by `App` once after the layout is chosen (not after a restore). Skip, or Go to Today after adding a pack.
- E2E: `finishFirstRun` skips the step; `skipHeadStart` in `e2e/firstRun.ts` for journeys that click Start themselves. New E2E: add a pack on the first run; screenshot `first-run-head-start`.

### 2026-12-09 — Part 11.5a
- The user chose (D-187): packs in Settings and on the first run; a preview with tick boxes, then Add with Undo; all four packs (morning routine, evening routine, room lists, week plan); the week plan picks each job's day and a meal plan, with an easy way to skip it.
- Built: `src/domain/packs/` (`content.ts`, `build.ts`), repository `packs`, store `addStarterPack`/`undoStarterPack`, `src/features/packs/` (`PackList`, `PackSheet`), Settings → Starter packs.
- For 11.5b: put `<PackList onAdded={…} />` in a last first-run step with a Skip button; the sheets work there as they are.
- Tests: `build.test.ts`, `state/packs.test.ts`, `PackSheet.test.tsx`, Settings section order; E2E `e2e/packs.spec.ts`, screenshots `pack-morning` and `pack-week`.

### 2026-12-08 — Part 11.4c, and the weekly review quick fix
- Weekly review (D-185): the user wants a missed review offered every day until it's done or the next review day comes, which is what D-167 already did. The bug was that an import forgot `reviewDoneOn`. Backups now keep it, and an import keeps the later of the backup's and the device's.
- 11.4c (D-186): the user made the time-of-day rows optional, off by default, behind one switch (Settings → Today → "Time of day in the menu and editor"), so making and filing cards stays fast. With it on: a compact row in the tapped folder menu, a "Time of day" row in the card editor (daily and recurring cards keep it; a one-time card, idea or project on today's table moves for today only) and on the routine screen. The area names are renamed in Settings → Today.
- Built: `@ui/AreaChoice`, `CardAreaChoice.tsx` (editor), `todayAreaOf` selector, `settings.dayPartChoices` (schema v12), the Settings switch and name fields, `FolderMenu area`, the routine screen row.
- Tests: `AreaChoice.test.tsx`, Settings (switch, names, empty name), TodayPage (menu row off/on, move), EditCardPage (daily saved, one-time moved today, no row), RoutinePage, backup tests for `reviewDoneOn`; E2E in `e2e/areas.spec.ts` (Settings, keyboard move from the menu, editor), screenshots `areas-menu-row` and `card-editor-time-of-day`.

### 2026-12-08 — Part 11.4b
- The user chose (D-184): area bars down the left edge while a card is carried; area names in the gap above each area's first card. Mid-part they also asked for a narrower folder menu while carrying (it forced drops of cards that started on the right): now `min(8.5rem, 36vw)` while carrying; a tapped-open menu keeps its width.
- Built: area tones in `@ui/tokens/neutrals.ts`; `CardSlotGrid areas` and `CardSlot area / areaLabel / drop`; `src/features/today/areas.ts` (`entryAreas`, `dropOnTable`, droppable ids); `AreaBars.tsx`; `TodayPage` drop targets (`AreaSlot`), `tableOrFolder` collision, before/after by half; `FolderMenu` `data-mode`.
- On a phone the narrow menu still covers part of the right column; a card can still go there by dropping before the next card, or at the end of an area with a bar.
- Tests: `areas.test.ts`, `contrast.test.ts` (tones), a `TodayPage` test for areas and custom names; E2E `e2e/areas.spec.ts` (bars, before/after, folders still file), screenshots `areas-carry` and `areas-table`.
- For 11.4c: `arrangeOnTable(id, part)` with no index puts a card at the end of its area, which is what the menu buttons need.

### 2026-12-08 — Part 11.4a
- The user moved morning, afternoon and evening on Today up from Phase 12+ and designed it (D-182). 11.4a is the data and ordering only; nothing on screen changes yet (everything starts in Afternoon, in the old order).
- Built (D-183): `dayPart`/`dayPlace` on cards and routines, `TodayTable.placed` for day-only moves, `settings.dayPartNames`, schema v12; `@domain/advance/dayParts.ts`, `@domain/advance/arrangeTable.ts`; `tableSlots`/`tableEntries` take today's moves; store `arrangeOnTable(id, part, index?)`; repository `meta.arrangeToday`.
- For 11.4b: drop targets give `arrangeOnTable` the area and the index among that area's entries (gaps and routines count, as they take a slot). `tableItems(entries, categories, table.placed)` gives each entry's area, for the tones and labels.
- Tests: `dayPart.test.ts`, `dayParts.test.ts`, `arrangeTable.test.ts`, `today.test.ts` and `routineTable.test.ts` (order by area), `state/dayParts.test.ts` (store, next day, routines, gaps and condense), schema v12, backups (v11 import, export keeps the spot), `repositories.test.ts` (`arrangeToday`).

### 2026-12-08 — Part 11.3
- The user chose (D-181): the card halves' ✓/⏩ hints stay faint; after completing or skipping by keyboard, focus goes to the next card.
- Built: `@ui/focus/useDialogFocus.ts` (focus into dialogs, Tab kept inside, focus given back), `@ui/focus/useFocusNextItem.ts` (in `CardSlotGrid`), `src/app/useScreenFocus.ts` (heading focus on a new screen), `@ui/dnd/announcements.ts` (drag messages with names; every `Draggable` now needs a `label`). Swatches gained `label` and `soft` text colors (`fadedInk`); `inkMuted` is darker. The toast area is the live region. The card box dialog no longer uses `display: contents` (it couldn't take focus).
- Tests: `contrast.test.ts`, `useDialogFocus.test.tsx`, `useFocusNextItem.test.tsx`, `useScreenFocus.test.tsx`, `announcements.test.ts`, `Toast.test.tsx`; E2E `e2e/a11y.spec.ts` (axe on every screen and dialog; a keyboard-only journey, screenshot `a11y-folder-menu-keyboard`).
- New dev dependency: `@axe-core/playwright`.
- Cards due the same day are not in a fixed order on Today, so E2E tests that need "the next card" should read the order first.
- Held back until PR #14 (11.1, 11.2) was merged, so it didn't mix into that PR.

### 2026-12-07 — Part 11.2
- Measured first (D-180): the app was already within the Lighthouse budget (98–99 on mobile); with 1,000 cards every screen opened within about 0.5 s on a desktop CPU, except a folder full of cards on a slow phone.
- Changed: inline service-worker registration (`vite.config.ts`); `CardSlotGrid skipOffscreen` for folders; `layoutDependency` on project lines. Tried and dropped: splitting libraries into their own files, and skipping off-screen rows in the Cards list (both slower).
- Budgets: `npm run budget` (in `npm run check` and CI), `npm run lighthouse` (new CI job, reports uploaded), `e2e/performance.spec.ts` with a 1,000-card box (`e2e/bigBox.ts`).
- Tests: `CardSlotGrid.test.tsx` (skip off-screen only when asked); the performance E2E test.
- Note for later parts: Playwright's fixed clock slows the page's animations, so don't use it for timing tests.

### 2026-12-07 — Part 11.1
- The user chose (D-179): no flip; quick and light (about 0.2 s, no bounce); a card dropped on a folder shrinks and slips behind its tab.
- Built: `@ui/motion/CarriedCard.tsx` (the lift), `@ui/motion/fileDrop.ts` (the drop animation, Web Animations API), `@ui/motion/useFileDrop.ts` (keeps the menu open while the card goes in). Used on Today, Catch-up, the weekly review and the card editor. `settle()` replaces `dropSpring`.
- Tests: `fileDrop.test.ts`, `CarriedCard.test.tsx` (also `useFileDrop`), `motion.test.tsx`; E2E `e2e/motion.spec.ts` (screenshots `motion-carry`, `motion-file-into-folder`; reduced motion; a frame-time check at 4× CPU).
- Not done: the weekly review quick fix (logged above, not part of 11.1).

### 2026-12-07 — Part 10.3 (Phase 10 done)
- The user chose (D-176): a Card box layout section at the top of Settings; undated cards keep their timing; Weekly/Monthly cards with no set day repeat on the last day of the week or month; the preview lists the moves grouped by where they go; Undo afterwards.
- Built: `@domain/advance/modeSwitch.ts` (`modeSwitchTarget`, `modeSwitch`); store `planModeSwitch`, `switchMode`, `undoModeSwitch`; `features/settings/LayoutSettingsSection.tsx` (the radio list and the preview sheet).
- Tests: domain (`modeSwitch.test.ts`, 12), store (`src/state/modeSwitch.test.ts`), RTL (`SettingsPage.layout.test.tsx`), E2E `e2e/modeSwitch.spec.ts` (screenshots `settings-layout`, `settings-layout-preview`, `settings-layout-preview-classic`); `settings.spec.ts` lists the new section. 1803 unit tests; all E2E pass.
- Not done: the Card types list in Settings still shows "Recurring" in Daily / Weekly / Monthly (types are shared across layouts).

### 2026-12-07 — Part 10.2c
- Built (D-175): theme `doneSwatch`; `IndexCard.done`, `TodayCard.done` (tag "✓ Done this week / month"); the folder screen shades done cards (cards and list), and for Weekly/Monthly cards offers Daily and the other frequency tab plus `FolderMenu.doToday` ("Do it today"); toasts "Doing “X” today" / "Moved “X” → Monthly". Metrics: `cardMetrics` takes `weekStartsOn` and gives a card with no set day one square per week or month (`periodGrid`); `autoResetInterval`/`resolveResetInterval` take the card's home tab (yearly); `metricsWindow` follows; `useCardMetrics` passes the week start.
- Tests: domain (`cardMetrics.test.ts` weeks/months, week start, new year, paused week, a set day; `window.test.ts`), RTL (`FolderPage.test.tsx`: shade and tag, last week's reset, list view, Do it today with Undo, Daily and Monthly in the menu), E2E `broad.spec.ts` second test (tap Do it today, drag onto Daily, complete on Today, done at the bottom; screenshots `folder-broad-do-it-today`, `folder-broad-done-this-week`). 1785 unit tests; all 223 E2E pass.
- For 10.3: the mode lives in `settings.mode`; Weekly/Monthly cards are `recurring` with `tabId` `weekly`/`monthly` and maybe `recurrence: null`, which other modes can't show, so switching away needs a mapping (e.g. give them a schedule, or ask). Theme colors depend on mode via `themeSettings`.

### 2026-12-07 — Part 10.2b (split: 10.2c is the folders)
- The user chose (D-174): Daily yellow, Weekly blue, Monthly white, ideas lavender, in this mode only, with matching tabs; the type row Daily · Weekly · Monthly · One-time, then the rest; an optional day for Weekly/Monthly cards; no Repeats button (quick fix ticked). They also settled 10.2c: a medium shade plus "✓ done this week / month", no skip when a pulled card is dragged back, metrics by weeks or months, and "Do it today".
- Built: `@domain/cards/typeOptions.ts` (`typeOptions`, `typeKeyOf`, `frequencyChange`, `typeName`); `weeklySchedule` / `monthlySchedule`; `FrequencySchedule`; the editor's type row, chips (with `kind`) and `onFileIn(tabId, changes?)`; `QuickDates` without the calendar for undated cards; theme `typeSwatch`, tab colors `daily`/`weekly`/`monthly`; the corner label uses `typeName` on every screen; first run offers the mode.
- Tests: domain (`typeOptions.test.ts`, `editing.test.ts`, theme), RTL (the editor in this mode: type row, chips, Monthly chip, weekly and monthly days, switching Monthly → Weekly; first run), E2E `e2e/broad.spec.ts` (screenshots `first-run-broad`, `editor-broad-monthly`, `card-box-broad`, `folder-broad-weekly`); `quickDates.spec.ts` now checks there's no Repeats button. 1774+ unit tests and all E2E pass.
- For 10.2c: `doneThisPeriod` with `[...periodRecords, ...todayRecords]` gives the shade; `bucketOrder` already sorts done cards to the bottom. The folder menu needs a "Do it today" choice that calls `moveInBox` with `{ tabId: 'daily' }` (it already pulls in this mode). Metrics: the grid for a card with no schedule should count weeks or months.

### 2026-12-07 — Part 10.2a (split from 10.2)
- The user reshaped the mode (D-173): it sorts by how often, not by date. Nothing comes to Today on its own except daily cards and cards with an optional schedule on their day; pulled cards go back behind their tab when done or when the day ends (no skip); done cards show darker and sit at the bottom of their tab until the week or month ends; chips Today · Daily · Weekly · Monthly; the review shows Weekly, and Monthly at month's end, with no skips.
- Built (D-173): `@domain/tabs/broad.ts`; tab color `weekly`; `@domain/advance/frequency.ts` (`homeTab`, `isUnscheduled`, `pullToToday`, `backHome`, `moveRepeatingInBox`, `doneThisPeriod`, `periodStart`, `periodRecordsFrom`, `bucketOrder`); changes in `finishProblems`, `fileNewCard`, `fileCard`, `actOnRecurring`, `placeCard`, `advanceBucket`, `rollover`, `moveFromToday`, `menuTabs`, `quickFileChips` (chips can carry a `kind`), `reviewSections`, `nextWeekTarget`, `folderCards`; `TabLayout.mode`; store `periodRecords` and `moveInBox` for this mode; the folder screen passes the records; Settings shows the Weekly tab color in this mode only.
- Tests: domain (`broad.test.ts`, `frequency.test.ts`, the engine property check now covering all three modes, `card.test.ts`, `tab.test.ts`), store (`src/state/frequency.test.ts`), RTL (the Weekly color row).
- For 10.2b: the mode is still "Coming soon" on first run. The editor doesn't yet know about Weekly/Monthly with no schedule: it will need a frequency choice, and `forKind`/`fileNewCard` already keep a frequency tab. `QuickFileChip.kind` is set for this mode's chips, and the editor must switch the card's type before filing. The darker shade can use `doneThisPeriod` with `[...periodRecords, ...todayRecords]`.

### 2026-12-06 — Part 10.1
- The user chose (D-172): tabs 1–31, Jan–Dec, Someday and Archive; day tabs roll over a month like a paper tickler; with no Next week tab, the review, the Next week chip and "break into steps" use the dates 7–13 days out.
- Built (D-172): `@domain/tabs/classic.ts` (`classicMode`, `dayOfMonthOf`, `nextDateWithDay`, `dayTabsEnd`); `fileCard` dates Classic day tabs; `advanceBucket(card, today, mode)` and `RolloverInput.mode`; `nextWeekTarget`; Classic sections in `reviewSections`; Classic chips in `quickFileChips`; `menuTabs` leaves out empty day tabs; first run offers Classic; Settings hides the month switch in Classic; the steps page wording.
- Tests: domain (`classic.test.ts`, the engine property check, actions, placement, rollover, review, quickFile, hardToStart, today), RTL (first run, Settings, Steps page), E2E `e2e/classic.spec.ts`. Screenshots `first-run-classic`, `card-box-classic`, `folder-classic-month`, `today-classic`.
- For 10.2: modes are added in `engine.ts` `MODES`. Places that name Days + Seasons tabs check `settings.mode === 'classic'` (review, chips, `nextWeekTarget`, `advanceBucket`, `menuTabs`, Steps page, Calendar settings), so a third mode needs a branch in each. Also: the Calendar hint "The weekly review itself comes in a later update." is out of date since Phase 9. I left it alone for now.
- Worth knowing: the Steps page toast tests now wait for the toast's fade-in, since a plain `findByText` and then `toBeVisible` could catch it at opacity 0.

### 2026-12-06 — Part 9.4 (added to the open Phase 9 PR #11)
- The user asked, after 9.3, for the number of skips to be a setting, reachable from the question itself (WISHLIST "Added later" 4). They chose (D-171): a new **Nudges** section with an on/off switch and "Ask after N skips"; and a "Asked after N skips · Change" line under the question's buttons.
- Built (D-171): `Settings.hardToStart` (`{ ask, afterSkips }`, added to the unreleased v11 migration); `looksHardToStart` takes the count; `NudgesSettingsSection`; route `#/settings/<section>` (`settingsSectionFromHash`, `hrefForSettingsSection`), which scrolls to the section and focuses its heading; `HardToStartDialog` gains `afterSkips`.
- Tests: domain, schema, settings model, store, router, RTL (Settings, dialog), E2E (a third `hardToStart` journey; the settings section list). Screenshot `settings-nudges`; `hard-to-start` and `settings` changed.

### 2026-12-06 — Part 9.3 (last part of Phase 9)
- The user chose (D-170): skips count the same from a tap or a review; ask at the third skip since the card was last done or last asked about; for review skips the question is on the summary; "series of tasks" means typing steps that each become a one-time card behind Next week (none in Tomorrow), and the original one-time card is marked done; "project" opens the card's editor as a project, changed only on Save.
- Built (D-170): domain `@domain/advance/hardToStart.ts` (`looksHardToStart`, `askedHardToStart`, `breakIntoSteps`, `projectDraft`); card field `nudgedAt` (schema v11); store `askIfHardToStart`, `breakIntoSteps`, `undoBreakIntoSteps`, `ReviewSummary.hardToStart`; routes `#/card/<id>/steps` and `#/card/<id>/project`; `HardToStartDialog` on Today, Catch-up and the review summary; `StepsPage`.
- Tests: domain, schema, store (`src/state/hardToStart.test.ts`), router, RTL (dialog, steps page, Today, review summary, editor `/project`), E2E `e2e/hardToStart.spec.ts`. Screenshots `hard-to-start`, `hard-to-start-steps`.
- Worth knowing: under Playwright's fake clock, Framer's WAAPI animations can start seconds late (`performance.now()` runs ahead of `document.timeline`), so a screenshot of a freshly opened dialog must wait for its opacity to reach 1. A real browser isn't affected.

### 2026-12-06 — Part 9.2
- The user chose (D-169): drag to slide-out folders or tap to choose, as on the zone review; moves happen right away, with Undo; a summary after Finish; mini cards, with Edit card in the tap menu.
- Built (D-169): `ReviewPage` with a foldable mini tab per section, a "Moved this review" section, a Finish bar, and the summary. `FolderMenu` gains `onEdit`. Domain `skipsIfKept`. Meta `reviewMoves`; store `moveInReview`, `undoMoveInReview`, `completeReview` (returns a `ReviewSummary`).
- Tests: domain (`review.test.ts`), data (`repositories.test.ts`), store (`src/state/review.test.ts`), RTL (`ReviewPage.test.tsx`), E2E `e2e/review.spec.ts` (fold, tap menu, drag, Finish, summary). Screenshots `weekly-review`, `weekly-review-moved`, `weekly-review-done`.
- `main` (with the hotfix, PR #10) is merged into this branch.
- Worth knowing: a tap within 400 ms of a drag is ignored (the drag-click guard, D-083); the E2E taps before dragging. A Move toast covers the Finish bar on phones until it's dismissed or times out, as on the zone review.

### 2026-12-06 — Hotfix: Finished today sheet crash
- Reported by the user: opening either pile crashed the app on the day Phase 7 was deployed. The cause was old Put back copies in the saved Today table, which had no `pauses` (D-168, WISHLIST "Added later" 3).
- Fixed on `hotfix-finished-sheet-crash` (from `main`, PR to `main`): `upgradeCard`, and `tableFor` upgrading or dropping the copies; a new `ErrorBoundary` screen. Tests: `card.test.ts`, `today.test.ts`, `FinishedSheetUpgrade.test.tsx` (fails without the fix), `ErrorBoundary.test.tsx`.
- Phase 9 is unchanged: 9.1 is on `phase-09-weekly-review`; next up is 9.2.

### 2026-12-06 — Part 9.1
- The user chose (D-167): a banner on Today ("Weekly review: N cards to look over." with Not now / Review); the review stays on offer until the next review day; Not now hides the banner until tomorrow, with Undo; no on-demand review.
- Built (D-167): domain `currentReviewDate` and `pendingReview`; `reviewSections` gains `placedOn` (a late review places cards as they are now); `finishReview` gives no skip to cards filed after the review day. Meta `reviewDoneOn` and `reviewSnoozedOn`; the first open marks the current review done. Store `snoozeReview` / `undoSnoozeReview`; selectors `currentReview` and `showsReviewBanner`. `ReviewBanner` on Today under the catch-up banner. Route `#/review` (`features/review/ReviewPage`), a read-only first version of the review screen.
- Tests: domain (`review.test.ts`), data (`repositories.test.ts`), store (`src/state/review.test.ts`), RTL (`ReviewBanner.test.tsx`, `ReviewPage.test.tsx`), E2E `e2e/review.spec.ts`. All 209 E2E pass. Screenshots `today-review-banner`, `weekly-review`.
- For 9.2: Finish must call `meta.setReviewDoneOn(review.reviewDate)` and apply `finishReview` with the moved card ids. The "Cards left here get a skip." hint is per section; dated cards and cards filed after the review day don't actually get one, so 9.2 may want per-card wording.

### 2026-12-06 — Part 8.3
- The user chose (D-164): Daily tasks → Daily cards, Weekly/Monthly → Recurring every week / month; until moved, weekly cards repeat on the last day of the week and monthly cards on the last day of the month; the slide-out folders (drag) plus tap to choose; no cards exist until File.
- Built (D-165): domain `src/domain/zones/generate.ts` (`draftZoneCards`, `sectionStart`, `targetStart`, `zoneRule`, `fileZoneCards`, `linkZoneCards`); store `draftZoneCards`, `fileZoneCards` (one transaction, `zones.saveWithCards`), `undoFileZoneCards`; route `#/zone/<id>/review` (`ZoneReviewPage`); "Create N cards" on the zone page; `FolderMenu` gains an optional `back` button ("Back to This week").
- Also: a card's zone now shows under its type on card faces (Today, card box, card list, editor; WL 7.4.2), and the card list has a Zone filter (deferred from 7.2a).
- Tests: domain (`generate.test.ts`), store (`zones.test.ts`), RTL (`ZoneReviewPage.test.tsx`, `ZonePage.test.tsx`, `reviewWording.test.ts`, `CardsPage.test.tsx`), E2E `e2e/zoneReview.spec.ts`. 1568 unit/component tests, line coverage 96%; all 207 E2E pass. Screenshots `zone-review`, `zone-review-chosen`.
- Worth raising later: the slide-out folders show only as many folders as fit, so on a short screen Next month is reached through Pick a date… (as on Today).
- CI fix (D-166): the phone top bar wrapped in CI (a wider fallback font, about 2 px to spare); it now has about 26 px to spare. A toast race in `e2e/routines.spec.ts` fixed.
- Phase 8 is complete: PR opened to `main`.

### 2026-12-06 — Part 8.2
- The zone page (D-163): "+ New zone", name, a folded color picker, one line per task (text, D / W / M, card mark ✓ / –, ×), an empty line to type into, Delete zone with Undo. Everything saves as you go; renaming a task renames its card.
- Domain `src/domain/zones/editing.ts`; store actions `createZone`, `updateZone` (writes queued in order), `addTaskToZone`, `followZoneTask`, `removeTaskFromZone` / `undoRemoveZoneTask`, `deleteZone` / `undoDeleteZone`; repositories `zones.saveWithCards` and `zones.deleteWithCards`. Routes `#/zone/<id>`, `#/zone/new`.
- Tests: domain, store (`src/state/zones.test.ts`), RTL (`ZonePage.test.tsx`), E2E `e2e/zones.spec.ts`. Screenshots `zone-page`, `zones-list`.
- Next: 8.3, then the Phase 8 PR.

### 2026-12-06 — Part 8.1
- "Cards" in the top bar is now "Cards/Zones" (D-162): a landing page with the Cards and Zones halves side by side on every screen size. The card list moved to `#/cards/all` (unchanged, plus a "‹ Cards/Zones" back link); `#/zones` lists zones with "N tasks, M with cards", or explains zones when there are none.
- The store now loads `zones`. New `src/domain/zones/` (summary, sort). `Page` has an optional `back` link. The top bar's spacing tightens on narrow phones so it stays on one line.
- E2E: new `e2e/cardsZones.spec.ts`; `e2e/nav.ts` has `openCards` for specs that open the card list. Screenshots `cards-zones`, `zones-empty`.
- Next: 8.2.

### 2026-12-05 — Part 7.5
- Card type buttons on a phone: rows of five, built-in types first, the Color swatch at the end of the first row; custom types start a second row. Full names when they fit, otherwise short labels (D R O I P; Pr and Pe when types share a letter). Wide screens unchanged (D-161).
- New pure function `typeAbbreviations` (`src/domain/cards/typeLabels.ts`) with tests. RTL tests for names and order; new E2E `e2e/typeRow.spec.ts` (phone: one row, second row for a custom type, no sideways scroll; desktop: full names). Screenshots `card-editor-type-row`, `card-editor-type-rows` (scrolled so the types show above the floating File bar).
- Phase 7 is complete: PR opened to `main`.

### 2026-12-05 — Part 7.4
- In the card editor, carrying the card or a project's subtask line slides the folders out from the right (`FolderMenu`, drag mode). The bottom tab rail is gone (D-158). Tapping to file uses the quick dates and the Date field.
- Daily cards still drag onto the routines rail. The wide layout keeps the rail column only for them.
- New shared RTL helper `src/test/carry.ts` for real dnd-kit drags in jsdom (D-159). E2E: `filing.spec.ts` and `projects.spec.ts` drag onto the slide-out folders. Screenshots updated (`card-editor-dragging`, `editor-subtask-drag`, `card-edit`).
- Someday is now pinned below the slide-out folders for every card, everywhere (D-160, extends D-115), at the user's request.
- Worth raising later: with no rail, Someday is reached by tap only through a far date (or File for ideas and projects).
- Next: 7.5, then the Phase 7 PR.

### 2026-12-05 — Part 7.3c
- The user chose (D-156), the recommended option each time: a **Backup** section last on the page; one summary sheet before an import ("Backup from Dec 1, 2026: 42 cards, 3 routines… Importing replaces everything you have now: …") with **Export my data first**, **Replace my data** and Cancel; **Undo** in the toast after an import; **Last exported …** under the buttons.
- Built (D-157): `parseBackup` also returns `exportedAt`; repositories gain `backup` (`export`, `replace` (keeps when the data was last exported), `snapshot`, `restore`) and `meta.lastExported`; store `lastExported`, `exportData`, `readBackup`, `importData` (snapshot, replace, reload everything), `undoImport`; `features/settings/` `BackupSection`, `backupWording.ts`, `downloadFile.ts`.
- Tests: data (`backup.test.ts`: export date, last exported, replace, refused import changes nothing, snapshot round trip), store (`state/backup.test.ts`), RTL (`SettingsPage.backup.test.tsx`, `backupWording.test.ts`), E2E (`e2e/backup.spec.ts`: a real download and upload, Undo, a refused file; screenshots `settings-backup`, `settings-import`). 1469 unit/component tests, line coverage 95.9%.
- Note: E2E tests freeze the clock, so cards made in one test have the same time and Today orders them by id; the backup test checks the cards in any order.
- Next: 7.4.

### 2026-12-05 — Part 7.3b
- The user chose (D-152–D-154), the recommended option each time: cards with their own color keep it when their type's color changes, with no clear-all (the Cards page already resets them); a **Card types** section (a row per type, tap to edit in a sheet, **+ Add a card type**) and a **Tab colors** section (Days of the week, Future dates, Archive); colors from the 36 card chips plus **Default**; built-in types keep their names; a default frequency is a simple rule from today (None, Every day/week/month/year); deleting a type of the user's own moves its cards to a type that works the same way, with Undo.
- Built (D-155): domain `cards/categories.ts` (`categoryNameProblem`, `newCategory`, `editCategory`, `moveTargets`, `defaultRuleFor`, `typeChange`); repository `categories.deleteMovingCards` and `restore` (one transaction each); store `addCategory`, `editCategory`, `deleteCategory`, `undoDeleteCategory`; `CardColorPicker` gets `defaultLabel` and `noDefault`; `features/settings/` `CardTypesSection`, `CardTypeSheet`, `TabColorsSection`, more `wording.ts`; the editor fills in a type's default repeat when the card has none.
- Tests: domain (`cards/categories.test.ts`), repositories, store (`state/categories.test.ts`), RTL (`SettingsPage.types.test.tsx`, `CardColorPicker.test.tsx`, `CardEditor.test.tsx`), E2E (`e2e/cardTypes.spec.ts`; screenshots `settings-card-types`, `settings-new-type`, `settings-delete-type`). 1453 unit/component tests, line coverage 95.9%.
- More types means more type buttons in the editor; they wrap until 7.5 puts them on one row.
- Next: 7.3c.

### 2026-12-05 — Part 7.3a
- 7.3 split into 7.3a (layout and preferences), 7.3b (colors and categories) and 7.3c (backup), as agreed with the user.
- The user chose (D-146): one scrolling page with headings (Today, Cards, Calendar, Metrics); card text size as a slider (75–200%, 5% steps) with a sample card; cards on one screen as a − / + stepper from 4 to 16.
- Built (D-147): `ui/Stepper`; `features/settings/` `TodaySettingsSection` (stepper, gaps, routine text size), `CardsSettingsSection` (slider, sample `IndexCard`, handwriting), `CalendarSettingsSection` (week start, review day, Jan–Dec tabs); theme `fontScale` → `--card-text-scale`, multiplying the title and details sizes in `IndexCard.module.css`; `CARDS_PER_VIEW_MIN/MAX` in the domain.
- D-145 (Claude): with the Jan–Dec tabs off, a card filed behind a month tab shows behind that month's season (`placeCard` → `shownTab`). The card keeps its month, so it goes back when the tabs are on again.
- The review day is saved, but nothing uses it until the weekly review (Phase 9). Its hint says so.
- Tests: domain (`placement.test.ts`), theme, selectors, RTL (`Stepper.test.tsx`, `SettingsPage.test.tsx`), E2E (`e2e/settings.spec.ts`; screenshots `settings`, `settings-text-size`).
- Follow-up (D-148): routine text size gets **Same as card text** (the new default; schema v10 turns the old default medium into it), which follows the card text slider. When routines keep their own size, moving the slider shows a note with **Use card text size for routines too**. Tests: schema v10, `routineCardSize.test.ts`, RTL (Settings note, routine card), E2E (`settings-routine-note` screenshot).
- Logged for later (D-149–D-151): top, middle and bottom areas on Today; one-time, idea, project and routine cards start in the middle; a dragged one-time card stays put for the day (WISHLIST "Added later" 2, PLAN Phase 12+).
- Next: 7.3b.

### 2026-12-05 — Part 7.2d
- The user chose (D-141): 36 color chips (first 24 soft and 12 bolder; changed to 12 pastels and 24 bolder with neons, D-143) plus Type's color, no free picker; set from the Cards page (More → Color) and in the editor (a Color button by the type buttons, folded away); shown everywhere the card is drawn; bulk metrics On / Off / As in Settings.
- Built (D-142): `Card.color` (schema v9); domain `colorForBulk`, `metricsForBulk`; store `bulkColor`, `bulkMetrics`; theme `cardSwatch`, `inkFor` (white text on dark chips, lighter squares there), `cardColorPresets`; `IndexCard`/`MiniCard` `color` prop and the card box; `ui/CardColorPicker`; `features/cards/` `ColorSheet`, `MetricsSheet`, `ChoiceButton` (moved out of the schedule pop-up), More in `BulkBar`; editor `ColorRow`.
- Tests: domain (bulk, card model, schema v9), theme (every chip readable), store (`state/bulk.test.ts`), RTL (`CardColorPicker.test.tsx`, `CardsPage.bulk.test.tsx`, `EditCardPage.color.test.tsx`, messages), E2E (`e2e/bulk.spec.ts`; screenshots `cards-bulk-color`, `cards-colored-grid`, `cards-bulk-metrics`, `editor-color`, `today-colored`). 1391 unit/component tests, line coverage 95.8%; all 164 E2E pass.
- Note: on a phone the Color button shares the last row of type buttons, because an extra row put the editor's drag handle and the tab rail too far apart and two drag E2E tests failed (D-142). 7.5 will rework that row.
- Follow-up (D-144): five borderline dark chips darkened so white text reads clearly; text is black or white, whichever reads better; every chip ≥ 5.3:1.
- Follow-up (D-143): the palette is now 12 pastels and 24 bolder colors with six neons; the skipped gray steps darker on a paper where it wouldn't show.
- Next: 7.3.

### 2026-12-05 — Part 7.2c
- The user chose (D-139): a dashed tag with a pause icon ("⏸ till Dec 19", the icon alone in Someday) instead of the word; Resume now in the editor, and moving to Today resumes; paused cards move from their folder too.
- Built (D-140): `Card.pauses` (schema v8); domain `advance/pause.ts` (`activePause`, `isPausedOn`, `pauseDate`, `pauseCard`, `resumeCard`, `endPause`) wired into placement, metrics, catch-up, rollover and editing; `wouldPause` and `moveForBulk(…, pause)`; `CardRow.paused`. Store `bulkMove(ids, target, pause)`, `resumeCard`; `moveInBox` pauses a paused card again. UI: `PauseDialog` (Pause / Don't move, "Do this for the rest"), `PausedTag`, `pausedLabel`/`pausedMoveMessage`, `PauseIcon`, the icon on Cards rows, the tag on card faces (folders and the Cards grid), the editor's "Paused till … · Resume now".
- Tests: domain (`advance/pause.test.ts` 20, bulk, browse, card model, schema v8), store (`state/bulk.test.ts`), RTL (`CardsPage.bulk.test.tsx`, `FolderPage.test.tsx`, `EditCardPage.paused.test.tsx`, `pausedLabel.test.ts`), E2E (`e2e/bulk.spec.ts`; screenshots `cards-pause-ask`, `cards-paused`, `cards-paused-grid`, `editor-paused`). 1365 unit/component tests, line coverage 95.7%; all 162 E2E pass.
- Not done (by design): pausing from Today or by dragging (moving off Today is still a skip, D-083); pausing starts from the Cards page.
- Next: 7.2d.

### 2026-12-05 — Part 7.2b
- The user chose (D-135): a Select button; a bottom bar; Move, Change type, Archive / Restore, Delete; to a Recurring type, one frequency for all, with a Windows-style pop-up when some cards already have a schedule (Replace all, Keep theirs, Let me decide for each with "Do this for the rest"); moved done/archived cards go back in the box. The user also wants moving repeating cards to **pause** them (D-136) and **per-card colors from a large palette**, so 7.2 is re-cut: 7.2c pausing, 7.2d metrics on/off and colors.
- Built (D-137): domain `cards/bulk.ts`; store `bulkMove`, `bulkArchive`, `bulkRestore`, `bulkRetype`, `undoBulk`, `deleteAll`, `restoreAll` (`BulkChange`); `features/cards/` `BulkBar`, `ChangeTypeSheet`, `ScheduleConflictDialog`, `bulkMessages`; `ui/Sheet`. Until 7.2c, Move leaves daily and recurring cards where they are and says so in the toast.
- Tests: domain (`cards/bulk.test.ts`, 30), store (`state/bulk.test.ts`, 8), RTL (`CardsPage.bulk.test.tsx`, `ScheduleConflictDialog.test.tsx`, `Sheet.test.tsx`), messages, E2E `e2e/bulk.spec.ts` (phone and desktop; screenshots `cards-selecting`, `cards-bulk-move`, `cards-schedule-conflict`). 1324 unit/component tests, line coverage 95.6%.
- Note: the build's "chunk larger than 500 kB" warning was already there (main chunk 553 kB before, 557 kB now).
- Next: 7.2c.

### 2026-12-05 — Part 7.2a
- The user chose (D-133): split 7.2 (7.2a browse, 7.2b bulk actions); search + one scrolling row of filter chips; the cards in the box by default; rows show the folder or date.
- Built: domain `cards/browse.ts` (`browseCards`, `cardWhere`, `matchesSearch`, `DEFAULT_QUERY`); `features/cards/` `CardsPage` (list and grid), `FilterChip`, `whereLabel`, `Cards.module.css`; setting `cardsView` (schema v7). The list reuses the folder's compact-row styles.
- Tests: domain (`cards/browse.test.ts`), schema v7, RTL (`CardsPage.test.tsx`), E2E (`e2e/cards.spec.ts`; screenshots `cards-list`, `cards-filter-menu`, `cards-grid`).
- Not done (by design): selecting and bulk actions (7.2b); a Zone filter (Phase 8).
- Next: 7.2b.

### 2026-12-05 — Part 7.1
- Most of the box view already came with 6.4; card counts stay off (D-124), so that line was taken out of the plan.
- **Divider look (D-130):** from mockups, the user chose C3: drawn tabs about 28px tall, a full-width sliver of each divider below its tab (no light band), index-card edges peeking up between dividers, dividers a touch darker toward the back; the top-bar box too. Tap areas stay ≥44px (tab + sliver). Built in `ui/MiniCardBox/layout.ts` (`tallBox` `tabPx`, `tabTargets` down to the divider in front, `depthShade`, `BOX.tabHeight` 3.2, `cardUp` = `dividerUp`) and `MiniCardBox.tsx`. The style guide's large box uses `tallBox`.
- **Pulling a recurring card earlier (D-102, D-131):** domain `advance/pull.ts` (`pullTabs`, `pullCard`, `unpull`, `occurrenceOf`), `Card.pulledFrom` (schema v6), rules in `actOnRecurring`, `skipCard`, `rollover`, `moveFromToday`, `fileCard`, `saveCardEdits`, `putBackCard`. Store `moveInBox` pulls recurring cards. UI: the folder's right half and drag offer the earlier days (`FolderMenu.pull`); `TodayCard.pulled` shows "From Sat" (`features/today/pulledLabel.ts`); `TodayCard.noMove` replaces the old "recurring in the box" rule.
- Tests: domain (`advance/pull.test.ts`, 24), layout (`MiniCardBox/layout.test.ts`), `MiniCardBox.test.tsx`, schema v6, store (`state/box.test.ts`), RTL (`FolderPage.test.tsx`, `TodayPage.test.tsx`, `pulledLabel.test.ts`), E2E (`e2e/pull.spec.ts`; screenshots `pull-menu`, `pull-drag`, `today-pulled`, `folder-pulled`, and the updated `card-box-open`, `styleguide`).
- Follow-up at the user's request (D-132): D-091 stays and covers pulled cards moved later; a temporary skip's square has diagonal gray stripes (`skippedForNow` cell state in `cardMetrics`, CSS in `MetricsStrip.module.css`). Tests in `movedOccurrence.test.ts`, `MetricsStrip.test.tsx`, E2E `pulled to today, then moved past its usual day…` (screenshot `skipped-for-now`).
- Next: 7.2.

### 2026-12-05 — Part 6.5
- The user chose (D-128): confetti and "Congratulations!" for about 2s (tap to skip), then a question with only Archive and "Do it again…"; closing it archives. Do it again picks a folder or date, unticks every subtask and reopens the project there. Completing a project from its left half celebrates too.
- Built (D-129): domain `advance/projectDone.ts` (`isFinished`, `finishesProject`, `archiveProject`, `redoProject`); store `celebration`, `archiveFinished`, `redoFinished`, `undoProjectChange`; `ui/Confetti` (own canvas animation, no dependency); `features/projects/ProjectCelebration`; `FolderMenu.title`.
- Tests: domain (`projectDone.test.ts`), store (`state/projectDone.test.ts`), confetti pieces, RTL (`ProjectCelebration.test.tsx`), E2E (`e2e/projectDone.spec.ts`; screenshots `project-done-celebration`, `project-done-question`, `project-done-again-menu`).
- Next: Phase 6 PR review; then Phase 7 (branch `phase-07-card-management` from `main` after the merge).

### 2026-12-05 — Part 6.4
- The user chose (D-124): tapping the top-bar box blows the card box up front and center, drawn taller so every tab is at least 44px; three tab positions everywhere; no card counts; every folder opens (today's opens Today); card faces with a remembered Cards / List switch; the left half completes a card from any folder (to today's done pile; a repeating card counts as the occurrence it was filed for).
- Built (D-125): `BoxGeometry`, `tallBox`, `tabTargets`, `tabText` and divider-first squeezing in `ui/MiniCardBox/layout.ts`; `MiniCardBox` `geometry` and `onOpenTab`; `features/cardBox/` `CardBoxOverlay`, `CardBoxPicker`, `FolderPage`; route `#/box/<tab>`; domain `folderCards` and `isTodayFolder`; store `completeInBox`, `moveInBox`, `undoMoveInBox`; `TodayCard.inBox`; `FolderMenu.fromBox`; Finished today names the folder a card goes back to; setting `folderView` (schema v5).
- Tests: domain (`advance/folders.test.ts`), layout (`MiniCardBox/layout.test.ts`: every tab ≥44px and no overlaps at phone and desktop widths), store (`state/box.test.ts`), RTL (`FolderPage.test.tsx`, `MiniCardBox.test.tsx`, `App.test.tsx`, `TodayPage.test.tsx`), schema v5, E2E (`e2e/cardBox.spec.ts`; screenshots `card-box-open`, `folder-someday`, `folder-list`, and the updated `card-box`).
- Added at the user's request (D-126): hold a card (or a project's subtask line) in a folder to drag it onto the slide-out folder menu, as on Today; the open folder isn't offered. E2E `a card is dragged from a folder…`, screenshot `folder-drag`. Then (D-127): compact-list rows drag too (screenshot `folder-list-drag`), and the slide-out menu is narrower everywhere.
- Not done (by design): moving or dragging a repeating card from a folder (7.1 adds pulling to an earlier day, D-102).
- Next: 6.5, the phase's last part, then the Phase 6 PR.

### 2026-12-05 — Part 6.3b
- Answered the user's questions on projects in Someday: scheduling a subtask never moves its project. Once 6.4 opens folders, a project in Someday can be opened, fleshed out and its subtasks scheduled from the editor. Showing the green card face (lines, buttons, drag) inside a folder is the recommendation to ask about in 6.4.
- Built (D-123): `SubtaskLineEnd` (schedule button: calendar or abbreviation; tap opens the menu, hold to drag onto the tab rail; Open on filed projects), `SubtaskMenu`, `CardEditor.onDropLine` and the subtask's mini card while carried; `EditCardPage` saves the project then schedules; `CardEditorPage` uses the store's new `scheduleWhileWriting` (files the project in Someday behind the scenes the first time; File re-files it; Discard takes the subtasks, with Undo); `saveDraft` keeps such a project in Someday; `subtaskScheduledMessage` is shared with Today.
- Tests: store (`state/subtasks.test.ts`), RTL (`EditCardPage.subtasks.test.tsx`, `CardEditorPage.test.tsx`), E2E (`e2e/projects.spec.ts`: drag a line onto the rail while writing, tap for today, File; screenshots `editor-subtask-drag`, `editor-subtasks-scheduled`).
- Next: 6.4.

### 2026-12-05 — Part 6.3a
- The user chose (D-121): drag subtask lines onto folders from the card on Today and from the editor; a button at the end of each line as the tap alternative; "Back to the project" in the menu; subtasks can be scheduled while a new project is written (it counts as filed in Someday behind the scenes, and its metrics start at the final File); Discard takes the subtasks too, with one Undo. 6.3 is split: 6.3a (Today) is done, 6.3b (the editor and new projects) is next.
- Built (D-122): `scheduleSubtask` and `subtaskMenuTabs` in `@domain/advance/subtasks.ts`; `menuFolders` takes the number always shown; store `scheduleSubtask` / `undoScheduleSubtask`; `ProjectLines` lines are draggable (`SUBTASK_DRAG`), the text is a drag handle, and each open line ends with a schedule button; `FolderMenu` takes `schedule` (heading, today allowed, Back to the project, Cancel).
- Tests: domain (`subtasks.test.ts`, `today.test.ts`), store (`state/subtasks.test.ts`), RTL (`TodayPage.test.tsx`, `FolderMenu.test.tsx`), E2E (`e2e/projects.spec.ts`: drag and button; screenshots `today-subtask-drag`, `today-subtask-schedule-menu`, `today-subtask-scheduled`). `e2e/drag.ts` gained `carryFrom(page, handle, folder)`.
- For 6.3b: the editor's line ends (`SubtaskLineEnd`) show the abbreviation and an Open button. Make the abbreviation the same schedule button, and make lines draggable onto the editor's `TabRail`. New projects: drafts currently make *draft* subtask cards (`syncSubtasks`); the D-121 change is to save a new project as active in Someday from its first save, then re-file it on File.
- Next: 6.3b.

### 2026-12-04 — Part 6.2b
- The green project card on Today lists its subtasks (`ProjectLines`): the box ticks (store `tickSubtask`), the text opens the subtask's card, and the place abbreviation shows where it's filed. Ticked lines stay, struck through, and move below the open ones (D-120, the user's follow-up). The card grows to 1–3 slots like a routine (`useProjectCapacity`, `projectChrome`), then scrolls with a fade. The title's halves complete or move the project; their hint marks sit at the title row (D-119).
- `IndexCard` gained `noMetrics` (notes band to the bottom) and `TodayCard` gained `body` and `fill`.
- Tests: domain (`projectLines`), store (`tickSubtask`), RTL (`TodayPage.test.tsx`, "a project card lists its subtasks"), E2E (`e2e/projects.spec.ts`; screenshot `today-project-card`).
- Next: 6.3, scheduling a subtask by dragging its line onto a tab (with a tap alternative).

### 2026-12-04 — Part 6.2a
- The user reshaped projects (D-117): no mini cards; the green card's checklist is the subtask list; each line is backed by a one-time card that travels with the project until scheduled; ticks stay in step both ways; Phase 6 is re-cut (6.2a, 6.2b, 6.3, 6.4 opening folders, moved from 7.1, 6.5 completion). Follow-up tasks logged as a future wish (D-116).
- Built (D-118): `@domain/advance/subtasks.ts`; `cards.change` in the data layer; the store syncs subtasks on every save/file/edit and lets a project follow its subtask cards (done, renamed, deleted, Undo); editor line ends (abbreviation + Open) and "Part of …"; the project tag on subtask cards on Today and in catch-up; `useHash` keys card pages by address.
- Tests: domain (`subtasks.test.ts`, 100% lines), data (`cards.change`), store (`state/subtasks.test.ts`), RTL (`EditCardPage.subtasks.test.tsx`, Today tag), E2E (`e2e/projects.spec.ts`; screenshots `project-editor-subtasks`, `today-subtask-card`).
- Until 6.4, a project can only be reopened if it's on Today, from a scheduled subtask's tag, or via its "Part of" link. The E2E tests file the project for today for that reason.
- Next: 6.2b, the routine-style project card face (box ticks, text opens the subtask's card).

### 2026-12-04 — Part 6.1
- Most of 6.1 already existed (D-113). New: on Today, the right half of an idea or project card opens the folder menu to **move** it (no skip, "Moved … → …" toast); the corner pencil is the only way to edit (D-112). `TodayCard` uses `data-half="move"` with the ↷ mark; `TodayPage.skip` opens the menu for one-time, idea and project cards.
- Tests: domain (`fileNew.test.ts`: idea details kept with no subtask cards; custom idea-like category to Someday), RTL (`TodayPage.test.tsx`: move from the right half for ideas and projects, Keep it for today, pencil), E2E (`e2e/ideas.spec.ts`: the idea journey; `today.spec.ts`: move from the right half, screenshot `today-idea-move`).
- Seeing Someday's cards waits for 7.1 (user's choice).
- The folder menu always offers Someday for ideas and projects, pinned between the list and "Pick a date…" so it never needs scrolling (D-114, D-115): `menuFolders` in `@domain/advance` returns `{ folders, pinned }`. E2E covers a 740×360 landscape phone (screenshot `today-idea-move-short`).
- Branch name follows PLAN.md (`phase-06-ideas-projects`); STATUS said `…-ideas-and-projects` before.

### 2026-12-04 — Part 5.4 (added to the open Phase 5 PR)
- **What:** in catch-up, each past day shows its unmarked routine items on **one routine card**, as on Today: tap an item (done) or its skip mark, the title's left half ("Done: all of “Morning” · Fri, Dec 4") or right half ("Skipped the rest …"), each with Undo; hold and drop it on a folder to skip the rest of that day; the pencil; the numbers and the strip. Done items stack under the routine in the day's pile (D-111).
- **Where:** `@domain/advance/routineGroups.ts` (`groupByRoutine`, keeps the order given). Store: `answerAllCatchUp`, `undoAllCatchUp`. `src/features/today/useRoutineCapacity.ts` (`useRoutineCapacity`, used by Today and catch-up; `useSlotWidth` measures catch-up's slots). `CatchUpPage` renders the groups; routine drag ids are `routine|<id>|<date>`.
- **Tests:** 4 domain (`routineGroups.test.ts`), 1 store (`catchUp.test.ts`), 4 RTL (`CatchUpPage.test.tsx`), `e2e/routineCatchUp.spec.ts` (phone and desktop). 1065 unit/component tests, line coverage 97.3%; all 118 E2E pass. Screenshot: `catch-up-routine`.
- **Watch:** the routine uses today's members on past days (no history kept): an item taken out of a routine shows on its own on past days.
- **Not covered by a test:** dragging a routine card to a folder in catch-up (the same code path as on Today, which E2E covers).
- **CI fixes (three intermittent test failures, no app changes):** the 5.4 catch-up Undo test now waits until every item is taken back (Undo goes one item at a time). The 4.4 Finished today test waits for the skip to land before opening the sheet. The 5.2b routine screen E2E taps Reorder again if the tap came within the 50 ms after a drop that dnd-kit ignores clicks for. Each passed on repeat runs.


### 2026-12-04 — Part 5.3 (last part of Phase 5)
- **What:** routine cards on Today show metrics (D-110):
  - **Each item's numbers** at the end of its line ("1/2", or "50%"), counting that daily card's own records.
  - **The routine-wide strip** at the bottom: a square per day, shaded from the skipped gray (nothing done) to the done shade (all done). Today's square fills in as items are ticked, dashed until nothing is left. The total reads items completed over tracked ("3/4").
  - **The piles:** a routine's finished items stack under one pink routine card with white cards beneath ("Morning, with 2 more cards"). Done and skipped items stack in their own piles. The Finished today sheet still lists items one by one, for Put back.
- **Where:**
  - Domain: `@domain/metrics/routineMetrics.ts` (`routineMetrics`, `RoutineDay`, built from the items' `cardMetrics`), `@domain/advance/routinePile.ts` (`pileEntries`).
  - UI: `src/features/metrics/useRoutineMetrics.ts` (loads every item's records), `RoutineMetricsStrip.tsx`, `routineMetricsText.ts` (`routineCell`, `itemMetricsText`); `src/features/today/TodayRoutineCard.tsx` (gathers all the routine's members, ticked ones included); `RoutineCard` takes `itemMetrics`; `CompletedPile` takes `routines`. `MetricsStrip` has a `partial` cell (`fraction`, `open`); `metricsNumber` in `@ui/MetricsStrip/fit`.
- **Tests:** 8 domain (`routineMetrics.test.ts`), 5 domain (`routinePile.test.ts`), 5 `routineMetricsText.test.ts`, 1 `MetricsStrip`, 5 on Today (`RoutineCard.test.tsx`: numbers, filling in today, percentage, both piles), `e2e/routineMetrics.spec.ts` (over two days, phone and desktop). 1056 unit/component tests, line coverage 97.7%; all 116 E2E pass. Screenshots: `today-routine-metrics`, `today-routine-pile`.
- **Watch:** on a phone (2 columns), the numbers take room from the item titles: "Vitamins" shows as "Vitam…" at Medium. Small text, or a wider screen, fits more. Worth a look on a real phone. Hiding the numbers on narrow cards would be a later tweak.
- **Not covered:** catch-up still listed a routine's items one by one (done in 5.4). A routine has no metrics settings of its own; it follows Settings and its items' card settings.
- The PR covers 5.1–5.3 (5.4 was added to it afterwards).


### 2026-12-04 — Part 5.2b
- **What:** a **pencil** in the routine card's top-right corner opens the **Routine** screen (`#/routine/<id>`) (D-107, D-109):
  - **Name:** saves on Enter or blur; Escape reverts. Shows an alert for an empty name or one that's taken.
  - **Items:** in order, each linking to its card. Each line has a drag handle (works with the keyboard too) and a take-out button ("Took “X” out of “Morning”", with Undo; the card stays a daily card). With 2+ items, **Reorder** shows ▲ ▼ on each line until **Done**.
  - **+ Add item:** type a title and press Enter. It becomes a daily card at the end of the routine, and the field is ready for the next one.
  - **Delete routine:** the cards stay on Today as daily cards. Undo in the toast brings it back.
- **Where:**
  - Domain: `renameRoutine`, `moveItem`, `addItemToRoutine` in `@domain/advance/routines.ts`.
  - Store: `saveRoutine` (also brings back a deleted routine; sets and clears `routineId` to match), `renameRoutine`, `moveRoutineItem`, `deleteRoutine`, `addToRoutine`, `removeFromRoutine`.
  - Router: route `routine`, `hrefForRoutine`, `routineIdFromHash`; `PlainRoute` for routes without an id.
  - UI: `src/features/routines/RoutinePage.tsx` (+ CSS); the `onEdit` pencil in `RoutineCard`; `ArrowUpIcon` / `ArrowDownIcon`.
  - **New dependency:** `@dnd-kit/sortable`.
- **Tests:** 8 domain, 5 store, 10 component (`RoutinePage.test.tsx`), 1 `RoutineCard` (pencil), 1 router, `e2e/routineScreen.spec.ts` (2 tests on phone and desktop: build a routine from inside it with + Add item, reorder by dragging the handle and by Move mode, rename, take out, and delete with Undo). 1032 unit/component tests, line coverage 97.6%; all 114 E2E pass. Screenshots: `routine-screen`, `routine-screen-reorder`.
- **Watch:** in jsdom, dnd-kit's keyboard pick-up leaves listeners on the document that leak into later tests, so the unit test only checks the handle's attributes (announced as sortable, with instructions). The keyboard drag itself isn't covered by a test yet; E2E covers the pointer drag.
- **Watch:** on Today the routine title's skip mark sits close to the name when the name is long (the pencil takes the corner). Fine for short names; worth a look on a real phone.


### 2026-12-04 — Part 5.2a
- **What:** on Today, a routine's daily cards show as **one pink routine card**: the routine's name in a title band, then a line per item still to do (a box and the title; tap either to mark it done, the faint ⏵⏵ at the end to skip it). The title's **left half completes everything**, the **right half skips the rest**; holding the title picks the card up, and dropping it on a folder also skips the rest. Done and skipped items go to the piles one by one, with Undo (one Undo for complete-all / skip-the-rest). The card is **1, 2 or 3 slots tall**, the fewest that show every item, and shrinks as items are done; beyond three slots the list scrolls, with a fade. Once everything is done it leaves one gap. **Settings → Today → Text size on routine cards** (Small / Medium / Large) (D-108).
- **Where:**
  - `@domain/advance/routineTable.ts`: `tableEntries` (gathers a routine's slots into one entry, placed among the daily cards by the routine's `createdAt`; a gap once nothing is left and an item left a gap), `routineCapacity`, `routineSpan`. `compareTableOrder` / `TableOrder` exported from `today.ts`.
  - Settings: `routineTextSize` (`ROUTINE_TEXT_SIZES`). **Schema v4** adds it (medium). `SCHEMA_VERSION` is 4.
  - Store: `completeAllOnTable`, `skipAllOnTable`, `undoAllOnTable` (each item goes through `completeOnTable` / `skipOnTable`, so piles, gaps, metrics records and Put back work per item). `todayView(…, routines)` adds `entries`; `hasGaps` comes from entries (a ticked item leaves no gap while the routine has items).
  - UI: `src/features/today/RoutineCard.tsx` (+ CSS), `routineCardSize.ts` (line heights 26/32/40 px, title band 34 px). `TodayPage` renders `view.entries`; routine drag ids are `routine|<id>`. `MotionCard` gained `layoutMode="position"` so a resizing routine card doesn't squash its text.
  - The bottom fifth of the routine card is kept empty for 5.3's metrics.
- **Not covered here:** catch-up still lists a routine's items one by one; the Finished today sheet and piles show items one by one (the pink-on-white routine stack is 5.3). The pencil on the routine card came in 5.2b.
- **Tests:** 12 domain (`routineTable.test.ts`), settings and v4 migration, 4 store (`routines.test.ts`), 8 component (`RoutineCard.test.tsx`), 1 Settings, `e2e/routineCards.spec.ts` (3 tests on phone and desktop, stable over 2 repeats). 1007 unit/component tests, line coverage 97.8%; all 110 E2E pass. Screenshots: `today-routine`, `today-routine-ticked`, `today-routine-large`.
- **Watch:** with Large text on a phone (2 columns, ~155 px cards), longer item names are cut off with "…". Small fits more. Worth a look on a real phone.
- **Watch:** the capacity uses a 12 px slot gap (the phone gap); wide screens use 16 px, so a three-slot card there is a few px roomier than counted. Harmless.

### 2026-12-04 — Part 5.1
- **What:** a daily card in the editor gets a **Routines** rail where other types have the tab rail (D-105): a little pink card per routine ("Morning, 2 cards", with the cards peeking out underneath) and a dashed **+ New routine**. Dropping the card on a routine, or tapping it, files the card there at once ("Added to “Morning”", with Edit). + New routine opens a name field (Enter or Add files the card; Escape or Cancel keeps it). Without a title: "Give the card a title first." and nothing is filed. File still files a daily card on its own. With the pencil, the card's routine is outlined; another routine moves it, **Not in a routine** takes it out ("Taken out of “Morning”").
- **Where:**
  - `@domain/advance/routines.ts`: `RoutineChoice`, `moveToRoutine` (join, start, move, leave; an emptied routine is removed; a new name that matches a routine joins it), `fileNewCardInRoutine`, `saveCardEditsInRoutine` (`'keep'`; a card that stops being daily leaves its routine), `routineNamed`. New problem code `routineNameRequired` (`RoutineFileProblemCode`).
  - Data: `routines.saveCardIn(card, { save, remove })` saves a card and its routines in one transaction.
  - Store: `routines` (loaded in `startDay`), `fileDraftInRoutine`, `saveEdits(card, routine?)` now returns `RoutineFileResult` and always keeps routines in step. `deleteCard` takes the card out of its routine (removing an emptied one) and returns `routine`; `restoreCard` puts it back in its old place (D-106).
  - UI: `src/features/cardEditor/RoutineRail.tsx` (+ CSS), `routineDrop.ts` (drop ids `routine:<id>` / `routine:new`). `CardEditor` takes `routines` and `onFileInRoutine`; the card is draggable for daily cards ("Drag the card to a routine").
- **Today is unchanged:** cards in a routine still show one by one. 5.2 builds the routine card. `Card.routineId` and `Routine.cardIds` (order) are what it needs.
- **Tests:** 23 domain (`routines.test.ts`), 2 repository, 9 store (`src/state/routines.test.ts`), 10 component (`RoutineRail.test.tsx`), `e2e/routines.spec.ts` (2 tests on phone and desktop, stable over 3 repeats). 981 unit/component tests, line coverage 98.1%; all 104 E2E pass. Screenshots: `card-editor-routines`, `card-editor-routine-name`, `card-editor-routine-dragging`, `card-editor-routine-pencil`.
- **Watch:** on a phone the rail is below the type buttons, so a drag from the card may need the page to scroll (dnd-kit auto-scrolls; tapping is the quick way). Worth trying on a real phone.
- **Not done:** renaming, reordering and deleting routines directly, and adding items from inside a routine. Moved into 5.2 by the user (D-107).

### 2026-12-04 — Part 4.5
- **What:** in the card editor, a row above the File bar (so above the phone keyboard): **Today · Tomorrow · Next week · Next month** chips file a one-time, idea or project card at once; a calendar chip ("Pick a day…") closes the keyboard and goes to the date picker. Recurring cards get a **Repeats** button there instead; daily cards neither (D-103, D-104).
- **Where:** `@domain/advance/quickFile.ts` (`quickFileChips`); `src/features/cardEditor/QuickDates.tsx`; `CardEditor.tsx` (`goToFiling`, the row and Repeats; `data-picker` on `DatePicker` and `RecurrencePicker` to find their first control); `RepeatIcon`, `CalendarIcon` in `@ui/icons`.
- **Fit:** all five chips fit from 375 px wide phones up; narrower ones scroll the row (D-104). Measured with Playwright at 360/375/390 px.
- **Tests:** 4 domain (`quickFile.test.ts`: every weekday × three week starts, month and year ends, filing dated/undated), 8 RTL in `CardEditorPage.test.tsx` and 1 in `EditCardPage.test.tsx`, `e2e/quickDates.spec.ts` (2 tests on phone and desktop, stable over 3 repeats). Screenshots: `card-editor-chips`, `card-editor-repeats-button`.
- **Watch:** Playwright reuses a running server on :4173 outside CI. A stray `vite preview` serves an old build and fails tests in confusing ways; stop it first.
- **Not done:** the real phone keyboard can't be shown in Playwright; how the row rides the keyboard (`useKeyboardInset`) is as before. Worth a try on your phone.

### 2026-12-04 — Part 4.4
- **What:** a gray "N skipped" pile at the bottom right beside the "N done" pile. Tapping either opens the **Finished today** sheet (Done and Skipped, newest first), where **Put back on Today** undoes a completion, skip or move after its toast has gone, with its own Undo (D-100, D-101).
- **Where:**
  - `@domain/advance/today.ts`: `TodayTable` gains `skipped` and `finished` (`FinishedCard`); `tableAfterSkip`; `tableAfterComplete` takes the `FinishedCard`; `tableAfterUndo` clears both piles; `tableFor` upgrades a table stored before this part.
  - `@domain/advance/putBack.ts`: `putBackCard`, `tableAfterPutBack`, `tableAfterUndoPutBack`.
  - Store: `act()` records a `FinishedCard` for every complete, skip and move; `putBackOnTable` / `undoPutBack` (`PutBack`). `todayView` adds `skippedPile` and `canPutBack`.
  - UI: `CompletedPile` takes `variant`, `onOpen`, `buttonRef`; new `FinishedSheet` (`src/features/today/`); `TodayPage` wires them.
- **No schema change:** the table lives in the `meta` key/value table.
- **Tests:** 9 domain (`putBack.test.ts`: every kind incl. a moved recurring card and later edits; Undo back to the same pile place), 2 new table tests in `today.test.ts`, 11 store tests (`todayTable.test.ts`: each kind, metrics records updated, condensed slot, D-091 skip restored, after reopening, Undo, deleted cards), 5 component tests (`TodayPage.test.tsx`), and `e2e/finishedToday.spec.ts` on phone and desktop (stable over 4 repeats). 924 unit/component tests, line coverage 98.3%; all 96 E2E pass. Screenshots: `today-piles`, `finished-today-sheet`.
- **Watch:** `e2e/filing.spec.ts` "drag a card onto a tab … the pencil edits it later" failed once on phone in about 40 runs (a rail tab's `aria-current` after editing). It doesn't touch this part's code and passed 30/30 on repeat; worth a look if it shows up in CI.
- **Watch:** the E2E test sets a fixed clock, so cards made in one test share `createdAt` and same-kind cards are ordered by random id. Compare such titles without order.

### 2026-12-04 — Part 4.3
- **Where:**
  - `@domain/model`: `MetricsSettings.display` (`METRICS_DISPLAYS`, `invalidMetricsDisplay`), `withMetricsOverride`; `resolveMetricsSettings` ignores `undefined` fields. **Schema v3** (`src/data/schema.ts`): settings gain `metrics.display = 'ratio'`. `SCHEMA_VERSION` is 3.
  - `@domain/metrics`: `kindHasMetrics(kind)`.
  - `src/ui/SwatchPicker/`: a radio group of chips, swatches and an optional custom color. Preset tokens: `metricsCompletePresets` and `metricsSkipPresets` in `src/ui/tokens/palette.ts`.
  - `src/ui/MetricsStrip`: a `display` prop (`'ratio'` | `'percent'`).
  - `src/features/metrics/`: `useCardMetrics` (store and records, shared), `CardMetricsStrip`, `EditableMetricsStrip` (the strip as a button in the editor, always something to tap), `MetricsPanel` (the card's settings) and `wording.ts` (labels and color choices, shared with Settings).
  - `src/features/settings/MetricsSettingsSection.tsx`, on the Settings page.
  - `EditCardPage` keeps the panel's open state. `CardEditor` gained a `metricsPanel` slot.
  - `updateSettings` updates the store first, then writes (D-099).
- **User decisions (D-098):** an inline panel; everything, Reset now included, applies on Save (with "Undo reset" until then); Default, presets and a custom color.
- **Watch:** the main JS chunk is now 505 kB (502 kB before). It's still only Vite's warning; left for 11.2.
- **Tests:** 42 new (897 unit/component in total):
  - the `display` setting, override set/clear/null, `kindHasMetrics`, and v3 migrations of a database and a v2 backup;
  - the strip's percentage;
  - `SwatchPicker`;
  - the Settings section (defaults, hide, interval, percentage, preset, custom and default colors);
  - the card panel, 14 tests: open/close, following the global values, preview then Save, back to "As in Settings", hide, showing when off globally, interval, colors, Default over a global color, Reset now with Undo and Save, already reset today, last reset date, one-time cards, ideas;
  - the store's immediate settings update.
  
  Line coverage 98.3%. In `e2e/metrics.spec.ts`, 2 new tests on phone and desktop (stable over 3 repeats): tapping the strip in the editor to set a percentage and a color, then Reset now; and the global settings changing Today and hiding the strip. Screenshots: `card-metrics-settings`, `settings-metrics`.

### 2026-12-04 — Part 4.2
- **Where:**
  - `@domain/metrics`: `metricsWindow({ card, kind, settings, today })` → `{ from }` (null = all records) or null (no metrics), and `covers(loadedFrom, window)`.
  - `src/state/appStore.ts`: `metricsRecords` (card id → `{ from, records }`) and `loadMetrics(ids)` (D-092). `loadedRecords` now also updates `metricsRecords`, and catch-up, its Undo and `restoreCard` go through it. `deleteCard` drops the card's entry; `startDay` clears them all.
  - `src/ui/MetricsStrip/`: `MetricsStrip` (presentational; takes a grid or a skip count, plus `periodLabel` and colors) and `fit.ts` (`stripCapacity`, `latest`). CSS variables `--strip-complete` / `--strip-skip` override the defaults.
  - `src/features/metrics/`: `CardMetricsStrip` (reads the store, asks for the records, applies the card's color override) and `periodLabel`.
  - Wired in: `TodayCard metrics` (Today and catch-up), `CardEditor metrics` (from `EditCardPage`, so only finished cards). The style guide's `SampleMetrics` now renders `MetricsStrip`; its old stand-in CSS is gone.
  - `Today.module.css`: the hints sit halfway down the edges (D-094).
- **User decisions (D-093, D-094):** two rows at most, oldest dropped; "12/15", "–" until marked; only days so far; one-time cards blank until skipped, then "Skipped 2×"; hints mid-height at the edges.
- **Follow-up (D-095, asked for by the user):** skipped squares looked blue on pink cards. `Swatch.skip` (`--swatch-skip`) gives each card its own skipped gray; the strip and the pressed Skip half use it, and the style guide lists it per category. Tuned by eye with the user (D-097): pink `#d3cbca` and blue `#c6ccd2` are tokens (`defaultSkipColors`); other colors use `skipGray` in `src/ui/theme/theme.ts`.
- **For 4.3:** per-card settings open by tapping the strip **in the editor**, reached with the pencil (D-096, the user's choice). Nothing changes on Today. `CardEditor` already gets the strip via its `metrics` prop from `EditCardPage`; wrap it in a button there. A "reset now" sets `metricsResetOn`: that only moves the start later, which the loaded records already cover, so the strip updates without a read. A longer interval (e.g. month → year) makes `covers` false, and the strip reads further back by itself. `MetricsStrip` already takes `completeColor`/`skipColor`; the ratio-vs-percentage setting needs a new prop.
- **Watch:** the main JS chunk is now 502 kB (497 kB before this part), just over Vite's 500 kB warning. It doesn't fail the build. Left for 11.2 (Performance); worth a look before then if it keeps growing.
- **Known limit:** a long title on a one-line Today card can come close to the mid-height hints on small phones.
- **Tests:** 33 new (855 unit/component in total): `metricsWindow` and `covers` (every interval, resets, overrides, the no-metrics cases); the store (`metricsRecords.test.ts`: one batched read per period, no re-read, reading further back when the period grows, kept current on Today, in catch-up, on Undo and on delete/restore, re-read after an overlapping write); `MetricsStrip` (squares, ratio, dash, colors, two-row fit, skip counts); `CardMetricsStrip` (a month from records, card colors over global, nothing for ideas or metrics off, recurring and one-time cards on Today) and `periodLabel`. Line coverage 98.2%. New `e2e/metrics.spec.ts` (2 tests on phone and desktop, stable over 3 repeats): the strip filling in day by day on Today and in the editor, and a new month starting the counts afresh. The full E2E suite (90) passes. Screenshots: `today-metrics`, `card-editor-metrics`.

### 2026-12-04 — Part 4.1
- **Where:** `src/domain/metrics/` (import as `@domain/metrics`):
  - `interval.ts`: `autoResetInterval(kind, rule)`, `resolveResetInterval(setting, kind, rule)`, `metricsPeriod(interval, today, resetOn)` → `{ interval, start, end }` (null bounds for manual).
  - `cardMetrics.ts`: `cardMetrics({ card, kind, records, settings, today })` → `GridMetrics` (`period`, `cells` of `completed | skipped | blank | today`, `completed`, `skipped`, `tracked`, `percent`), `SkipMetrics` (`skipped`, one-time cards) or `null` (ideas, projects, drafts, metrics off). The card's override is applied inside, so pass the global `settings.metrics`.
  - `Card.metricsResetOn` (D-090), validated in `cardProblems`. **Schema v2** (`src/data/schema.ts`) adds it to stored cards and old backups; `SCHEMA_VERSION` is 2.
- **Follow-up (D-091, asked for by the user):** a recurring card moved to before its next regular occurrence only skips it for now; done on the new day, that skip becomes a completion on the original day. `Card.movedFrom` (also in schema v2), `pendingMove`/`movedFromFor` in `src/domain/advance/`, and the store's Today-table actions now replace an earlier record for the same card and day (Undo restores it). Tests: `src/domain/advance/movedOccurrence.test.ts` (18) and a store test in `todayTable.test.ts`.
- **User decisions (D-088):** ratio = completed / (completed + skipped); auto reset by how often the card is due; today's square pending and uncounted until marked. Implementation: D-089, D-090.
- **For 4.2:** the store has the past week's records (`pastRecords`) and today's; the strip needs each card's records for its whole period (up to a year, or since the last reset for manual ones). A `completions.forCard(cardId, from)` query on the `[cardId+date]` index is the likely way. A manual-reset daily card can have hundreds of cells, so the strip will need to show only the latest ones. How the grid and numbers look is the user's call (4.2 ✋ options).
- **Not yet:** a ratio-vs-percentage setting (4.3) and a "reset now" action (4.3, it just sets `metricsResetOn` to today).
- **Tests:** 58 new for the engine, 20 for D-091 (822 unit/component in total): every auto interval threshold, period boundaries (month ends, leap Februaries, Jan 1, resets in and before the period), daily/recurring grids (filing mid-month, the 1st of the month, a year boundary, a full leap February, pending and marked today, blank records, a day answered twice, records from before a refile, other cards' and future records, archived cards, yearly and per-card overrides, a moved occurrence, rule start and end, manual resets), one-time skip counts, the null cases, card validation, and the v2 migration of a database and of a v1 backup. `src/domain/metrics` coverage: 100% lines, 97.5% branches. Overall line coverage 98.2%. E2E unchanged, 86 passing.

### 2026-12-03 — Part 3.5
- **Where:**
  - `src/domain/advance/catchUp.ts`: `catchUpItems` (unanswered past days for daily, recurring and overdue one-time cards, from `from`), `catchUpOutcome` (answer a past day; a one-time card can only be marked done, which finishes it), `reopenCard`. `CATCH_UP_DAYS` and `CatchUpItem` moved here; `rollover` takes `catchUpFrom` and uses `catchUpItems`. `answerCatchUp` (2.4) was replaced by `catchUpOutcome`.
  - `src/data`: `completions.between(from, to)`, `meta.catchUpFrom()` / `setCatchUpFrom()`. No schema change (meta is a key/value table).
  - `src/state/appStore.ts`: the rollover runs in `load()` (`startDay`). New state: `pastRecords`, `catchUpFrom`. New actions: `refreshDay`, `answerCatchUp`, `finishCatchUp` (returns the previous day for Undo), `undoFinishCatchUp`. Selector: `pendingCatchUp`.
  - `src/app/useDayRefresh.ts`: calls `refreshDay` every minute and on focus/visibility.
  - `src/features/catchUp/CatchUpPage.tsx` at `#/catch-up` (lazy-loaded). It reuses `TodayCard`, `CompletedPile inline`, `FolderMenu` (with `pastDay`), `Draggable` and `useDragClickGuard` (D-086, D-087). `src/features/today/CatchUpBanner.tsx`. `TodayCard` gains `onSkipTwice` (double tap, `DOUBLE_TAP_MS` = 300) and `tag`.
  - `@ui/theme/useTableTone`, plus `neutrals.tablePast`: the catch-up screen's table color.
  - Store, after review (D-086, D-087): `answerCatchUp` and `moveFromCatchUp` return a `CatchUpChange`, and `undoCatchUp` reverses it. Domain: `catchUpMove` (a drop or a picked date, by type, with the skip dated on the past day).
- **User decisions (D-084, D-086):** a banner on Today; after review, catch-up works **exactly like Today** (Today-style cards per day, tap halves, a pile per day, Undo, the folder menu for a missed one-time card, "Also on Today", hold-to-drag to folders and the recurring double tap) on a cooler table color; unmarked daily and recurring days go blank once dismissed; missed one-time cards stay on Today and appear in catch-up with linked labels ("Due Thu, Dec 3" / "Same card as on Today"); a double tap on a recurring card's Skip half opens the folder menu. Implementation: D-085.
- **For Phase 4 (metrics):** past outcomes are `CompletionRecord`s dated the day they were for. A blank square is the *absence* of a record. Catch-up never writes `blank` records.
- **Known limit:** a recurring occurrence moved to a one-off date that then passes unanswered isn't offered in catch-up (D-085).
- **Tests:** 40 new unit/component tests (729 in total): catch-up items and outcomes, the store across days (first open, rollover saved, answers changed and cleared, a one-time card done in catch-up or on Today, Finish/Undo, unfinished catch-up offered again, a refresh past midnight, season skips saved), the catch-up screen (tap halves, piles, Undo, folders, the table color, closing when all marked), the banner, the due tag, the double tap, and the refresh hook. After the D-086/D-087 rework: 744 unit/component tests, line coverage 98.1%. New `e2e/catchUp.spec.ts`, 8 tests on phone and desktop (stable over 5 repeats): the 🎯 journey (create → file → complete/skip → two days later → banner → catch-up by tapping halves → Finish → next day → mark all, which closes catch-up), refiling a missed one-time card from catch-up, dragging one-time, daily and recurring cards to folders in catch-up, the double tap in catch-up, Leave blank with Undo surviving a reload, a new day while the app is open, the recurring double tap to a date (and the card coming back on its usual day), and a single tap still skipping. The full E2E suite (86) passes. `carryTo` moved to `e2e/drag.ts` and now waits for the card to settle. Screenshots: `today-catch-up-banner`, `catch-up`, `catch-up-marked`, `catch-up-drag`, `today-recurring-double-tap`.

### 2026-12-03 — Part 3.4
- **Where:**
  - `src/domain/advance/today.ts`: `todayCards` (what's on the table, in order), `tableSlots` (cards plus gaps), the `TodayTable` helpers (`emptyTable`, `tableFor`, `tableAfterComplete`, `tableAfterUndo`, `condenseTable`), and `rescheduleSkipped` (skip a one-time card and file it in one step).
  - `src/data`: `meta.todayTable()` / `setTodayTable()`. No schema change.
  - `src/state/appStore.ts`: `todayRecords`, `table`, `completeOnTable`, `skipOnTable`, `rescheduleOnTable`, `undoOnTable` (all return or take a `TableOutcome`), `condense`, `updateSettings`. `todayView` selector in `selectors.ts`.
  - `src/ui`: `CardSlotGrid fit` with `fitCards` (`fit.ts`), `IndexCard overlay`. `ToastRegion` now swaps toasts in place and respects reduced motion.
  - `src/features/today/`: `TodayPage` (with the drag context), `TodayCard` (the halves, also drag handles), `CompletedPile`, `FolderMenu` (the slide-out folders, D-083), `useTableFit`, `Today.module.css`.
  - `@domain/advance`: `moveFromToday` (a drop on a folder, by type) and `menuTabs` (the folders, in order). Store: `moveOnTable`.
  - `@ui/Page`: `actions` slot (Condense). `@ui/Toast/useToastLift`: toasts stay above the editor's File bar.
  - `src/features/cardEditor/dragToTab.ts`: drag sensors and the overlay modifier, now shared. `TabRail wrap`.
  - `src/features/settings/SettingsPage.tsx`: the "Leave a gap where completed cards were" toggle.
- **User decisions:** D-081, and D-083 (Condense in the heading row; hold a card to drag it to a slide-out folder menu; a drop is a skip by type). Skipping a one-time card files it at once (changes WL 8.7 and D-061 for skips; no "Later" pile). Ideas and projects open from their right half. Only completed cards leave a gap, and that is a setting. Implementation: D-082.
- **For 3.5:**
  - `needsReschedule` is no longer set by a skip from Today. Overdue one-time cards still stay on Today (D-061), so `placeCard` keeps handling it.
  - Run `rollover` in `load()` (or right after it) before computing the table. Save with `cards.saveMany` / `completions.saveMany`, then `meta.setLastOpened(today)`. `today` is read once at load; if the app stays open past midnight, 3.5 should refresh it (and the table resets by date).
  - Catch-up answers dated in the past shouldn't go on today's pile; the pile only lists cards completed from the table.
  - The recurring double-tap (one-off date) can reuse `FolderMenu` in tap mode with "Pick a date…"; `moveOnTable` already moves one occurrence.
- **Known limits:**
  - Cards created at the same moment (only in tests with a fixed clock) are ordered by id.
  - Cards are never narrower than 150 px, so on phones shorter than an iPhone 14 fewer than 8 fit and the rest scroll.
- **Tests:** 53 new unit/component tests (666 in total): domain table rules and `rescheduleSkipped`, the fit calculation, store actions against the database (including reopening the app and a new day), the Today page (halves, Undo, gaps, Condense, gaps off, skip panel by tab/date/cancel/Escape/Undo, ideas/projects, pencil, double taps), and the settings toggle. Line coverage: `domain/advance` 100%, `features/today` 96.6%, overall 98.8%. New `e2e/today.spec.ts`, 18 tests on phone and desktop: complete with gaps, the pile and Condense (surviving a reload), Undo, skipping a one-time card by tapping a tab, by dragging and by date, Keep it for today, skipping a daily card, gaps turned off in Settings, project right half and pencil, and 8 cards fitting on screen with no sideways scrolling. The full E2E suite (66) passes. Screenshots: `today`, `today-gaps`, `today-skip`, `today-drag`, `today-eight`.
- **After review (D-083, CI fixes):** dragging to the slide-out menu, Condense in the heading, toasts kept above the editor's File bar (a 3.3 bug CI caught), cards at least 150 px wide so the pencil never covers the Skip half. Totals now: 689 unit/component tests, 70 E2E tests, line coverage 98.5%.

### 2026-12-03 — Part 3.3
- **Where:**
  - `src/domain/recurrence/editing.ts`: `recurrencePresets`, `matchingPreset`, `monthlyChoices`, `customRule`, `withFrequency`, `restartFrom`.
  - `src/domain/advance/fileNew.ts`: `fileNewCard` (now dates recurring cards and clears leftovers from other types), `fileNewCardIn` (drop on a tab), `filingPreview`, `saveCardEdits` (the pencil).
  - `src/state/appStore.ts`: `fileDraftIn`, `saveEdits`, `deleteCard` → `DeletedCard`, `restoreCard`, and the toast (`toast`, `showToast`, `dismissToast`), shown by `src/app/shell/StoreToast.tsx`.
  - `src/app/router.ts`: route `card` (`#/card/<id>`), `cardIdFromHash`, `hrefForCard`, `goBack`.
  - `src/features/cardEditor/`: `TabRail` (droppable tab buttons), `DatePicker`, `RecurrencePicker`, `EditCardPage`, `formatShortDate`, `Filing.module.css`. `CardEditor` gained `mode`, `today`, `settings`, `onFileIn`, `onDelete`, plus the dnd-kit drag (custom mouse/touch sensors, `pointerWithin`, overlay modifier).
  - `@ui/icons`: `TrashIcon`, `GripIcon`. New dependency `@dnd-kit/core` (D-080).
- **User decisions:** D-078 (a drop files at once; day tabs fill in the date, range tabs file undated), D-079 (rail placement, date field, Google-style repeat picker, Delete + Undo, Discard on New card).
- **For 3.4:** show the pencil on Today's cards (`onEdit={() => (window.location.hash = hrefForCard(card.id))}`). Use `showToast` for the complete/skip Undo toasts, so they outlive the screen. Recurring cards now always have a `dueDate` (their next occurrence) once filed.
- **Known limits:** undoing a delete doesn't restore routine or zone-task links (none exist before Phases 5 and 8; handle there). Leaving the edit screen without Save drops the changes, with no warning.
- **Tests:** 52 new unit/component tests (613 in total). Line coverage: `domain/advance` 100%, `domain/recurrence` 99.2%, overall 98.9%. New `e2e/filing.spec.ts`, 12 tests across phone and desktop: drag onto a tab and edit with the pencil, then drag onto a day tab; a date plus File; tap and keyboard filing; a recurring card with a custom schedule; Discard + Undo surviving a reload; Delete + Undo; no sideways scrolling. The filing and card editor specs passed five repeats in a row. `captureScreen` gained a `fullPage` flag, because a full-page shot resizes the window, which cancels a drag. Screenshots: `card-editor-date`, `card-editor-dragging`, `card-editor-recurring`, `card-edit`.

### 2026-12-03 — Part 3.2
- **Where:**
  - `src/domain/model/details.ts`: line editing (`editableDetails`, `setText` with the `[] `/`- ` shortcut, `splitBlock`, `mergeBackward`, `toggleChecklist`, `setChecked`).
  - `src/domain/advance/fileNew.ts`: `fileNewCard(card, kind, today, settings, ctx)`, what File does (D-076).
  - `src/state/appStore.ts`: `newId`, `newDraft(categoryId?)`, `saveDraft(card)`, `fileDraft(card)`; `latestDraft(cards)` in selectors. `createAppStore` now also takes `newId`.
  - `src/features/cardEditor/`: `CardEditorPage` (route `#/new`; draft saving, toast, auto-new card), `CardEditor` (card, problems list, File/Checklist bar, type picker), `DetailsEditor`, `TypePicker`, `messages.ts` (wording for the File problems).
  - `src/ui/keyboard/`: `useKeyboardInset`, `autosize`. `IndexCard` has `titleField` and `scrollNotes`. New `ChecklistIcon`.
  - Top bar: "+ New card" link.
- **User decisions:** D-073 (no Enter-to-finish; Tab order), D-074 (File, Checklist button off the card), D-075 (New card in the top bar, type buttons below/beside).
- **For 3.3:**
  - Add the date/tab pickers and the recurrence picker to `CardEditor` (between the card and the bar is free). `fileNewCard` already files on `card.dueDate` or `card.tabId`, so the pickers only need to set those (recurring: `recurrence` plus `dueDate` from `defaultStart`).
  - The pencil/edit flow can reuse `CardEditor` with an active card (`fileDraft` currently expects a draft; editing an active card needs a "save changes" path that doesn't re-file it).
  - Projects with no tab or date go to Someday; no subtasks needed (D-077).
- **Checked by the user on a phone (2026-12-03):** the File and Checklist bar stays above the keyboard, and filing works as expected. To try branch work on a phone: Settings → Environments → github-pages allows the phase branch; run Actions → Deploy to GitHub Pages on that branch.
- **Tests:** 51 new unit/component tests (561 in total; domain details and `fileNewCard` 100%), new `e2e/cardEditor.spec.ts` (Daily card with notes and checklist via the keyboard, missing-item messages, draft kept across navigation and reload, File bar on screen). Screenshots: `card-editor-new`, `card-editor-daily`, `card-editor-missing`.

### 2026-12-03 — Part 3.1
- **Where:**
  - `src/state/`: `appStore.ts` (`createAppStore({ connect, clock })`, actions `load` and `finishFirstRun`), `selectors.ts` (`boxSections`, `themeSettings`), `StoreProvider` and `useAppStore(selector)`. Zustand 5 (D-068).
  - `src/app/`: `App.tsx` (loading/error/first-run/shell switch; accepts a `store` prop for tests), `defaultStore.ts` (IndexedDB + system clock), `router.ts` (routes `today`, `cards`, `box`, `settings`, `styleguide`; `navigate()`), `shell/TopBar.tsx`.
  - `src/features/`: `firstRun/` (chooser; options in `modeOptions.ts`), `today/` (placeholder plus `formatLongDate`), `cardBox/`, `cards/`, `settings/` (placeholders; Settings links to the style guide).
  - `src/ui/Page/`: screen heading and layout.
  - Test helpers: `src/test/store.ts` (`testStore(settings)` gives a store on a fresh in-memory database).
- **First-run chooser revised (D-071):** layouts run simplest → balanced → most detailed, each with a sample box (3 / 15 / 43 dividers). Sample data is in `features/firstRun/modeOptions.ts`; when Phase 10 adds the Classic and Daily/Weekly/Monthly modes, build these samples from the real tab engine.
- **User decision (D-069):** no This-week icon. The mini card box shows the user's mode's tabs, tab colors and real cards (via `placeCard`).
- **For 3.2+:** add actions to `createAppStore` that save through `repos` and then update the store (see `finishFirstRun`). Today is `state.today`; it's set at load. The rollover isn't run yet (3.5): when it is, run it inside `load()` before `status: 'ready'`.
- **E2E:** every fresh Playwright context starts on the first-run screen. Use `finishFirstRun(page)` from `e2e/firstRun.ts`. New: `e2e/shell.spec.ts`. Screenshots: `first-run`, `today`, `card-box`.
- **Tests:** 25 new unit/component tests (505 in total), 26 E2E. Overall line coverage 99.4%.

### 2026-12-03 — Part 2.5
- **Where:** `src/data/`, re-exported from `@data/index`.
  - `schema.ts`: table names and `MIGRATIONS`, plus `upgradeFor(table, fromVersion)`.
  - `db.ts`: `TicklerDb`, a Dexie database.
  - `seed.ts`: `openDatabase(ctx, { name?, migrations?, dexie? })` opens, migrates and seeds; `seed()` can be re-run safely.
  - `repositories.ts`: `createRepositories(db)` gives `settings`, `categories`, `cards`, `completions`, `routines`, `zones` and `meta` (`lastOpened`/`setLastOpened`).
  - `validate.ts`: `recordProblems` and `InvalidRecordError`.
  - `backup.ts`: `exportBackup`, `backupToJson`, `parseBackup` and `importBackup`.
- **Errors:** repositories throw `InvalidRecordError` (domain problems) or `IntegrityError` (`unknownCategory`, `unknownCard`, `categoryInUse`, `builtInCategory`). `importBackup` never throws for a bad file; it returns `{ ok: false, error: { code, … } }` and changes nothing. The wording for these codes belongs in the UI.
- **Schema changes:** add a `Migration` to `MIGRATIONS` (index changes plus per-record transforms), bump `SCHEMA_VERSION` in `@domain/model`, and add a test that migrates v1 data. The same transforms upgrade old backups.
- **Import replaces everything (D-067).** In 7.3, offer an export of the current data first, then confirm.
- **For 3.x:** open the database once at start-up with `openDatabase({ clock: systemClock, newId: randomIds() })` and hand the repositories to the stores. Save rollover results with `cards.saveMany` and `completions.saveMany`; each runs in its own transaction. After the rollover, call `meta.setLastOpened(today)`.
- **Tests:** 53 new data tests on a real Dexie schema in fake-indexeddb. They cover create/read/update/delete for every table, links staying in step, seeding running once, a v1→v2 migration of both the database and a backup, an export→import round-trip giving identical data, and 20 kinds of bad backup files, each leaving the data unchanged. Data-layer line coverage is 100%.
- **Phase 1 follow-ups, checked:** the `pr-comment` job posted its CI summary on PR #2 and updated it in place for later pushes. The first Pages deploy (run 46985030774) succeeded, and the `github-pages` deployment points at https://autokarma.github.io/DigitalTickler/. The container's proxy blocks `github.io`, so the live site was not opened from here; the user was asked to check it on a phone.

### 2026-12-03 — Part 2.4
- **Where:** `src/domain/advance/`, re-exported from `@domain/advance`.
  - `placement.ts`: `placeCard(card, kind, today, layout)` and `advanceBucket(card, today)`.
  - `actions.ts`: `completeCard`, `skipCard` and `fileCard` (also used to reschedule).
  - `rollover.ts`: `rollover({cards, categories, records, lastOpened, today})` returns `{cards, records, catchUp}`, plus `answerCatchUp`.
  - `review.ts`: `isReviewDay`, `reviewSections` and `finishReview`.
  - `seasons.ts`: season occurrences.
  - `testkit.ts`: shared test fixtures.
- **Rules (user decisions D-061–D-063):**
  - Undated cards are buckets. Only the user, the review, or the month rule moves them (Next month → This month on the 1st; month tabs → Next month → This month).
  - Overdue, and skipped-but-not-rescheduled, one-time cards stay on Today (`needsReschedule`).
  - Review: cards left in Next week get a skip, and so do cards left in This month at the month's last review. Seasons are shown at the review before the season starts and before each of its months. If a season ends with a card that was kept at one of those reviews, the card gets one skip.
  - Skips never come from time passing. Unanswered days aren't stored: the last 7 days are offered as `catchUp`, and older ones stay blank.
- **Model:** `Card.filedOn`, `needsReschedule`, `reviewKeptOn` (D-064). Recurring records are dated by the occurrence they were for. A recurring card whose schedule ends becomes `done`.
- **For 2.5:** store `lastOpened` (the rollover needs it). Index records by `[cardId+date]`. `CompletionOutcome 'blank'` is currently unused (D-064); keep it in the schema.
- **For 3.x:**
  - Finishing a card should go through `fileCard`, so `filedOn` is set. Daily cards need `filedOn` too, for catch-up; set it when they're finished.
  - The Today view uses `placeCard`.
  - The first open of a day runs `rollover` and shows `catchUp` (3.5).
- **Process note:** the 2.4 code was written before its tests, against the test-first rule. The tests were completed in the same part, with 100% statement coverage of `domain/advance`.

### 2026-12-02 — Part 2.3
- **Where:** `src/domain/recurrence/`, re-exported from `@domain/recurrence`. It is our own engine, not `rrule` (D-060), and needs no new dependency.
- **API:**
  - `nextOccurrence(rule, after, { inclusive })` returns `LocalDate | null`.
  - `occursOn(rule, date)` checks a single day.
  - `occurrencesBetween(rule, from, to)` lists both ends inclusive.
  - `defaultStart(rule, today)` gives the "Start on" default (WL 7.7.2.5).
  - `nthWeekdayOfMonth(...)` and `recurrenceSummary(rule)` (D-059).
  - All of them throw `RangeError` on an invalid rule, so check it with `recurrenceProblems` first.
- **Rules (D-058):** day 29/30/31 falls on the last day of shorter months; a missing 5th weekday skips the month; a yearly Feb 29 falls on Feb 28 in other years.
- **Model change:** `RecurrenceRule.weekStart?` (optional). When the card editor (3.2) builds a rule, set it from `Settings.weekStartsOn`.
- **Tests:** 52 new, plus one in the model. They cover a table per frequency, the end conditions, a rare pattern found decades away, a pattern that can never occur, the default start, the summaries, and a cross-check of 256 rules over 5 years against an independent day-by-day definition (about 0.5 s).
- **For 2.4:** recurring cards move to `nextOccurrence(rule, today)` after a skip or completion. Use `tabLayout(today, settings).tabFor(date)` to file the result.

### 2026-12-02 — Part 2.2
- **Where:** `src/domain/tabs/`, re-exported from `@domain/tabs`.
  - `dates.ts`: `LocalDate` arithmetic in UTC days, so daylight saving can't shift a day. Covers `addDays`, `addMonths` (the day is clamped to the month length), `daysBetween`, `weekdayOf`, `startOfWeek`, month bounds, `seasonOf` and `min`/`maxDate`. No new dependency.
  - `daysSeasons.ts`: the mode. Its header comment states the date rules.
  - `engine.ts`: works for any mode. `tabsForMode`, `findTab`, `tabForDate`, `dateRangeForTab`, and `tabLayout(today, settings)`, which computes the ranges once for filing many cards. `classic` and `broad` throw "not available yet" until Phase 10.
- **Rules (user decisions D-052 to D-056):**
  - There is no This week tab.
  - Day tabs roll over today … today+6. Past dates go to today's tab.
  - Next week is the rest of the next calendar week. Then This month (may be empty), then Next month.
  - Later dates, up to the end of the 11th month after today's month, go to a month tab if those are on, otherwise a season tab. Past that: Someday.
  - With month tabs on, season tabs get no dates. They hold cards filed there by hand.
  - `Settings.showMonthTabs` stays `false` by default.
- **Short names:** Sun…Sat, NxWk, ThisMo, NxMo, Jan…Dec, Spr, Sum, Fall, Win, Smdy, Arch.
- **Tests:** 75. They cover:
  - fixed tables for a normal week, year end, a next week that runs into next month, weeks starting Monday, a leap day, mid-winter, late fall, and daylight saving,
  - a property check that, for every day of 2027–2028 as "today" and four settings combinations, each of the next 400 days falls in exactly one tab, and `tabFor` agrees. It runs as one test per settings combination, about 0.4 s each locally with coverage, with a 15 s limit for slower CI runners (the 5 s default timed out once in CI).
- **For 2.4:** `tabLayout` covers dated cards only. Rules for cards filed by hand without a date, and for advancing tabs, belong to 2.4. Ask the D-052 questions first (see Open questions).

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
