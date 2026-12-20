import { labelOf, parts } from './links.ts'
import { DUE, dueMark, stripDue, whenIn } from './when.ts'
import type { Item, SpaceName } from './types'

// A task is a checklist line in a note. The line is the only copy: ticking or dating a task edits the note.
const LINE = /^- \[([ xX])\] (.*)$/
export interface Task { line: number; text: string; due?: string; done: boolean }

const cache = new WeakMap<Item, Task[]>()
export function tasksOf(it: Item): Task[] {
  let t = cache.get(it)
  if (!t) cache.set(it, t = !it.body.includes('- [') ? [] : it.body.split('\n').flatMap((l, line) => {
    const m = LINE.exec(l); if (!m) return []
    const d = DUE.exec(m[2]); return [{ line, text: stripDue(m[2]), done: m[1] !== ' ', due: d ? d[2] + (d[3] ? 'T' + d[3] : '') : undefined }]
  }))
  return t
}

export function editTask(body: string, line: number, p: { done?: boolean; due?: string | null }): string {
  return body.split('\n').map((l, i) => {
    const m = i === line ? LINE.exec(l) : null; if (!m) return l
    const text = p.due === undefined ? m[2] : [stripDue(m[2]), p.due && dueMark(p.due)].filter(Boolean).join(' ')
    return `- [${p.done === undefined ? m[1] : p.done ? 'x' : ' '}] ${text}`
  }).join('\n')
}

/** Adds the date to tasks you just wrote, like "Call Ali tomorrow 6am". Your words stay. Lines that were
 *  already in `before` are left alone, so a date you removed does not come back. */
export function dateNew(before: string, after: string, now: Date): string {
  const old = new Set(before.split('\n').map(l => stripDue(l.replace(LINE, '$2'))))
  return after.split('\n').map(l => {
    const m = LINE.exec(l)
    if (!m || m[1] !== ' ' || DUE.test(m[2]) || old.has(stripDue(m[2]))) return l
    const at = whenIn(words(m[2]), now); return at ? `${l.trimEnd()} ${dueMark(at)}` : l
  }).join('\n')
}
// The name of a linked note ("Friday plan") is not a date.
const words = (s: string) => parts(s).map(p => ('name' in p ? ' ' : p.text)).join('')
/** A date in the text itself, for the whole note. Checklist lines carry their own. */
export const whenInNote = (text: string, now: Date) => whenIn(words(text.split('\n').filter(l => !LINE.test(l)).join('\n')), now)

/** Anything you can tick: a dated note, or a checklist line. */
export interface Todo { key: string; item: Item; line?: number; text: string; from?: string; space: SpaceName; due?: string; done: boolean }
export const todosOf = (items: Item[]): Todo[] => items.filter(i => !i.deletedAt).flatMap(item => [
  ...(item.dueAt ? [{ key: item.id, item, text: labelOf(item), space: item.space, due: item.dueAt, done: !!item.done }] : []),
  ...tasksOf(item).map(t => ({ key: `${item.id}:${t.line}`, item, line: t.line, text: t.text || 'Empty task', from: labelOf(item), space: item.space, due: t.due, done: t.done })),
])
