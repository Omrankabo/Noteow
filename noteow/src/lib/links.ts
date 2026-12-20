import { normalize } from './normalize.ts'
import { stripDue } from './when.ts'
import type { Item } from './types'

// Links are plain text in a note: [[Note name]], or [[Note name|shown text]]. Obsidian reads the same form.
// A note's link name is its title, or its first line when it has no title. Two notes with one name
// get "Name" and "Name (2)", so a link always means exactly one note.
const LINK = /\[\[([^[\]\n|]+)(?:\|([^[\]\n]*))?\]\]/g

export const plain = (text: string) => text.replace(LINK, (_, name: string, shown?: string) => shown || name)
/** What to call a note that may have no title: its title, else the first line of its text. */
export const labelOf = (it: Pick<Item, 'title' | 'body' | 'images'>) => it.title.trim() || stripDue(plain(it.body.split('\n').find(l => l.trim())?.replace(/^- \[[ xX]\] /, '').trim() ?? '')) || (it.images?.length ? 'Picture' : 'Empty note')

export const cleanName = (s: string) => {
  const t = plain(s).replace(/[[\]|\n]/g, ' ').replace(/\s+/g, ' ').trim()
  return t.length <= 60 ? t : t.slice(0, 60).replace(/\s+\S*$/, '')
}
const nameOf = (it: Item) => (it.title.trim() || it.body.trim() ? cleanName(labelOf(it)) : '')
const key = (name: string) => normalize(name.replace(/\s+/g, ' ').trim())

export interface Index {
  /** The text to put between [[ and ]] for this note. Undefined when the note is empty. */
  ref(id: string): string | undefined
  /** The note a link means. May be a deleted one. */
  find(name: string): Item | undefined
  /** Live notes this note links to, and live notes that link to it. */
  out(id: string): Item[]
  into(id: string): Item[]
}

let last: { items: Item[]; index: Index } | undefined
export function indexOf(items: Item[]): Index {
  if (last?.items === items) return last.index
  // Oldest first, so a new note never takes a name that links already use. Deleted notes come last.
  const order = [...items].sort((a, b) => Number(!!a.deletedAt) - Number(!!b.deletedAt) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
  const refs = new Map<string, string>(), byKey = new Map<string, Item>()
  for (const it of order) {
    const name = nameOf(it); if (!name) continue
    let ref = name
    for (let n = 2; byKey.has(key(ref)); n++) ref = `${name} (${n})`
    refs.set(it.id, ref); byKey.set(key(ref), it)
  }
  const find = (name: string) => byKey.get(key(name))
  const out = new Map<string, Item[]>(), into = new Map<string, Item[]>()
  const push = (m: Map<string, Item[]>, k: string, v: Item) => { const l = m.get(k); if (!l) m.set(k, [v]); else if (!l.includes(v)) l.push(v) }
  for (const it of items) if (!it.deletedAt) for (const m of it.body.matchAll(LINK)) {
    const to = find(m[1])
    if (to && !to.deletedAt && to.id !== it.id) { push(out, it.id, to); push(into, to.id, it) }
  }
  const index: Index = { ref: id => refs.get(id), find, out: id => out.get(id) ?? [], into: id => into.get(id) ?? [] }
  last = { items, index }
  return index
}

/** Names changed between `before` and `after`. Returns the notes whose links must be rewritten so that
 *  every link still means the note it meant before. */
export function keepLinks(before: Item[], after: Item[]): Item[] {
  const changed = new Map<string, Item>()
  // Rewriting a link can change the first line, and so the name, of an untitled note. Hence the loop.
  for (let round = 0; round < 10; round++) {
    const was = indexOf(before), now = indexOf(after)
    let any = false
    const next = after.map(it => {
      if (!it.body.includes('[[')) return it
      const body = it.body.replace(LINK, (whole, name: string, shown?: string) => {
        const to = was.find(name), ref = to && now.ref(to.id)
        if (!to || !ref || now.find(name)?.id === to.id) return whole
        return shown === undefined ? `[[${ref}]]` : `[[${ref}|${shown}]]`
      })
      if (body === it.body) return it
      any = true
      const n = { ...it, body }; changed.set(n.id, n); return n
    })
    if (!any) break
    before = after; after = next
  }
  return [...changed.values()]
}

export type Part = { text: string } | { text: string; name: string; raw: string }
export function parts(text: string): Part[] {
  const out: Part[] = []; let at = 0
  for (const m of text.matchAll(LINK)) {
    if (m.index > at) out.push({ text: text.slice(at, m.index) })
    out.push({ text: m[2] || m[1], name: m[1], raw: m[0] }); at = m.index + m[0].length
  }
  if (at < text.length) out.push({ text: text.slice(at) })
  return out
}

/** Is the caret inside a link? `open` means it is still being typed. */
export function linkAt(text: string, pos: number): { start: number; query: string; open: boolean } | null {
  const m = /\[\[([^[\]\n]*)$/.exec(text.slice(0, pos)); if (!m) return null
  const rest = /^([^[\]\n]*)\]\]/.exec(text.slice(pos))
  return rest ? { start: m.index, query: (m[1] + rest[1]).split('|')[0], open: false } : { start: m.index, query: m[1], open: true }
}
