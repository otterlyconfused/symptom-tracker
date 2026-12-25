# Symptom Tracker

A private symptom tracker that runs on iPhone as a Home Screen web app. It records symptoms alongside food, water, sleep and exercise, and shows graphs that help spot patterns.

**Status:** scaffold only. No features, screens or data format exist yet.

## Global rule: nothing personal or environment-specific in this repo

This repo is public. It must never contain anything about the user or the computer it is built on. This applies to code, comments, docs, sample data, images, file names, commit messages, pull requests and issues.

- **Keep out:** names, usernames, emails, health details, real entries or exports, device models, operating system versions, installed tools, local file paths, account details, and descriptions of the user or their preferences.
- **Put it in `notes/` instead.** That folder is gitignored. Read `notes/context.md` at the start of every session if it exists, and record new facts of this kind there, not here.
- `.claude/` is also gitignored, because it holds local settings.
- Make sample data obviously made up, and never base it on something the user told you.
- Before every commit, read the full staged diff and the commit message for anything on this list. Never use `git add -f` on an ignored file.
- If something slips through, tell the user plainly. A new commit doesn't remove it from the history.

## Working style

- Use plain language, and talk about what the app does, not how it is built.
- Make the technical decisions yourself. Ask only about design, wording, what to track and how it should behave, ideally one question at a time with a recommendation.
- Before building a new screen, describe it or show a quick mockup, then build it once it is approved.
- When something breaks, say what it means for the app and fix it.

## Git and publishing: you handle all of it

You have standing permission to commit and push to `main` in this repo. Don't ask, and don't use branches or pull requests unless there is a real reason to.

- Pushing to `main` publishes the app within a few minutes. Push only working, checked changes.
- Commit each finished change with a short, plain message. Pull before starting if the remote is ahead.
- Never add Claude or AI attribution to commits, pull requests or code: no `Co-Authored-By`, no "Generated with", no session links.
- After pushing, confirm the deployment succeeded (`gh api 'repos/{owner}/{repo}/pages/builds/latest'`), then say the update is ready: close the app fully and reopen it.
- Never force-push or rewrite history unless the user approves it, for example to remove private information. To undo something, make a new commit that reverts it.

## Technical setup

Plain HTML, CSS and JavaScript modules, with no build step, package manager or framework. GitHub Pages serves the repo root from `main`. To preview, serve the repo root with any static file server.

- `index.html`, `css/`, `js/`: the app
- `sw.js`: offline support. Add every new app file to `APP_FILES`, or it may be missing offline.
- `manifest.webmanifest`, `icons/`: Home Screen name and icon

Rules:

- Use relative URLs (`js/app.js`, not `/js/app.js`). The live app is in a subfolder.
- Libraries are fine when they save real work, such as charts. Save a copy in `vendor/`; never load from a CDN.
- Only Safari on current iOS matters, so use modern web features freely.

## App data

Entries exist only on the phone, in IndexedDB. There is no server copy, so losing data is the worst bug this app can have.

- Nothing personal leaves the phone: no analytics, trackers or outside requests.
- Once there are real entries, every IndexedDB schema change needs a version bump and a migration that keeps existing data. Never delete or recreate a store to fix a problem.
- Call `navigator.storage.persist()` when storage is first used.
- Build backup export and restore along with the first recording feature, before anyone relies on the app.
- Deleting the Home Screen icon deletes the data, and Safari's data is separate from the Home Screen app's. Never suggest removing and re-adding the app without a backup first.
- Don't change the live URL or rename the repo, because the data is tied to that address.
- Store timestamps in a way that keeps the local date and time of the entry, so travel and clock changes don't move entries to another day.

## iPhone limits

- Web apps can't read Apple Health. Sleep, exercise and so on are entered by hand.
- Reminders need push notifications sent from a server, which this app doesn't have. Suggest an iPhone Reminders alert instead.
- iOS may keep the old icon after an icon change until the app is re-added. Settle the icon before recording starts.

## Design basics

- Design for a phone held in one hand. Keep content clear of the screen cutout and home bar with `env(safe-area-inset-*)`.
- Logging must be quick and easy when someone feels unwell: few taps, large targets (at least 44px), little typing.
- Keep input text at 16px or larger, or iOS zooms in. Support light and dark mode, and readable contrast.
- Graphs show patterns, not causes. The app doesn't diagnose or give medical advice.

## Before you push

1. Open the app in a preview at phone size and use what you changed, in light and dark mode.
2. Check the browser console for errors.
3. If you touched storage, check that existing entries survive a reload and any migration.
4. If you added files, check that the app still opens offline.
5. Check the staged diff and commit message against the global rule above.

Keep this file up to date as decisions are made, including the status above.
