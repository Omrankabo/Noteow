import type { Item } from '../lib/types'
import { dayKey } from '../lib/dates'

// Sample content so a first run is not empty. Settings has a button to remove it.
export function seedItems(now = new Date()): Item[] {
  const day = (offset: number, time = '') => { const d = new Date(now); d.setDate(d.getDate() + offset); return dayKey(d) + time }
  const iso = (offset: number) => { const d = new Date(now); d.setDate(d.getDate() + offset); return d.toISOString() }
  const mk = (n: number, p: Omit<Item, 'id' | 'createdAt' | 'updatedAt' | 'tags'> & { tags?: string[]; created: number }): Item => ({
    id: `seed-${n}`, tags: [], ...p, createdAt: iso(p.created), updatedAt: iso(p.created),
  })
  return [
    mk(1, { type: 'task', title: 'Submit statics lab report', body: 'Lab 4. Add the error table before uploading. Check it against [[Statics midterm checklist]].', space: 'Studies', pinned: true, tags: ['statics'], dueAt: day(0, 'T18:00'), created: -2 }),
    mk(2, { type: 'task', title: 'Send revised quote', body: 'Drop mobilisation, add traffic control. Needed before the weekend. From [[Follow-up: west lot quote]].', space: 'Work', pinned: true, tags: ['quote'], dueAt: day(0, 'T16:30'), created: -1 }),
    mk(3, { type: 'task', title: 'Pick up printer paper', body: 'A4, two reams. The shop closes at 8.', space: 'Personal', pinned: true, dueAt: day(0, 'T19:30'), created: 0 }),
    mk(4, { type: 'checklist', title: 'Statics midterm checklist', body: '- [x] Free body diagrams\n- [x] Moments about a point\n- [ ] Trusses: method of joints\n- [ ] Friction problems', space: 'Studies', pinned: false, tags: ['statics', 'exam'], created: -8 }),
    mk(5, { type: 'note', title: 'قائمة المشتريات', body: 'ورق للطابعة\nقهوة\nشاحن للهاتف', space: 'Personal', pinned: false, created: -3 }),
    mk(6, { type: 'note', title: 'Follow-up: west lot quote', body: 'Site manager asked for two options. Send the cheaper one first and keep the full scope as option B.', space: 'Sales', pinned: false, tags: ['quote'], created: -6 }),
    mk(7, { type: 'note', title: 'Rust ownership, tutorial 3', body: 'Borrow checker: many & or one &mut, never both. Lifetimes: re-watch from 14:20. Used in [[Tutorial: Tauri commands]].', space: 'Studies', pinned: false, tags: ['rust'], created: -13 }),
    mk(8, { type: 'note', title: 'Tutorial: Tauri commands', body: 'invoke() from JS maps to a #[tauri::command] fn in Rust. Return Result so errors reach the UI.', space: 'Studies', pinned: false, tags: ['rust'], created: -24 }),
    mk(9, { type: 'note', title: 'Sheet naming convention', body: 'Project code, date, revision. Example: P123_2026-11-09_rev2. Use it for [[Send revised quote]].', space: 'Work', pinned: false, tags: ['standards'], created: -39 }),
  ]
}
