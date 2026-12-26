# Symptom Tracker

A private symptom tracker that runs on iPhone as a Home Screen web app. It records symptoms alongside food, water, sleep and exercise, and shows graphs that help spot patterns.

**Status:** the home page shows a daily affirmation (`js/welcome.js`), always on one line, and, under it, the active symptoms (`js/active.js`), each with its latest rating and when it started. Logging a symptom makes it active, and it stays active until End is tapped, which opens a full-screen page (`js/editor.js`) for when it ended. Then it is historical. The list is hidden when nothing is active. The first time the app is opened each day, a small sea otter (`js/otter.js`) pops up in the bottom right corner of the home page, waves both paws twice and stops. He is only ever on the home page, is gone once it is left, and must never cover the list. Update, before End, opens the log sheet to add a rating at a new time; every rating is kept (`ratings`), and `rating` is the latest. Tapping an active symptom on Log Symptoms does the same instead of logging it twice. Historical Symptoms (`js/history.js`) lists every entry, newest first, with its worst rating. Tapping one opens the same full-screen page to change its start, end and ratings, or delete it. Intensity Over Time on that page starts closed, and opens a graph (`js/graph.js`) where tapping the line adds a dot (or tapping anywhere, if there is only one), dragging changes one and double-tapping deletes one. Nothing is stored until Save. Entries without the `active` field are historical. The menu opens Log Symptoms, Historical Symptoms, Journalling, My Data and Settings. On the home page it is a list, Menu, that drops down under the affirmation, starts closed and moves the active symptoms down. Every other page has the menu button in the corner, and there the menu slides in from the right. Settings (`js/settings.js`) changes how the whole app looks: text size, font, text thickness, background, text color and paint texture. Each choice applies as soon as it is tapped. The list of backgrounds starts closed. The colors are settled; don't add or change any without being asked. Text colors that are too hard to read on a background are hidden, apart from a few that were asked for (`also`). My Data lists Correlations, Graphs, Tables and Backup And Export. The back arrow on a page opened from Journalling or My Data returns there. Log Symptoms (`js/log.js`) works: it starts empty, on purpose, and the person adds every category and symptom. The Categories and Symptoms buttons open and close their lists, which start closed every time the page is opened. The newest is at the top of each list. Adding something opens the list it went into, scrolls to it and lights it up briefly. A symptom with a category is shown in that category, and Symptoms lists every symptom. Neither needs the other: a symptom's category is optional. Tapping a symptom's name opens the log sheet, with the rating list. In the log sheet, picking a number folds the other ratings away. Swiping down from the top of the sheet closes it (`js/swipe.js`), as Cancel does. Swiping anywhere else only scrolls. Don't open anything on top of the log sheet. Rename, Edit (only the category for now) and Delete are on the same line as the name, at the right edge, underlined. With large text they go under it. All three are faded (`text-muted`), so the names stand out. Rename and Edit open on the page, and a tap outside the box closes it, as it does for the adding box; don't add a pop-up menu to symptoms. Symptoms are rated 1 to 10, with each number tied to what the person could do, and to how hard it was to ignore (`js/ratings.js`). Both lines show for every symptom. Always show the words with the number. Backup And Export (`js/data.js`) has Backup, Export (a spreadsheet) and, under them, Restore From Backup. Tables (`js/tables.js`) shows the rating scale. Correlations (`js/correlations.js`) lists groups of two or more symptoms that keep happening within two hours of each other, from the past 30 days: at least 3 times, and at least half the times each symptom was logged. It is a plain list. The app finds the groups by itself; linking symptoms by hand and the earlier graphs were removed on purpose. When food, sleep and so on can be logged, include them there. Under that, when there are any, is a second list of groups on the same day, which counts what is noticed in the journal. It only shows what the journal adds, and always includes a symptom. Journalling (`js/journal.js`) offers New Note and Past Entries, each on its own page. New Note is a space to write in, straight onto the page, with a small, faded "Write An Entry" that goes away when tapped. Save shows once something is typed, and posts the note under it with its date and time, only until the page is left. Don't show earlier notes there. Past Entries lists every note, newest first, with its first two lines. An unsaved draft is kept in `localStorage`. With a note that was just posted or is open is what the app noticed in it (`js/notice.js`): the person's symptoms, a built-in list of common symptoms and the ways people describe them ("slept most of the day" is All-Day Tiredness), mood, sensory and cycle symptoms such as Mood Swings, Sensory Overload and PMS, anything that hurts by where it is, and everyday things, such as coffee, weather and poor sleep. A phrase that means the same as one of the person's symptoms goes under their own name for it. A headache and light sensitivity in one note become Migraine, which was asked for: it is a label, not a diagnosis, and taking it out brings the two back. It only matches words, on the phone, skips simple denials like "no headache", and never guesses a rating. When adding phrases, check that ordinary sentences still notice nothing. Tapping a noticed word leaves it out of that note, and tapping a note opens it to be read, changed or deleted. Graphs is a placeholder. When it is built, include the days a symptom was noticed in the journal. The data format is described in `js/db.js`.

## Global rule: nothing personal or environment-specific in this repo

This repo is public. It must never contain anything about the user or the computer it is built on. This applies to code, comments, docs, sample data, images, file names, commit messages, pull requests and issues.

- **Keep out:** names, usernames, emails, health details, real entries or exports, device models, operating system versions, installed tools, local file paths, account details, and descriptions of the user or their preferences.
- **Put it in `notes/` instead.** That folder is gitignored. Read `notes/context.md` at the start of every session if it exists, and record new facts of this kind there, not here.
- `.claude/` is also gitignored, because it holds local settings.
- Keep sample data in `notes/` only, never in the app's code, and load it into the preview with My Data > Backup And Export > Restore From Backup. Make it obviously made up, and never base it on something the user told you.
- Before every commit, read the full staged diff and the commit message for anything on this list. Never use `git add -f` on an ignored file.
- If something slips through, tell the user plainly. A new commit doesn't remove it from the history.

## Working style

- Use plain language, and talk about what the app does, not how it is built.
- Make the technical decisions yourself. Ask only about design, wording, what to track and how it should behave, ideally one question at a time with a recommendation.
- Before building a new screen, describe it or show a quick mockup, then build it once it is approved.
- When something breaks, say what it means for the app and fix it.

## Git and publishing: publish only when told to

**Never push unless the user explicitly tells you to publish.** Pushing to `main` publishes the app within a few minutes. Approving a design, or saying a change looks good, is not a request to publish. One request covers only what is ready at that moment, not later changes.

You have standing permission to commit to `main` locally. Don't ask, and don't use branches or pull requests unless there is a real reason to.

- Show changes in the local preview, and say they are not published yet.
- When told to publish, push only working, checked changes. All waiting commits go out together, so say what is included.
- Commit each finished change with a short, plain message. Pull before starting if the remote is ahead.
- After pushing, confirm the deployment succeeded (`gh api 'repos/{owner}/{repo}/pages/builds/latest'`), then say the update is ready: close the app fully and reopen it.
- Never force-push or rewrite history unless the user approves it, for example to remove private information. To undo something, make a new commit that reverts it.

## Technical setup

Plain HTML and JavaScript modules, styled with Tailwind CSS v4. There is no package manager or framework, and Node is not needed. The only build step is the CSS. GitHub Pages serves the repo root from `main` and builds nothing itself, so the generated CSS is committed. To preview, serve the repo root with any static file server.

- `index.html`, `css/`, `js/`: the app
- `css/tailwind.css`: Tailwind source, with the theme colors and custom utilities. Edit this one.
- `css/styles.css`: generated. Never edit it by hand.
- `scripts/build-css.sh`: builds the CSS. It downloads Tailwind into the gitignored `.tools/` folder the first time.
- `sw.js`: offline support. Add every new app file to `APP_FILES`, or it may be missing offline.
- `manifest.webmanifest`, `icons/`: Home Screen name and icon (the otter's face on the default blue)
- `images/otter.webp`: the otter on the home page: each step of his wave, and his head, which `js/otter.js` draws on top
- `vendor/open-sans/`: the font for all other text (`font-sans`, the default) in light, medium and bold, with its license
- `vendor/noto-serif/`: the Serif choice in Settings, in the same three thicknesses, with its license. Optima comes with the iPhone.
- `vendor/great-vibes/`: the calligraphy font (`font-script`), used only for the daily affirmation, with its license. The affirmation is an SVG in `index.html`, because its first letter has a hand-drawn swirl that only fits some letters (see `js/welcome.js`).

Rules:

- Run `scripts/build-css.sh` after changing any class name or `css/tailwind.css`, and commit the result. Without this, new styles silently don't appear.
- Write class names out in full in `index.html` or `js/`. Tailwind can't find names assembled from pieces, such as `bg-${color}-500`. If classes go anywhere else, add an `@source` line.
- Put shared colors in `@theme`. The app starts as dark Prussian blue with a wall paint texture, and looks the same in light and dark mode, so colors are single values, not `light-dark()` pairs. `js/settings.js` replaces them for other choices, so always use the theme colors, never a fixed one.
- Use relative URLs (`js/app.js`, not `/js/app.js`). The live app is in a subfolder.
- Libraries are fine when they save real work, such as charts. Save a copy in `vendor/`; never load from a CDN.
- Only Safari on current iOS matters, so use modern web features freely.
- Safari and Chrome differ, and a Chrome preview hides it. Check anything that moves or is measured in WebKit too. Two known cases: Safari doesn't slide a dialog as it closes, so close the menu and the log sheet with `slideShut` (`js/dom.js`), and its `getComputedTextLength()` leaves out word spacing.

## App data

Entries exist only on the phone, in IndexedDB. There is no server copy, so losing data is the worst bug this app can have.

- Nothing personal leaves the phone: no analytics, trackers or outside requests.
- Once there are real entries, every IndexedDB schema change needs a version bump and a migration that keeps existing data. Never delete or recreate a store to fix a problem.
- Call `navigator.storage.persist()` when storage is first used.
- Every new kind of data must be included in Backup and Restore From Backup (`STORES` in `js/db.js`, checks in `js/data.js`). Older backups must keep importing.
- Settings are kept in `localStorage`, by name, and are in backups. Restoring never replaces a look already chosen on the phone.
- Deleting the Home Screen icon deletes the data, and Safari's data is separate from the Home Screen app's. Never suggest removing and re-adding the app without a backup first.
- Don't change the live URL or rename the repo, because the data is tied to that address.
- Store timestamps in a way that keeps the local date and time of the entry, so travel and clock changes don't move entries to another day.

## iPhone limits

- Web apps can't read Apple Health. Sleep, exercise and so on are entered by hand.
- Reminders need push notifications sent from a server, which this app doesn't have. Suggest an iPhone Reminders alert instead.
- iOS may keep the old icon after an icon change until the app is re-added. Settle the icon before recording starts.

## Design basics

- The background never moves. Only the text scrolls, over it, on every page (`paint-behind`; pages in a dialog scroll inside it, so `bg-paint` already stays still there).
- Keep the whole app as simple and clean as possible. Show only what is needed at that moment, with few words, few options and no pop-ups on top of pop-ups. Before adding anything, look for something to leave out.
- Design for a phone held in one hand. Keep content clear of the screen cutout and home bar with `env(safe-area-inset-*)`.
- Logging must be quick and easy when someone feels unwell: few taps, large targets (at least 44px), little typing.
- Allow the phone's autocorrect, spell check and capitals wherever words are typed. Only dates and times turn autocorrect off.
- Keep input text at 16px or larger, or iOS zooms in. Keep contrast readable. The chosen look is the same in light and dark mode.
- All text (menus, buttons, labels, headings and entries) uses one font and thickness: Open Sans Light (300), unless Settings says otherwise. Don't set a font or weight on anything. Check new pages at the largest, boldest text too. The calligraphy font is only for the daily affirmation.
- Capitalize the first letter of every word in titles ("Add A Symptom"). For names the person typed, use the `capitalize` class and store the name as typed. The daily affirmation keeps its own capitals.
- No button shapes, bubbles, pills or circles. Everything tappable is plain text: actions are underlined, list items are plain rows, and anything that opens a list has a down arrow instead of an underline. Only typing spaces have a box, except the journal, which is written straight onto the page. Dates and times are faded, underlined text that is typed over, with no picker (`plain-field`, read by `js/when.js`). Keep the tap area at least 44px high.
- Graphs show patterns, not causes. The app doesn't diagnose or give medical advice.

## Before you push

1. Run `scripts/build-css.sh`, so the committed CSS is current.
2. Open the app in a preview at phone size and use what you changed, in light and dark mode.
3. Check the browser console for errors.
4. If you touched storage, check that existing entries survive a reload and any migration.
5. If you added files, check that the app still opens offline.
6. Check the staged diff and commit message against the global rule above.

Keep this file up to date as decisions are made, including the status above.
