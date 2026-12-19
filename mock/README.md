# Noteow Phase 0 mock

Static clickable mock. No backend, no saving: reload resets everything. All notes are sample data.

Run it from this folder:

```
python -m http.server 5173
```

Then open http://localhost:5173/index.html. Fonts load from Google Fonts, so the first load needs internet.

What clicks: Today (sticky stack, day sheet, timeline), Notes (sort, filter, grid/list, month groups, `···` menu), editor, Calendar, Corkboard, Tasks, Projects, Inbox triage, Settings (all tabs, Agents is a placeholder), quick capture (Ctrl+Space, hold-to-talk is simulated), search (Ctrl+K).

What is faked: voice transcription, sync, Drive, task extraction, link picker, tag editing, dates picker. These show a short message.
