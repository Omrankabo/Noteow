import assert from 'node:assert/strict'
import { whenIn } from '../src/lib/when.ts'
import { dateNew, editTask, tasksOf, todosOf, whenInNote } from '../src/lib/tasks.ts'
import { plan } from '../src/lib/remind.ts'
import { labelOf } from '../src/lib/links.ts'

const now = new Date(2026, 11, 19, 14, 30) // Saturday
const cases = {
  'Call Ali tomorrow 6am': '2026-12-20T06:00', 'tomorrow at 6:30 pm': '2026-12-20T18:30', 'Pay rent today': '2026-12-19', 'dinner tonight': '2026-12-19T20:00',
  'tonight at 9': '2026-12-19T21:00', 'meet Friday at 3': '2026-12-25T15:00', 'Saturday': '2026-12-26', 'next Monday 10:15': '2026-12-21T10:15', 'send it 5 p.m.': '2026-12-19T17:00',
  'call at 9am': '2026-12-20T09:00', 'in 2 hours': '2026-12-19T16:30', 'in 3 days': '2026-12-22', 'in a week': '2026-12-26', 'exam 5 January at 9': '2027-01-05T09:00', 'Dec 24th': '2026-12-24',
  'due 2027-02-01': '2027-02-01', 'tomorrow morning': '2026-12-20T09:00', 'day after tomorrow': '2026-12-21', '31 Feb': null, 'at 12pm': '2026-12-20T12:00', '12am tomorrow': '2026-12-20T00:00',
  'اتصل بأحمد غدًا الساعة 6 صباحًا': '2026-12-20T06:00', 'بكرة الساعة ٥ مساءً': '2026-12-20T17:00', 'اجتماع يوم الأحد': '2026-12-20', 'بعد غد': '2026-12-21', 'بعد ساعتين': '2026-12-19T16:30',
  'بعد ٣ أيام': '2026-12-22', 'الجمعة القادمة': '2026-12-25', '25 ديسمبر الساعة 10': '2026-12-25T10:00', 'الليلة': '2026-12-19T20:00', 'غدا مساء': '2026-12-20T18:00', 'الساعة 8:30 م': '2026-12-19T20:30', 'الأسبوع القادم': '2026-12-26',
  // Not dates.
  'Trusses: method of joints': null, 'Re-watch from 14:20': null, 'Buy 2 reams of A4': null, 'I may 3 times': null, 'حضّر الغداء': null, 'Sat down': null, 'market 3 ideas': null, 'decide 5 things': null, 'maybe 2': null, 'may 3 people come': null, 'on May 3': '2027-05-03', '3 March': '2027-03-03', 'Project P123': null, 'ورق للطابعة': null, 'March to the office': null, 'Read pages 10-12': null,
}
for (const [text, want] of Object.entries(cases)) assert.equal(whenIn(text, now), want, text)

const item = (body, p = {}) => ({ id: 'n', title: '', body, space: 'Work', tags: [], createdAt: '1', updatedAt: '1', ...p })
// Dates are added once, to new open lines only, and removing one is final.
let b = dateNew('', '- [ ] Call Ali tomorrow 6am\n- [x] Paid today\nsee you tomorrow\n- [ ] Read [[Friday plan]]\n- [ ] Trusses', now)
assert.equal(b, '- [ ] Call Ali tomorrow 6am @2026-12-20 06:00\n- [x] Paid today\nsee you tomorrow\n- [ ] Read [[Friday plan]]\n- [ ] Trusses')
assert.equal(dateNew(b, b, new Date(2027, 0, 1)), b)
assert.deepEqual(tasksOf(item(b))[0], { line: 0, text: 'Call Ali tomorrow 6am', done: false, due: '2026-12-20T06:00' })
assert.equal(labelOf(item(b)), 'Call Ali tomorrow 6am')
const off = editTask(b, 0, { due: null }); assert.equal(off.split('\n')[0], '- [ ] Call Ali tomorrow 6am'); assert.equal(dateNew(b, off, now), off)
assert.equal(editTask(b, 0, { done: true }).split('\n')[0], '- [x] Call Ali tomorrow 6am @2026-12-20 06:00')
assert.equal(editTask(b, 4, { due: '2026-12-22' }).split('\n')[4], '- [ ] Trusses @2026-12-22')
assert.equal(editTask(b, 2, { done: true }), b)
assert.equal(tasksOf(item('- [ ] mail me@2026-12-20'))[0].due, undefined)
assert.equal(whenInNote('Lunch with Sara\nFriday 1pm\n- [ ] book tomorrow', now), '2026-12-25T13:00')
assert.deepEqual(todosOf([item(b, { dueAt: '2026-12-19' }), item('- [ ] x', { deletedAt: '1' })]).map(t => t.key), ['n', 'n:0', 'n:1', 'n:3', 'n:4'])

// Reminders: timed ones alone, the rest together in the morning, nothing for finished work.
const day = { '2026-12-19': [{ text: 'A', meta: 'Work', at: '2026-12-19T18:00', goto: 'note/a' }, { text: 'B', meta: 'Work', at: '2026-12-19', goto: 'note/b' }, { text: 'C', meta: '', at: '2026-12-19', done: true, goto: 'note/c' }], '2026-12-20': ['D', 'E', 'F', 'G'].map(text => ({ text, meta: '', at: '2026-12-20', goto: 'x' })) }
const r = plan(d => day[d] ?? [], '2026-12-19', { on: true, lead: 10, morning: '09:00' })
assert.deepEqual(r.map(x => x.title), ['A', 'B', '4 things for today'])
assert.equal(r[0].at, new Date(2026, 11, 19, 17, 50).getTime()); assert.equal(r[0].body, '6:00 pm, Work'); assert.equal(r[2].body, 'D\nE\nF\nand 1 more')
assert.deepEqual(plan(d => day[d] ?? [], '2026-12-19', { on: false, lead: 0, morning: '' }), [])
console.log('tasks, dates and reminders OK')
