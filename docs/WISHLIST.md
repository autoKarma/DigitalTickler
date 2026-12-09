

# My digital index card brain dump wish list

1. A place to write down every task I have to do. Include daily, weekly, seasonal, yearly, projects  
2. Should be highly visual, mobile friendly, and lightening fast.  
3. It should feel like using index cards--card movement should be lightly animated, a visual of the whole card box should accurately reflect number if card, they color and placement, so the user feels like they are looking at a box of cards  
4. 3 main modes. User will choose one at startup, but can crossover later using card management   
   1. Days of the week plus seasons  
   2. Classic tickler, 1-31, plus months off the year  
   3. Broader: Daily, Weekly, Monthly  
5. 5 colors of cards (default, configurable), 3 colors of tab dividers (color of these categories should be configurable. The colors below are the defaults, and should be the pastel variant of the color):  
   1. Tabs for Days of the week: pink  
   2. Cards for daily tasks: also pink  
      1. Individual, discrete, one-step tasks that happen daily  
   3. Tabs for Future dates: blue  
   4. Cards for recurring tasks: also blue  
      1. For tasks that recur regularly, could be several times a week or several times a month, once a year, etc.  
   5. Cards for One-time tasks that could happen anytime: white  
   6. Cards for Ideas: yellow  
      1. Might want to do, but not committed.  
      2. Ideas are a holding tank for future projects  
   7. Cards for Projects: green  
      1. Projects committed to do, but no timeline yet  
      2. These will take more than 1 step to finish. “Green holds the plan”  
   8. Tab for archive: purple  
      1. Place for completed projects that may need to be repeated in the future   
   9. Can configure extra categories and assign its own color and default frequency  
6. Tabs in which cards get organized:  
   1. Each day of the week, Sun- Sat (Pink)  
   2. Next week (blue)  
   3. This month (blue)  
   4. Next month (blue)  
   5. Could have each month Jan-Dec (blue)  
   6. Each of the seasons (blue)  
   7. Someday (blue)  
7. Card creation workflow   
   1. Two creation workflows  
      1. Individual cards  
      2. Zones or groups   
   2. “Cards” area   
      1. Choose individual or groups   
      2. Screen should be divided in half with brief explanation and picture of an individual card on one side and a list of tasks turning into cards on the other   
   3. When a card is created, it must be given a title and be assigned a task type: daily, recurring, one time, project, or idea, or one of the custom categories chosen by the user. Default first card is white.  
   4. Card layout:   
      1. Top left corner: card category name  
      2. Top left corner, line 2: optional, zone or other grouping name  
      3. Top 3rd: center-justified, larger text, required for a card to be finished.   
      4. Middle 3rd: a space for notes or details that is blank by default. No lines or boxes should denote this space. It should look like a blank index card that's had things written on it. The details section should allow free text and checkbox lists.   
      5. The bottom quarter or fifth is reserved for completion metrics (more on that below)   
      6. Somewhere just off the card should be the selectable task types, as easily tappable sections/buttons  
   5. A quick and visual metrics section should appear at the bottom on the card showing how often the task is completed vs skipped. This section should be visually unintrusive. For daily and recurring tasks, I am thinking a small grid of squares that gets gently colored in each day showing if it was completed or skipped for a quick visual. Default color for completing the task should be slightly darker pink for daily tasks and a slightly darker blue for recurring tasks. Default color for skipping should be a light, unobtrusive gray. Plus, these should be shown as numbers, either a ratio “\# complete” over “\# of days tracked” or a percentage. These numbers should reset every month for daily tasks or tasks that recur multiple times a week, every year for weekly and monthly tasks, and only manually reset for things that happen less often than that. One time tasks are treated differently: they get a simple completed/skipped section showing the number of times a card was skipped. Again, small and unobtrusive. We're not trying to guilt people for not getting a card done, only provide feedback. All of these should be configurable by simply clicking/tapping on the metrics section. The presence of the metrics section, the colors used and reset interval should be a global configuration setting that can be overridden at the card level  
   6. The card should become the color that corresponds to the task type (configurable. Below are the defaults)  
   7. Choosing the task type should trigger the appropriate next step  
      1. For a Daily task:   
         1. the card should turn pink.   
         2. Appropriate metrics section appears  
         3. Details section may or may not be filled in  
         4. Should be an easy drag and drop way to move the card into an existing routine. Creating a new routine should also be a drag and drop option. Cards can only be dragged to a routine if they have a title. The user should be notified if they try to drop a card on the routine section without a title.  
         5. Dragging to a routine finishes the card. Alternatively, hitting enter at any time finishes the card, provided that it has a title.  
         6. The card now appears every day, either by itself or as part of a routine  
         7. Routine cards maintain individual metrics for the individual tasks on that card (perhaps those no appear to the right of each individual item), and also have routine-wide metrics, color coded to how much of the routine was completed.  
      2. For recurring tasks:   
         1. Card should turn blue  
         2. Appropriate metrics section appears  
         3. Details section may or may not be filled in.   
         4. Recurrence rules section should appear   
            1. Options similar to what are available in Google calendar  
         5. “Start on” day filled in by default based on next date that fits the user-selected recurrence schedule. User can override by clicking on start date and selecting something else.   
         6. Hitting enter at any time finishes the card, provided that it has a title and recurrence schedule selected.   
      3. One time tasks  
         1. Cards should turn white  
         2. Appropriate metrics section appears  
         3. Details section may or may not be filled in  
         4. Card may be dragged to appropriate Tab to finish, or a specific state may be selected and hit “File” button to auto file or in the right tab based on the date selected. If ever is but before a date is selected, the user should be notified.   
      4. Idea cards  
         1. Card should turn yellow  
         2. No metrics for this type  
         3. Details section may or may not be filled in. Details section should be able to contain free text and at least one checklist so a user can jot down specific tasks ideas.   
         4. No extra cards are created. These idea cards are simple brainstorming areas to capture ideas. Nothing has been committed to.  
         5. A card is finished by a user dragging it to any tab of their choosing or by hitting “File”. Idea cards are filled in the Someday tab by default.  
      5. Project cards:  
         1. Card should turn green  
         2. No metrics for this type  
         3. Details section may or may not be filled in. Details section should be able to contain free text and at least one checklist so a user can list specific tasks ideas.   
         4. Each subtask made in the details section of a project card automatically gets a one time card created for it. These cards should be created in miniature in real time and appear below the project card. The title of these cards should be “\[Project name\]: \[subtask name\]”. The user can drag that card to a specific tab at any time. When a one time task card is dropped, the folder it is on should be noted with some intuitive abbreviation next to the subtask on the project card. If a user prefers, a user can click/tap on the section of newly created one-time cards to see a zoomed in version of the cards, while the green project card becomes miniaturized at the top). Individual cards can be treated as one-time cards now, either being dragged to their selected tab, or a date selected the same way as for a regular one time card, with a ”file” button to finish the subtask‘s card creation. The selected tab for each subtask is still noted in the green project card. Suntask Cards can remain unfiled for now and will get auto filed with the project card until they have a date or tab assigned. They will travel with the project card until then. They can be viewed at any time as miniatures anytime the project card is selected. Once there are too many white project cards behind a green card, it should be viewed as a green card on top with a stack of white cards underneath.  
         5. To finish a project card’s creation, a user may drag it to the Tab of their choice, or the “File” button may be hit. If the File button is hit, the program suggests filing the card in the same tab as the first subtask.   
   8. When a card is finished being created, it should get a little pencil icon in the top right hand corner that a person can click / tap on an order to edit a card at any point in time that the card is visible in the future. This is where the Delete button should live.  
   9. When a card is finished either by dragging a daily card to a routine,  by clicking the “File” (think of a better word here), or by hitting Enter, by default a new card of the same type should appear (though the type can be changed straight away in the off-card selection section)  
   10. All tasks/cards should be able to be managed from a “Cards” section of the app. Here, regardless of what tab cards are currently in, a user should be able to sort cards by card type (daily, recurring, etc), as well as anything else you can think of to let the cards be easily manageable. This is where a user would do large scale rearranging or editing of cards.  
   11. To create cards by zone:  
       1. After choosing “zone or group”  
       2. Title of zone or group at top  
       3. Option to make this zone its own color  
       4. Show a blank page divided into columns:  
          1. Task  
          2. Frequency (daily, weekly, monthly)  
          3. Some indication if a card has already been created for this task, so the user can go back later and add to this list. It should be an easy way to keep track of all tasks from the same zone or group.  
          4. Create cards button at bottom  
       5. For every task that does not already have a card created, now create a new card, filling in all the parts named above--frequency, subtask group, title. Prefill the recurrence rules according to the Daily / weekly / monthly choice recorded on the zone page.   
       6. Present all created cards for the user's review, with the cards organized into sections showing where it will be filed by default (today, this week, this month). Each section should have a background screen color that is alternating slightly lighter and darker to show the division between sections. The today / this week / this month choices should have a toggle right next to them to instant say tomorrow/next week / next month so if the user is organizing things at 10:00 p.m. on a Saturday night, they don't all get slammed into this week and they start with a “skipped” on every tasks metrics. The tabs of the file system should be visible on the right hand side of the screen where a user can drag individual cards onto their desired tabs. All cards remaining on this presentation screen will get filed in the default location under which it's listed once the “File” button at the bottom is hit.  
8. Using the cards is obviously the main point of the app.   
   1. When opening the app, the default view should be the cards of today, laid out like index cards on a table. The number of cards visible at a time should be configurable, but let's set the default at 8\. A user should be able to scroll down to see any additional cards assigned to that day. The miniaturized index card box should be visible at the top left, so the user can change their view. The “this week” tab/ folder should also be a small icon at the top for easy review. The icon should show as empty if there's nothing in it, and should look like they are index cards in it if there are any.  
   2. Routine cards should be big enough that there is a checkbox for each item so they can be checked off in place, no zooming and required. Font size should be configurable. If a routine card has too many items to fit on the size of one card, it should be made into the size of a double card (double long or triple long as needed) so that all items are still visible at the same time. Add items are checked off of a routine card that is double or triple long, the completed items should be temporarily hidden, so that the card will show its uncompleted items at the top and shrink as items are completed so that it eventually comes down to the size of one regular task card. The routine card must stay of a size to fill up a whole number of card slots, so the cards can all line up nicely. Does that make sense?   
   3. There should also be a fast way on routine cards to mark everything as complete. Maybe a click/tap on the left hand side of the title portion?  
   4. Other cards should be big enough that tapping on the left half of the card indicates completing the card, whereas tapping on the right half of the card means you're skipping the card.   
   5. Completed cards should become miniaturized and the bottom left hand corner, so the user can see the satisfaction of all the things they've accomplished. A completed routine should show as a miniaturized pink card on top with miniaturized white cards underneath. An empty space should remain where the card was. After the first empty space appears, there should be a button/icon at the top to condense the card layout and eliminate the empty spaces. But I want the user to have the satisfaction of seeing that empty space for all the things they've completed, if they wanted. Having cards Auto condensed should be configurable.  
   6. When the last item on a project card is completed, there should be some manner of celebration, maybe confetti and a congratulations that briefly cover the screen. Then the user should be asked if they want to reschedule the project or archive it.  
   7. skipped cards should allow for immediate rescheduling. Daily items are simply moved to the next day, recurring items by default go to their next recurrence but double tapping/clicking the skip section allows a one-time rescheduling by the user. One-time tasks can be dragged to a new tab or a new date chosen. A user can put off rescheduling a specific time \-- these tasks stay miniaturized in the bottom right of the daily screen. If app is opened the next day, the first time it is opened, a user should have a chance to reschedule yesterday’s skipped tasks otherwise, they move to the “top” of the “this week” tab  
   8. If a task was neither completed nor skipped before the day lapses, then the next time the user opens the app, they should be allowed to update previous days, up to 1 week past. If more time than one week has elapsed, the daily and recurring tasks continue as usual, the metrics are simply skipped (not counted as misses, color boxes left blank), and any one-time tasks that were missed should be refiled in the “this week” tab by default, so the user can review them soon.  
   9. On a chosen day of the week (Sunday by default, but should be configurable), the “next week” and “this month” and the current season cards if any, should be reviewed for if they should get sorted into a different tab. If the coming week contains even part of next month or the next season, those cards should b  reviewed as well. I imagine all of the cards being laid out, grouped by section with their correspding tab miniaturized to the left, and the background of each section alternating slight darker and lighter. Each section is collapsible by tapping/clicking the mini tab at the left. Cards can be dragged and dropped to all available tabs on the right. If a card is left where it is, general time advancement logic applies:   
      1. this week stuff stays in this week, gets marked with a “skipped” in its metrics;   
      2. next week advances to this week   
      3. this month stays in this month unless it is the last week of the month in which case it moves to this week,   
      4. Next month advances to this month   
      5. All else stays the same   
   10. After every third time a recurring or one-time task is skipped or left in the “this week” folder after a weekly review, a pop up should appear saying, “this task looks hard to start. Want to break it into smaller tasks?” three options:   
       1. No, just skip  
       2. Yes, make it a project  
       3. Yes, make it a series of tasks.

# Notes to myself about how I might use it in the future.

So, consider what routines go with my different roles in life...

Include a ”delegate” tab  
Make family groups, assign roles to group members. Yams are assigned to a different person. Cards assigned to kids are accepted automatically, cards to partners, roommates, adults are presented for acceptance. Rejection regrets ownership to the originator of the card

# Notes from the Sidetracked Home Executive \--  the originator of the index card system in the 1970’s:

1. Get up before your household and get dressed all the way down to your shoes  
   1. A set routine to fight the “I have all day” syndrome  
2. Make your bed  
3. No soap opera watching \= eliminate your time wasters. Social media, youtube, etc.  
4. Create an activity list for every room in your home, a separate page for each room, listing every single thing that requires attention in that room. Then assign a frequency to those tasks (Daily, weekly, monthly)  
5. Can make daily, weekly, monthly cards for my kids...  
6. Make a basic week plan \-- when are you going to do housekeeping, grocery shopping, free day, etc. Can have a morning plan and an evening plan. Or, could make a basic week plan like you want to clean on which days, etc. Include what kinds of meals you want to cook those days (simple, elaborate, crockpot, etc)

# Added later (logged by Claude at the user's request)

1. **Follow-up tasks** (2026-12-04, D-116). A way to deal with completing a one-time task that also needs a follow-up. For example: I want to make a doctor appointment. I did my part and called, but had to leave a message. I need a new task to follow up on that, which is:
   1. easy to create,
   2. easy to schedule, and
   3. easy to see is linked to, or spawned from, the original task.
   4. Designed 2026-12-09 (D-191) and built in Phase 12 (D-192–D-194): Follow up beside Undo in the toast after finishing a one-time card; the editor opens on "Follow up: <title>", dated tomorrow, and any day can be chosen; the follow-up shows "↳ from <original>", and the editor lists the whole chain.

2. **Top, middle and bottom of the Today table** (2026-12-05, D-149). Divide the Today table into three areas: top, middle and bottom.
   1. The user can drag a card into any of the three areas.
   2. For a daily or recurring card, the app remembers the area the user chose and puts the card there by default the next time it comes up. Dragging it to another area updates that default every time.
   3. Condense doesn't change a card's area, and no extra blank space is needed to mark a break between the areas.
   4. One-time, idea, project and routine cards appear in the middle area by default (added 2026-12-05).
   5. A one-time card dragged to another area stays there for the rest of that day. The idea is to get the day organized the way the user wants to see it for the rest of the day.
   6. Why: when the user opens Today, the cards should be in the rough order the day's tasks need doing, so a card for right before bed isn't first on the table while a morning card is last and off the screen. The user is open to better ways of doing this.
   7. Designed 2026-12-08 (D-182), planned as part 11.4: the areas are Morning, Afternoon and Evening, renamable in Settings; each has a faint label at its first card and a faintly different table tone; a card stays where it is dropped inside its area, and newcomers go at the end; the folder menu and the editor offer the area without dragging.

3. **Bug: the Finished today sheet crashes the app** (2026-12-06, reported by the user; diagnosed by Claude). At the end of a day with an empty Today table, tapping the done pile crashed the app. After a reload, tapping the skipped pile gave a blank screen.
   1. **Cause:** the saved Today table keeps a copy of each finished card, for Put back. App updates migrate the cards in the database, but not these copies. Phase 7 (deployed on the afternoon of Dec 5) added `pauses` to cards. A daily card finished earlier that day, before the update, had a copy without `pauses`. Opening either pile draws both lists, and for each card the sheet works out where Put back would send it. For a daily card that reads `pauses`, which throws a TypeError. The app has no error boundary, so the whole screen goes blank. The table is saved, so a reload doesn't help, but the next day starts a clean table and the problem goes away.
   2. **Second risk, same cause (smaller than first thought):** Put back already keeps the current card's newer fields and only copies its placement from the saved copy. A copy missing one of those placement fields could still write it as empty.
   3. **Fixed 2026-12-06 (D-168), on the branch `hotfix-finished-sheet-crash`:** loading the table upgrades each saved copy with the defaults the migrations use, and drops copies it can't read (their cards stay on the piles, without Put back). A new error screen ("Something went wrong", with Reload and the error's message) replaces the blank page if any screen fails. Regression tests cover a table saved by an older version.

4. **A setting for the "hard to start" nudge** (2026-12-06, D-171; built in part 9.4). The number of skips before the nudge (WL 8.10) is asked should be configurable in Settings, and the user should be able to reach that setting quickly from the nudge itself.
