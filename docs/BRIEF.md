# Noteow: product brief

Version 0.1, 2026-12-18. Planning only. Nothing is built yet.

## The problem

I write things down and never come back to them. My studies, checklists, tutorials, work and sales follow-ups are spread across several apps, and none of those apps turns a note into a next step.

## What Noteow is

A light desktop app (Windows first, Android later) for capturing anything in about two seconds: typed notes, voice notes, images, checklists. You link items to each other the way Obsidian does, and the app keeps pulling forgotten items back into today.

## Who it is for

One person, me. People I assign work to exist only as contacts in v1; they don't log in.

## Core ideas

1. **Everything is an item.** Note, voice, task, checklist, tutorial, project, person, event and image are all types of item. Every item can carry a space, tags, dates, links, a colour and a pin.
2. **Capture fast.** A global hotkey opens quick capture. Holding a key records a voice note, which is transcribed on the device. English and Arabic.
3. **Links are first class.** `[[wikilinks]]`, a backlinks panel, and a Corkboard view where linked items hang as polaroids joined by string.
4. **Grouping without filing.** Items group by month from their dates, and by topic from their space and tags.
5. **Notes turn into actions.** `- [ ]` lines and phrases like "tomorrow 6am" become dated tasks linked back to the note they came from.
6. **Forgotten items come back.** Each day the Today sheet shows 3 forgotten items and the inbox count. A weekly review empties the inbox.
7. **Agents come later.** Every action goes through one command layer. Settings has an "Agents (MCP)" page marked as not connected yet. The first connection will be a local agent.

## Spaces (v1 defaults)

Studies · Work · Personal · Sales. Each item belongs to one space and can have any number of free tags.

## Pages

| Page | Purpose |
|---|---|
| Today (home) | Pinned sticky stack with today's top tasks. Swiping up opens the day sheet: summary, timeline, inbox count, resurfaced items, a disabled "Send to agent" button |
| Quick capture | Small window over other apps: text, voice, pasted image |
| Notes | Grid or list. Sort by date, time, title or size. Filter by space, tag or month |
| Editor | Markdown, wikilinks, backlinks, attachments, transcript synced to the audio |
| Calendar | Month grid, plus a day timeline that folds empty hours away |
| Corkboard | Linked items shown as a pinned graph |
| Tasks | Today, Upcoming, and tasks from notes that are still open |
| Projects | Project list and a stage board. Stage templates are set per project. People are assigned as contacts |
| Contacts, Deals, Invoices | Business side: who you sell to, where each quote stands, and invoices you can print or save as PDF |
| Inbox / Review | Triage one item at a time |
| Search | Ctrl+K command palette, full text including transcripts |
| Settings | Account & sync · Storage · Voice · Appearance · Spaces, tags & stages · Reminders · Agents (MCP, placeholder) · Export · Shortcuts |

## Decisions so far

| # | Topic | Decision |
|---|---|---|
| 1 | Devices | Windows laptop now, Android later |
| 2 | Stack | Rust + Tauri 2 |
| 3 | UI | React + TypeScript |
| 4 | Users | Single user. Assignees are contacts |
| 6 | Offline | Must work fully offline |
| 7 | Drive / audio | Images go to a Noteow folder in Google Drive. Audio is deleted once you confirm the transcript |
| 8 | Export | Plain Markdown export that Obsidian can open |
| 9 | Import | None |
| 10 | Voice language | English and Arabic, sometimes mixed |
| 11 | Recording length | Short memos, under 5 minutes, in v1 |
| 12 | Hotkey | Push-to-talk from anywhere in Windows |
| 15 | Stages | Templates set per project |
| 16 | Sales | Built early (2026-12-19) as its own Business area: contacts, deals, invoices |
| 17 | Reminders | Desktop notifications in v1 |
| 18 | Calendar sync | Read-only, later |
| 19 | Resurfacing | 3 forgotten items a day plus a weekly review |
| 20 | Focus timer | Later |
| 21 | Look | Paper base, purple for links, green only for the "Now" line. Dark mode later |
| 22 | Name | Noteow |
| 23 | Agents | None connected yet. When one is, it runs locally. The page stays a placeholder |

## Not in v1

Shared editing with other people · calendar sync · focus timer · agent connection · Android · dark mode.
