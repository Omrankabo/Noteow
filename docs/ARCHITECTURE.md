# Noteow: architecture plan

Version 0.1, 2026-12-18.

## Target machine

HP Laptop 15-dw3xxx · Intel i5-1135G7 (4 cores, 8 threads) · 8 GB RAM (7.75 usable) · NVIDIA MX450 2 GB + Iris Xe · about 100 GB free disk. Another heavy app is usually running at the same time.

**Budgets**
- Idle RAM: 150 MB or less, voice model not loaded.
- While transcribing: 800 MB or less extra. The model unloads after 5 minutes without use.
- Cold start: under 1.5 s. Quick capture window: under 200 ms.

## Overview

```
┌──────────────────── Tauri 2 app ────────────────────┐
│ UI: React + TypeScript + Vite                        │
│   TipTap editor (saves Markdown) · calendar ·        │
│   corkboard                                          │
│              │ Tauri commands = one command layer     │
│ Rust core                                            │
│   db      SQLite + FTS5 (the source of truth)        │
│   voice   cpal mic → Silero VAD → whisper-rs         │
│   sync    Firestore + Drive over REST (drive.file)   │
│   remind  notifications + tray + global hotkey       │
│   mcp     placeholder, not compiled into v1          │
└──────────────────────────────────────────────────────┘
        │ sync                         │ files
   Firestore                      Google Drive /Noteow/
```

## Why these choices

- **Tauri instead of Electron.** It uses the WebView2 that Windows already has, so it idles around 100–150 MB where Electron needs 400 MB or more. Tauri 2 also builds for Android, so the phone app comes from the same code.
- **Local SQLite is the truth; Firestore only syncs.** Search, backlinks and the calendar answer instantly and work offline. Firestore has no full-text search.
- **Google Drive for images.** Firebase Storage now needs the paid Blaze plan, and you already pay for Drive. The `drive.file` scope only lets Noteow see the files it created itself.
- **Firestore free tier.** For one person, 50k reads and 20k writes a day is plenty.

## Voice (English + Arabic)

Parakeet V3, Handy's default model, doesn't support Arabic, so Noteow uses **Whisper** through `whisper-rs` (whisper.cpp).

| Setting | Model | Runs on | Approx. size | Use |
|---|---|---|---|---|
| Default | Whisper small, q5 quantized | CPU | ~190 MB | Everyday memos |
| Better | Whisper large-v3-turbo, q5 | MX450 via Vulkan | ~550 MB VRAM | Arabic and mixed speech |

- Whisper detects one language per segment. When you switch languages mid-sentence it can transliterate or translate. Each recording gets a language switch: **Auto / EN / AR**.
- Pipeline: hold hotkey → record with cpal → trim silence with Silero VAD → transcribe → show the transcript to confirm → save a voice item.
- Audio is deleted after you confirm the transcript and is never uploaded. Only the text syncs.
- **Change:** transcription runs the prebuilt whisper.cpp command-line program (`whisper-cli.exe`) as a separate process, not the `whisper-rs` crate, because `whisper-rs` needs CMake and LLVM to compile. The model is loaded per recording and freed straight after, which keeps idle memory low. Each transcription pays the model load time; if that is too slow we revisit.
- Handy (MIT licence) is the reference for the recorder, the VAD and model loading. We reuse its approach, not its UI.

## Data model

```
Item     id, type, title, body_md, space_id, tags[], color, pinned,
         created_at, updated_at, due_at, remind_at, status,
         project {id, stage}, people[] (contact ids), attachments[],
         source (text|voice), transcript, lang, deleted_at
Link     id, from_id, to_id, kind (wikilink|derived_task|manual)
Space    id, name, color
Tag      id, name
Attach   id, item_id, drive_file_id, mime, local_cache_path
Record   id, kind (contact|deal|invoice|project|profile), json, updated_at
```

- `type` is one of: note, voice, task, checklist, tutorial, project, person, event, image.
- A task inside a note is not a separate row. It is the note's `- [ ]` line (see Tasks and reminders).
- Month grouping is a query on dates. No month folders are stored.

## Sync

Built in Rust (`src-tauri/src/google.rs`, `sync.rs`, `cloud.rs`) over Google's REST APIs. No Firebase JS SDK, to save memory.

- One collection: `users/{uid}/rows/{id}` with `kind`, `data` (the row as JSON), `updated_at`, and `synced_at` set by the server.
- SQLite is written first. A row is unsent when it differs from `sync_state.base`, the version both sides last agreed on.
- Conflicts merge three ways, field by field. If both sides changed the same field, the newer edit wins. Invoices are never mixed: the newer whole invoice wins.
- Saves carry the version they were based on, so a race with another device is refused and merged again instead of overwriting.
- Runs 3 s after a change, on focus, and every 15 s while the window is visible.
- Deletes sync as `deleted_at`. They are not purged yet.
- Not synced: the sample notes, voice settings, and any single note over 900 KB.

Pictures are files in `%APPDATA%\com.noteow.app\images`, copied to a `Noteow` folder in Drive and downloaded on other devices when first shown. Removing a picture from a note leaves the Drive file in place.

## Sign-in

System browser, PKCE, loopback redirect, scopes `openid email drive.file`. The Google ID token is exchanged for a Firebase one. Refresh tokens and the client secret are kept in Windows Credential Manager. Setup: `GOOGLE-SETUP.md`.

## Links

`src/lib/links.ts`. A link is plain text, `[[Note name]]` or `[[Note name|shown text]]`, so Obsidian can read it and it syncs with the note.

- A note's link name is its title, or its first line when it has none. Two notes with one name become `Name` and `Name (2)`, oldest first.
- One rule covers renames, deletes and undo: after names change, every link must still mean the same note. `keepLinks` rewrites the ones that would not. The editor calls it when you leave the title or text, not at every letter.
- Links and backlinks are worked out in memory from the text. The `link` table in the schema is not used yet.
- Known limit: if a note is renamed on one device while another, offline, adds a link to the old name, that link shows as missing after both sync.

The Corkboard (`src/lib/board.ts`) shows linked notes only. Positions you drag are kept on that device and do not sync.

## Tasks and reminders

- **The checklist line is the only copy of a task.** `src/lib/tasks.ts` reads tasks out of the note text, and ticking or dating one edits that line. Nothing can get out of step, and tasks sync with their note.
- **A date is plain text at the end of the line:** `- [ ] Call Ali tomorrow 6am @2026-12-20 06:00`. Lists, cards and link names show it as a date.
- `src/lib/when.ts` reads dates in English and Arabic. It runs when you leave the text, on lines that are new or changed, so a date you remove stays removed. Numeric dates such as 5/6 are skipped, because day and month order is ambiguous. For ordinary text Capture only offers the date as a button.
- `src/data/agenda.ts` is the one list of everything dated. Today, Calendar and reminders all read it.
- **Reminders:** the interface sends the plan for the next 30 days to Rust whenever something changes. `src-tauri/src/remind.rs` checks it every 5 seconds. Shown reminders are recorded in `meta`, so none repeats after a restart. Ones missed during sleep or while closed arrive late, up to 12 hours. More than three at once become one notification.
- Reminders need Noteow to be running. "Keep running when I close the window" is off by default. Only one copy runs at a time.

## Projects

- A project is a `record`, like a deal. It holds its name, space, goal, due date and its own list of stages. Templates only fill that list in when the project is made.
- A card is a note. The note stores `project: {id, stage}`, so there is no second copy. The two sync as one value, so a note can never end up with one project's id and another's stage.
- **The last stage means finished**, and it is the same fact as the note being ticked (`src/lib/projects.ts`). The stage a note came from is kept, so unticking returns it there. A note whose stage was removed shows in the first one.
- People are contact ids on the note. There is no separate list of people.
- Cards move with pointer events (`src/components/useCardDrag.ts`). The browser's own drag and drop does not reach the page in Tauri's Windows window.
- Adding the new record kind means copying the `record` table once, inside one transaction. It is tested against `db/schema-before-projects.sql`.

## Search

SQLite FTS5 over title, body and transcript. SQLite's tokenizer does not strip Arabic marks, so the app normalises text itself (`src/lib/normalize.ts`: removes tashkeel and tatweel, folds alef/yaa/taa-marbuta) before writing to the `item_search` table, and normalises the query the same way. Tested in `db/check-schema.mjs`. Known limit: a prefix attached to a word (such as و before قهوة) is a different token, so searching قهوة will not find وقهوة.

## Agent placeholder (MCP)

- Every UI action calls a named command: `item.create`, `item.search`, `task.list`, `day.summary`, and so on.
- Later, a local MCP server (stdio) will expose the same commands as tools. Nothing new has to be designed then.
- v1 ships only the Settings page and the disabled "Send to agent" button.

## Project layout

```
noteow/
  app/                      React UI
    ui/                     design system: tokens, Sticky, Polaroid, Pin, Tape, String, Chip, Timeline
    features/today/
    features/notes/
    features/editor/
    features/voice/
    features/calendar/
    features/corkboard/
    features/tasks/
    features/projects/
    features/settings/
    lib/commands.ts         typed wrappers for Tauri commands
    lib/sync/               Firestore sync queue
  src-tauri/
    src/db/                 schema, migrations, FTS
    src/voice/              capture, VAD, whisper
    src/drive/
    src/remind/
    src/commands/           the single command layer
    src/mcp/                placeholder
  docs/
```

**Main packages:** `@tauri-apps/api`, `@tiptap/react` + markdown extension, `firebase`, `chrono-node` (dates like "tomorrow 6am"), `@dnd-kit/core`, `zustand`. Rust crates: `tauri`, `rusqlite` (bundled, FTS5), `whisper-rs`, `cpal`, `keyring`, `reqwest`, `serde`, `tokio`.

## Build phases

| Phase | Delivers | Done when |
|---|---|---|
| 0 | Design system and a static clickable mock | All pages are clickable with fake data |
| 1 | Local core: notes, tags, spaces, dates, Today, Notes grid/list, mini calendar | 200 notes stay fast and use under 150 MB |
| 2 | Voice: hotkey, Whisper, language switch | A 1-minute Arabic memo transcribes in under 20 s |
| 3 | Sync: sign-in, Firestore, Drive images | An edit on one device appears on a second within 5 s |
| 4 | Links: wikilinks, backlinks, Corkboard | Renaming an item updates every link to it |
| 5 | Actions: task extraction, day sheet, timeline, reminders, resurfacing | A note's open tasks show up in Today |
| 6 | Projects, stages, people, sales fields | |
| 7 | Local MCP server switched on | |
| 8 | Android build | |
