# Status, 2026-12-19

| Phase | State |
|---|---|
| 0 Design system and mock | Done. `mock/` |
| 1 Local core | Done in the browser. `noteow/`: notes, tags, spaces, due dates, Today with day sheet, Notes grid/list by month, Calendar, editor with checklist lines, quick capture, search (English and Arabic), delete with undo, JSON backup |
| 1b Desktop shell | Done. Tauri 2 window, notes stored in SQLite (`%APPDATA%\com.noteow.app\noteow.db`), 5 Rust tests pass, fonts bundled so it works offline. Search still runs in memory in the UI; the Rust FTS search command exists and is tested but is not wired to the Ctrl+K box yet |
| 2 Voice | Program and model installed (whisper.cpp b5907, `ggml-small-q5_1.bin`, checksums verified). The exact command the app runs transcribed a text-to-speech test clip word for word. Settings, Voice lets you pick Base (default) or Small. On the same clip Base took 7.8 s and Small 26.5 s, both exact on clean English. **Small alone was below target:** about 14 s of encoder time per 30 s of audio on this CPU, 16 to 25 s per clip, peak memory 450 to 480 MB. Not yet tested: the real microphone, the hotkey, the on-screen controls, Arabic speech |
| 2b Redesign and Capture fix | Done. New logo and icons, new visual system (`DESIGN.md`), Capture writes to the note body with an optional title and a date |
| 2c Business | Done. Contacts, deals (drag between stages), invoices with print or save as PDF. Stored in the SQLite `record` table as JSON per row. Checked in the browser; PDF checked with headless Edge, not yet from inside the desktop window |
| 3 Sync and Drive | Code done, 23 Rust tests pass, 9 of them against a stand-in Google server (two laptops, offline edits, races, pictures). Key storage and pictures checked in the real desktop app. **Not yet run against real Google:** needs the keys from `GOOGLE-SETUP.md` |
| 4 Links | Done in the browser, not yet clicked through in the desktop window. `[[` picker in the editor and Capture, links and "Linked from" beside a note, Corkboard with draggable cards. Renaming a note rewrites every link to it |
| 5 Actions | Done. Checklist lines are tasks, dates are read from English and Arabic words, Tasks page, tasks in Today and Calendar, three forgotten notes a day, Windows reminders, icon near the clock. Reminders, catching up after sleep, closing to the clock icon and opening again were checked in the real desktop app. **Not yet checked:** clicking a notification, clicking the clock icon, and notifications from an installed build (the build folder has to borrow PowerShell's name). The weekly review from the brief is not built |
| 6 Projects | Done. Projects with their own stages, a board of notes, people assigned from Contacts, filters on Tasks, project due dates on Today, and "Start project" on a won deal. Sales fields were built in 2c. Checked in the browser. In the real desktop app, a database from the previous version was upgraded with all its rows intact. **Not yet checked:** dragging cards inside the desktop window |
| 7 and 8 | Not started |

Run the desktop app: `cd noteow; npm run tauri dev` (first build is slow). Browser only: `npm run dev -- --port 5174`. Rust tests: `cd noteow/src-tauri; cargo test --lib`. Schema + search check: `node db/check-schema.mjs`. Invoice maths: `node db/check-business.mjs`. Links and board: `node db/check-links.mjs`. Tasks, dates and reminders: `node db/check-tasks.mjs`. Projects: `node db/check-projects.mjs`.

`src/data/storage.ts` is the only file that knows where data lives: SQLite in the desktop app, localStorage in a plain browser tab. The two do not share data.

Not in Phase 1 yet: TipTap editor (a plain text box with links marked behind the text; Markdown stays exactly as typed), tag filter on the Notes page, Markdown export.

**Voice files, found 2026-12-19:** the Phase 2 downloads had landed in a private copy of `%APPDATA%` that only the Claude app sees, so voice was not set up in the app the user launches. Copied to the real `%APPDATA%\com.noteow.app\voice`. Anything placed under `%APPDATA%` for this app must be put there from the user's own terminal. `node db/where-is-my-data.mjs` (run from a normal terminal) shows the real state.
