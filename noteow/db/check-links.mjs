import assert from 'node:assert/strict'
import { indexOf, keepLinks, linkAt, parts, plain, labelOf } from '../src/lib/links.ts'
import { CARD, layout } from '../src/lib/board.ts'

const n = (id, title, body = '', more = {}) => ({ id, title, body, createdAt: id, updatedAt: id, tags: [], ...more })
const put = (items, it) => items.map(i => (i.id === it.id ? it : i))
const apply = (items, changed) => changed.reduce(put, items)
const edit = (items, id, p) => { const after = items.map(i => (i.id === id ? { ...i, ...p } : i)); return apply(after, keepLinks(items, after)) }
const body = (items, id) => items.find(i => i.id === id).body

// Renaming updates every link, keeps the shown text, and leaves other links alone.
let s = [n('1', 'Statics'), n('2', 'Plan', 'See [[statics]] and [[Statics|the course]], [[Rust]] too'), n('3', 'Rust'), n('4', '', '- [ ] read [[Statics]]')]
s = edit(s, '1', { title: 'Dynamics' })
assert.equal(body(s, '2'), 'See [[Dynamics]] and [[Dynamics|the course]], [[Rust]] too')
assert.equal(body(s, '4'), '- [ ] read [[Dynamics]]')
assert.deepEqual(indexOf(s).into('1').map(i => i.id), ['2', '4'])

// Two notes with one name stay apart, through renames both ways.
s = [n('1', 'Quote'), n('2', 'Quote'), n('3', 'x', '[[Quote]] [[Quote (2)]]')]
assert.deepEqual(indexOf(s).out('3').map(i => i.id), ['1', '2'])
s = edit(s, '1', { title: 'Old quote' })
assert.equal(body(s, '3'), '[[Old quote]] [[Quote]]')
s = edit(s, '1', { title: 'Quote' })
assert.equal(body(s, '3'), '[[Quote]] [[Quote (2)]]')

// Deleting one of two twins must not point its links at the other. Undo brings them back.
s = edit(s, '1', { deletedAt: 'x' })
assert.deepEqual(indexOf(s).out('3').map(i => i.id), ['2'])
assert.ok(indexOf(s).find(parts(body(s, '3'))[0].name).deletedAt)
s = edit(s, '1', { deletedAt: undefined })
assert.equal(body(s, '3'), '[[Quote]] [[Quote (2)]]')

// Arabic: marks and alef forms do not matter. An untitled note is named by its first line.
s = [n('1', 'قائمة المُشتريات'), n('2', '', 'اشتر من [[قائمه المشتريات]]\nغدا'), n('3', 'x', '[[اشتر من قائمه المشتريات]]')]
assert.equal(indexOf(s).find('قائمة المشتريات').id, '1')
assert.equal(indexOf(s).out('3')[0].id, '2')
// The rename changes note 2's first line, so its own name changes, and note 3 must follow.
s = edit(s, '1', { title: 'البقالة' })
assert.equal(body(s, '2'), 'اشتر من [[البقالة]]\nغدا')
assert.equal(body(s, '3'), '[[اشتر من البقالة]]')

// Emptying a note leaves links as they were; names never contain link characters; no crash on loops.
s = [n('1', 'A'), n('2', 'x', '[[A]]')]
assert.equal(body(edit(s, '1', { title: '' }), '2'), '[[A]]')
s = edit(s, '1', { title: 'A [draft] | v2' })
assert.equal(body(s, '2'), '[[A draft v2]]'); assert.equal(indexOf(s).out('2')[0].id, '1')
s = [n('1', '', '[[B]]'), n('2', 'B', '[[B]] [[B (2)]]')]
edit(s, '2', { title: '' })
assert.equal(indexOf([n('1', 'Me', '[[Me]]')]).out('1').length, 0)

assert.equal(plain('a [[B|c]] [[D]]'), 'a c D')
assert.equal(labelOf(n('1', '', 'See [[B]]')), 'See B')
assert.deepEqual(linkAt('go [[Sta', 8), { start: 3, query: 'Sta', open: true })
assert.deepEqual(linkAt('go [[Statics|x]] on', 7), { start: 3, query: 'Statics', open: false })
assert.equal(linkAt('go [[Statics]] on', 16), null)
assert.equal(linkAt('a [[b\nc', 7), null)

// Board: cards never overlap, every card has a place, same input gives the same picture.
const graphs = { pair: [2, [[0, 1]]], hub: [13, Array.from({ length: 12 }, (_, i) => [0, i + 1])], chain: [10, Array.from({ length: 9 }, (_, i) => [i, i + 1])], two: [5, [[0, 1], [1, 2], [3, 4]]], big: [90, Array.from({ length: 140 }, (_, i) => [i % 90, (i * 37 + 11) % 90]).filter(([a, b]) => a !== b)] }
for (const [name, [count, e]] of Object.entries(graphs)) {
  const ids = Array.from({ length: count }, (_, i) => 'n' + i), l = e.map(([a, b]) => ['n' + a, 'n' + b]), at = layout(ids, l, 1000), v = [...at.values()]
  assert.equal(v.length, count); assert.deepEqual(layout(ids, l, 1000), at)
  v.forEach((a, i) => { assert.ok(a.x >= 0 && a.y >= 0 && a.x + CARD.w <= 1001, `${name}: wider than the window`); v.slice(i + 1).forEach(b => assert.ok(Math.abs(a.x - b.x) >= CARD.w || Math.abs(a.y - b.y) >= CARD.h, `${name}: cards overlap`)) })
}
const many = Array.from({ length: 3000 }, (_, i) => n(String(i).padStart(5, '0'), 'Note ' + i, `text [[Note ${(i * 7) % 3000}]]`)), t = performance.now()
keepLinks(many, many.map((i, k) => (k === 5 ? { ...i, title: 'Renamed' } : i)))
const ms = performance.now() - t; assert.ok(ms < 1000, `${ms} ms`)
console.log(`links OK (rename across 3000 notes: ${Math.round(ms)} ms)`)
