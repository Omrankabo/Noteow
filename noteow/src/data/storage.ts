import type { Item } from '../lib/types'

// The only place that knows where data lives. In the desktop app it is SQLite through Rust
// commands (src-tauri/src/db.rs). In a plain browser tab it is localStorage.
export interface StoredRecord { id: string; kind: string; json: string; updatedAt: string }
export interface Storage {
  load(): Promise<{ items: Item[]; seeded: boolean }>
  upsert(items: Item[]): Promise<void>
  remove(ids: string[]): Promise<void>
  markSeeded(): Promise<void>
  loadRecords(): Promise<StoredRecord[]>
  saveRecord(r: StoredRecord): Promise<void>
}

const ITEMS = 'noteow.v1', RECORDS = 'noteow.records.v1'
const read = <T,>(key: string): T[] => { try { return JSON.parse(localStorage.getItem(key) ?? '[]') as T[] } catch { return [] } }
// Read and write happen in one synchronous step, so quick successive saves cannot overwrite each other.
const merge = <T extends { id: string }>(key: string, changed: T[]) => {
  const map = new Map(read<T>(key).map(x => [x.id, x]))
  changed.forEach(x => map.set(x.id, x))
  localStorage.setItem(key, JSON.stringify([...map.values()]))
}
const localAdapter: Storage = {
  async load() { return { items: read<Item>(ITEMS), seeded: localStorage.getItem(ITEMS) !== null } },
  async upsert(changed) { merge(ITEMS, changed) },
  async remove(ids) { localStorage.setItem(ITEMS, JSON.stringify(read<Item>(ITEMS).filter(i => !ids.includes(i.id)))) },
  async markSeeded() { if (localStorage.getItem(ITEMS) === null) localStorage.setItem(ITEMS, '[]') },
  async loadRecords() { return read<StoredRecord>(RECORDS) },
  async saveRecord(r) { merge(RECORDS, [r]) },
}

const core = import('@tauri-apps/api/core')
const call = async <T,>(cmd: string, args?: Record<string, unknown>) => (await core).invoke<T>(cmd, args)
const tauriAdapter: Storage = {
  async load() {
    const [items, seeded] = await Promise.all([call<Item[]>('items_all'), call<string | null>('meta_get', { key: 'seeded' })])
    return { items, seeded: seeded === '1' }
  },
  upsert: items => call('items_upsert', { items }),
  remove: ids => call('items_remove', { ids }),
  markSeeded: () => call('meta_set', { key: 'seeded', value: '1' }),
  loadRecords: () => call('records_all'),
  saveRecord: record => call('record_upsert', { record }),
}

export const isDesktop = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
export const storage: Storage = isDesktop ? tauriAdapter : localAdapter
