import assert from 'node:assert/strict'
import { addStage, moveStage, notesIn, place, progress, stageOf } from '../src/lib/projects.ts'

const S = ['a', 'b', 'c'].map(id => ({ id, name: id.toUpperCase() }))
const p = { id: 'p', createdAt: '1', title: 'P', goal: '', space: 'Work', stages: S }
let n = { id: 'n', type: 'note', title: 'N', body: '', space: 'Work', pinned: false, tags: [], createdAt: '1', updatedAt: '1' }
const apply = patch => { n = { ...n, ...patch } }

apply(place(n, p)); assert.equal(stageOf(n, p), 'a')
apply(place(n, p, 'b')); assert.equal(stageOf(n, p), 'b')
// Dropping on the last stage finishes it; unticking it elsewhere returns it to where it was.
apply(place(n, p, 'c')); assert.equal(n.done, true); assert.equal(stageOf(n, p), 'c')
apply({ done: false }); assert.equal(stageOf(n, p), 'b')
// Ticking on Today moves it to the last stage.
apply({ done: true }); assert.equal(stageOf(n, p), 'c'); assert.deepEqual(progress([n], p), { done: 1, all: 1 })
apply(place(n, p, 'a')); assert.equal(n.done, false)
// Stages can change under a note and it never disappears from the board.
apply(place(n, p, 'b'))
assert.equal(stageOf(n, { ...p, stages: [S[0], S[2]] }), 'a')
assert.equal(stageOf(n, { ...p, stages: [S[0], S[1]] }), 'a')
assert.equal(stageOf(n, { ...p, stages: [S[0], S[2], S[1]] }), 'c')
// Another project starts at its own first stage. Leaving keeps "done" only when there is a date to show it on.
const q = { ...p, id: 'q', stages: [{ id: 'x', name: 'X' }, { id: 'y', name: 'Y' }] }
assert.deepEqual(place(n, q), { project: { id: 'q', stage: 'x' } })
assert.deepEqual(place({ ...n, done: true }), { project: undefined, done: false })
assert.deepEqual(place({ ...n, done: true, dueAt: '2026-12-20' }), { project: undefined, done: true })
assert.deepEqual(notesIn([n, { ...n, id: 'm', dueAt: '2026-12-20' }, { ...n, id: 'd', deletedAt: '1' }], p).map(i => i.id), ['m', 'n'])
assert.deepEqual(addStage(S, { id: 'z', name: 'Z' }).map(s => s.id), ['a', 'b', 'z', 'c'])
assert.deepEqual(moveStage(S, 0, 1).map(s => s.id), ['b', 'a', 'c']); assert.equal(moveStage(S, 2, 1), S)
console.log('projects OK')
