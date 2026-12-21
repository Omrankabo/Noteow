import { create } from 'zustand'
import type { Item, SpaceName } from '../lib/types'
import { storage } from './storage'
import { seedItems } from './seed'
import { keepLinks } from '../lib/links'
import { dateNew, editTask } from '../lib/tasks'
import { normalize } from '../lib/normalize'

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()))
const stamp = () => new Date().toISOString()

interface State {
  items: Item[]
  ready: boolean
  saveError?: string
  init(): Promise<void>
  lastDeleted?: Item
  add(p: Partial<Item> & { title: string }): Item
  update(id: string, patch: Partial<Item>): void
  remove(id: string): void
  /** Call when a note has a new name. `was` is the note as it was before. */
  relink(was: Item): void
  undoRemove(): void
  togglePin(id: string): void
  /** Tick or date a checklist line, or the whole note when `line` is left out. */
  setTodo(id: string, line: number | undefined, p: { done?: boolean; due?: string | null }): void
  /** Reads dates out of the tasks written since `before`. */
  dateTasks(id: string, before: string): void
  setSpace(id: string, space: SpaceName): void
  clearSamples(): void
  /** True while changes from another device are being put in, so they do not start a new sync. */
  receiving?: boolean
  receive(items: Item[]): void
  search(q: string): Item[]
}

export const useStore = create<State>((set, get) => {
  const fail = (e: unknown) => set({ saveError: String(e) })
  const commit = (items: Item[], changed: Item[], extra: Partial<State> = {}) => {
    set({ items, ...extra })
    storage.upsert(changed).then(() => get().saveError && set({ saveError: undefined })).catch(fail)
  }
  // Also rewrites links, so that each one still means the same note after names moved.
  const commitNames = (before: Item[], after: Item[], changed: Item[], extra: Partial<State> = {}) => {
    const map = new Map(changed.map(i => [i.id, i])), now = stamp()
    keepLinks(before, after).forEach(i => map.set(i.id, { ...i, updatedAt: now }))
    if (map.size) commit(after.map(i => map.get(i.id) ?? i), [...map.values()], extra)
  }
  return {
    items: [],
    ready: false,
    async init() {
      try {
        const { items, seeded } = await storage.load()
        if (seeded) return set({ items, ready: true })
        const seed = seedItems()
        await storage.upsert(seed); await storage.markSeeded()
        set({ items: seed, ready: true })
      } catch (e) { set({ ready: true, saveError: String(e) }) }
    },
    add(p) {
      const now = stamp()
      const item: Item = { id: uid(), type: 'note', body: '', space: 'Studies', pinned: false, tags: [], createdAt: now, updatedAt: now, ...p }
      commit([item, ...get().items], [item])
      return item
    },
    update(id, patch) {
      const next = { ...get().items.find(i => i.id === id)!, ...patch, updatedAt: stamp() }
      if (!next.id) return
      commit(get().items.map(i => (i.id === id ? next : i)), [next])
    },
    remove(id) {
      const it = get().items.find(i => i.id === id); if (!it) return
      const next = { ...it, deletedAt: stamp() }
      commitNames(get().items, get().items.map(i => (i.id === id ? next : i)), [next], { lastDeleted: it })
    },
    relink(was) {
      const items = get().items
      commitNames(items.map(i => (i.id === was.id ? { ...i, title: was.title, body: was.body } : i)), items, [])
    },
    undoRemove() {
      const it = get().items.find(i => i.id === get().lastDeleted?.id); if (!it) return
      const next: Item = { ...it, deletedAt: undefined }
      commitNames(get().items, get().items.map(i => (i.id === it.id ? next : i)), [next], { lastDeleted: undefined })
    },
    togglePin(id) { const it = get().items.find(i => i.id === id); if (it) get().update(id, { pinned: !it.pinned }) },
    setTodo(id, line, p) {
      const it = get().items.find(i => i.id === id); if (!it) return
      if (line !== undefined) return get().update(id, { body: editTask(it.body, line, p) })
      get().update(id, { ...(p.done !== undefined && { done: p.done }), ...(p.due !== undefined && (p.due ? { dueAt: p.due } : { dueAt: undefined, done: it.project ? it.done : false })) })
    },
    dateTasks(id, before) {
      const it = get().items.find(i => i.id === id), body = it && dateNew(before, it.body, new Date())
      if (it && body !== it.body) get().update(id, { body })
    },
    setSpace(id, space) { get().update(id, { space }) },
    clearSamples() {
      const ids = get().items.filter(i => i.id.startsWith('seed-')).map(i => i.id)
      const before = get().items, after = before.filter(i => !i.id.startsWith('seed-'))
      set({ items: after }); commitNames(before, after, [])
      storage.remove(ids).catch(fail)
    },
    receive(changed) {
      if (!changed.length) return
      const map = new Map(get().items.map(i => [i.id, i]))
      // Already saved by Rust. If you typed since, your newer text stays and goes out next round.
      changed.forEach(i => { if ((map.get(i.id)?.updatedAt ?? '') <= i.updatedAt) map.set(i.id, i) })
      set({ items: [...map.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), receiving: true })
      set({ receiving: false })
    },
    search(q) {
      const n = normalize(q.trim()); if (!n) return []
      return get().items.filter(i => !i.deletedAt && normalize(`${i.title} ${i.body} ${i.tags.join(' ')}`).includes(n)).slice(0, 8)
    },
  }
})

export const liveItems = (items: Item[]) => items.filter(i => !i.deletedAt)
