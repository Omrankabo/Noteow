# Noteow

A desktop notes app that keeps notes, contacts, deals and invoices on one laptop, in English and Arabic. Tauri (Rust), React and SQLite.

```
cd noteow
npm install
npm run tauri dev
```

Tests: `cargo test --lib` in `noteow/src-tauri`, and `node db/check-schema.mjs`, `node db/check-business.mjs`, `node db/check-links.mjs`, `node db/check-tasks.mjs` and `node db/check-projects.mjs` in `noteow`.

What is built and what is next: [docs/STATUS.md](docs/STATUS.md). Turning on sync: [docs/GOOGLE-SETUP.md](docs/GOOGLE-SETUP.md).
