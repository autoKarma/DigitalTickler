# Tests: what covers what

This is the regression map (part 11.6a, D-189). It lists, for each wish-list item, the end-to-end specs that cover it. Every spec runs on the `phone` and `desktop` projects. Unit and integration tests (Vitest) sit next to the code they test, and the "Unit" column names their folder.

Run everything with `npm run check && npm run test:e2e` (see CLAUDE.md §10).

## The journeys

`e2e/journeys.spec.ts` walks across features and days the way the app is used. Each journey moves the clock on and reloads, as a person opening the app on a later day would. A failure here, with every feature spec green, points to a seam between features.

| Journey | What it walks through |
|---|---|
| A new household's first week | First run with the morning routine from the head start (unticking one item). Two cards written. Thursday: tick the routine, finish the rest at once, complete a card, skip a call to Next week. Friday: daily cards back, no catch-up. Friday goes by without the app. Saturday: catch-up for Friday, one card done, the rest left blank, and the metrics strip counts it. Sunday: the weekly review gives the call a skip. Then the backup goes to a fresh browser through the welcome screen: same table, same history, review already done. |
| A lived-in household | The household fixture, restored on a Monday. An overdue bill shows its "Due" tag and the catch-up banner; marking it done clears the banner. Routine done, weekly laundry done, the dentist call skipped to Wednesday by date. The kitchen zone's list becomes cards; the weekly one goes in Wednesday from the review. Tuesday: Monday's dog walk is left blank; what is and isn't on Today; the walk's metrics. Wednesday: the call and the zone card are back. |
| The household's box | The household fixture's Next week card, through a switch to Daily / Weekly / Monthly (it lands in Weekly) and back to Days + Seasons (Next week again). Today is unchanged. |

### The household fixture

`e2e/household.ts` builds a backup for Monday 7 December 2026: a morning routine of three cards, two daily cards (one in the evening area), a weekly recurring card, one-time cards (due today, overdue, in Next week), a project with a checklist, an idea in Someday, and a kitchen zone with three tasks and no cards yet. It includes a week of history, and every record has a fixed id and fixed times. It is built from a real export of the app at test time, so its settings and categories always match the current schema. It is restored in Settings like any backup. Screens drawn from it are the same on every run, which part 11.6b's visual baselines rely on.

Files a test writes for upload go through `plainPath` (`e2e/files.ts`). A file chosen from a folder whose name has a curly apostrophe or an emoji, as many test titles here do, reaches the page's file input empty-handed.

## Visual baselines

`e2e/visual.spec.ts` compares 14 key screens per project with baselines in `e2e/__screenshots__/<project>/` (D-190). They are made and checked on CI only, because its fonts differ from other machines. To accept a deliberate change, delete the screen's file, push, and commit the new one from the CI `screenshots` artifact.

## Wish list → tests

| Wish list | E2E specs | Unit |
|---|---|---|
| 1 Every kind of task | `cardEditor`, `cardTypes`, `ideas`, `projects`, `journeys` | `domain/model`, `domain/recurrence` |
| 2 Visual, mobile, fast | `visual` (baselines), `performance` (1,000-card box), `motion` (4× CPU), `pwa`, `shell`, `smoke`; budget and Lighthouse in CI | — |
| 3 Feels like index cards; the card box | `cardBox`, `motion`, `filing` | `features/cardBox` |
| 4 Three modes, crossover later | `smoke`, `shell` (first run), `broad`, `classic`, `modeSwitch`, `journeys` (box) | `domain/tabs` |
| 5 Card and tab colors, custom types | `settings`, `cardTypes`, `typeRow`, `styleguide` | `domain/model/category`, `features/settings` |
| 6 Tabs | `cardBox`, `filing`, `broad`, `classic` | `domain/tabs` |
| 7.1–7.2 Cards / Zones halves | `cardsZones` | `features/cardsZones` |
| 7.3–7.6 Title, type, layout, metrics, color | `cardEditor`, `typeRow`, `metrics` | `features/cardEditor`, `domain/metrics` |
| 7.7.1 Daily cards and routines | `routines`, `routineScreen`, `routineCards`, `routineMetrics`, `packs` | `features/routines`, `domain/packs` |
| 7.7.2 Recurring cards | `cardEditor`, `quickDates`, `pull` | `domain/recurrence` |
| 7.7.3 One-time cards, filing | `filing`, `quickDates` | `domain/advance` |
| 7.7.4 Ideas | `ideas`, `today` | `domain/model/details` |
| 7.7.5 Projects and subtasks | `projects`, `projectDone` | `features/projects` |
| 7.8–7.9 The pencil, finishing a card | `cardEditor`, `filing` | `features/cardEditor` |
| 7.10 Cards section | `cards`, `bulk` | `features/cards`, `domain/cards` |
| 7.11 Zones | `zones`, `zoneReview`, `packs`, `journeys` (household) | `domain/zones`, `features/zones` |
| 8.1 Today table | `today`, `areas`, `settings`, `journeys` | `features/today`, `state/selectors` |
| 8.2–8.3 Routine cards on Today | `routineCards`, `journeys` | `features/today` |
| 8.4–8.5 Tap halves, done pile | `today`, `finishedToday` | `features/today` |
| 8.6 Project celebration | `projectDone` | `features/projects` |
| 8.7 Skip and reschedule | `today`, `catchUp`, `journeys` | `domain/advance` |
| 8.8 Catch-up | `catchUp`, `routineCatchUp`, `journeys` | `domain/advance/catchUp` |
| 8.9 Weekly review | `review`, `journeys` | `domain/advance`, `features/review` |
| 8.10 Hard to start | `hardToStart` | `features/hardToStart` |
| SHE notes: routines, room lists, week plan | `packs`, `journeys` (first week) | `domain/packs` |
| Added 1: follow-up tasks | Phase 12 (D-191–D-194): the link and the chain (12.1), Follow up from the toast (12.2), the "↳ from" line and the chain in the editor (12.3) | `src/domain/advance/followUps.test.ts`, `src/data/schema.test.ts`, `src/data/backup.test.ts`, `src/state/followUps.test.ts`, `src/features/today/TodayFollowUp.test.tsx`, `src/features/cardEditor/CardEditorPage.test.tsx`, `src/features/today/TodayFollowUpLine.test.tsx`, `src/features/cardEditor/FollowUpChain.test.tsx`, `e2e/followUps.spec.ts` |
| Added 2: top, middle and bottom of Today | `areas`, `packs`, `journeys` | `domain/model/dayPart`, `features/today` |
| Added 3: Finished today sheet | `finishedToday` | `features/today` |
| Added 4: hard-to-start setting | `hardToStart`, `settings` | `features/settings` |
| Backup, restore, storage | `backup`, `journeys` (first week, every household) | `data/backup`, `state/backup` |
| Accessibility, keyboard | `a11y` | — |
| Editor's button row on one line (13.1, D-195) | `editorBar` | `features/cardEditor` |
| Swipe a toast away (13.2, D-196) | `toastSwipe` | `ui/Toast` |
| Typing in a long checklist stays quick (13.3, D-197) | `performance` | `features/cardEditor`, `ui/keyboard` |
| Scrolling Today over a routine (13.4, D-199) | `routineScroll` | — |
| Swiping between days: the day pager, finishing ahead, projects ahead (13.5, 13.6, D-200, D-201, D-202) | `dayPager` | `domain/advance/otherDay`, `features/today` |
