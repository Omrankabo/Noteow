# Noteow: design spec

Version 0.2, 2026-12-19. The code in `noteow/src/styles.css` is the source of truth for values.

## The idea

**A desk with two sides.** Notes are coloured paper. Business (contacts, deals, invoices) is plain sheets and violet. The interface around both stays quiet so the content carries the character.

The user's "Return Slip" logo and Today study are a reference for mood, palette and placement. We do not copy the study's layout.

## Structure

| Where | What |
|---|---|
| Left rail | Capture (always in the same place), then Today, Notes, Tasks, Projects, Calendar and Corkboard, then Spaces, then Business, then Settings |
| Top bar | Page name, Search, and one "New …" button on Contacts, Deals and Invoices |
| Today | Your day on the left (notes, deal next steps, invoices due). Pinned notes, forgotten notes and new captures on the right |

Anything with a date, from either side, lands on Today and Calendar. Unfinished items from earlier days carry over to today.

## Rules

- A pin means the note is pinned. A note's colour is its space. Violet means business, a selection or Capture.
- Handwriting only inside note content. Never on buttons, labels, navigation or invoices.
- Only the pinned stack is rotated. Grids and lists stay straight.
- No small uppercase labels above headings, no number decoration, no gradients used as glow.
- Hints live in button tooltips and in Settings, Shortcuts. Not in the interface.

## Links and Corkboard

A link in a note has a violet wash behind it; a link to a missing note has only a thin underline. Placing the cursor in a link offers to open it. On the Corkboard a small violet dot holds the string, because a pin already means "pinned to Today". Strings run behind the cards so they never cross text.

## Tasks

One row per task: checkbox, words, the note it came from, and its date on the right. No cards and no priority colours; only a late date is red. Business dates stay on Today and the Calendar, not on the Tasks page.

## Projects

Project cards are small sticky notes in the colour of their space, because they are notes. Deal cards stay plain sheets. Each stage has "Add a note" except the last. Cards are ordered by date, then by age. "Finish project" appears only when every note is finished.

## Colour

Desk `#eeece8`, rail `#e5e1de`, sheet `#faf8f4`, ink `#26212b`, secondary text `#5f5862`, violet `#62439a`, now line `#286547`, danger `#a83222`. Spaces: Studies `#fbe983`, Work `#f5c88a`, Personal `#bfe8a4`, Sales `#b3d8ee`.

## Type

IBM Plex Mono for the interface (Plex Sans Arabic for Arabic), Kalam for notes (Aref Ruqaa Ink for Arabic). Page title 26, section heading 15, interface 14, small 12. Nothing smaller than 12.

## Shape

- Corners: 4 px on controls and panels, 5 px on dialogs and menus, 2 to 3 px on paper, checkboxes and status tags.
- One button shape, 36 px high. Filled violet = Capture only. Filled dark = the page's main action. Outlined = everything else.
- Shadow only on things that lift: the pinned stack, hover, menus, dialogs, the invoice sheet.

## Capture

Text goes into the note body. The title is optional and hidden until asked for. Space and date (time optional) are in the form. Esc keeps the draft, Discard clears it. A note with no title is shown by its first line.

## Invoices

Drafts are editable beside a live preview. Once sent, the form locks until "Edit again". Numbers run INV-year-001 and are never reused. Printing shows the sheet only, with table headers repeated on each page.

## Accessibility

Body text at 4.5:1 or better, visible 2 px violet focus ring, native dialogs, labels on every field, reduced motion respected, text direction set per field for Arabic.
