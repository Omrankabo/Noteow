import { create } from 'zustand'
import type { Item } from '../lib/types'
import { useBiz } from './business'
import { isDesktop, type StoredRecord } from './storage'
import { useStore } from './store'

// Account and sync. The work happens in Rust (src-tauri/src/sync.rs); this decides when to run it.
const call = async <T,>(cmd: string, args?: Record<string, unknown>) => (await import('@tauri-apps/api/core')).invoke<T>(cmd, args)

interface Outcome { items: Item[]; records: StoredRecord[]; sent: number; tooLarge: number; imageError: string | null }
export interface Keys { projectId: string; apiKey: string; clientId: string; clientSecret: string }
interface Cloud {
  configured: boolean
  projectId?: string
  email?: string
  state: 'idle' | 'signing-in' | 'syncing' | 'offline' | 'error'
  problem?: string
  last?: number
  load(): Promise<void>
  setup(k: Keys): Promise<void>
  signIn(): Promise<void>
  cancel(): void
  signOut(): Promise<void>
  sync(): Promise<void>
}

export const useCloud = create<Cloud>((set, get) => ({
  configured: false, state: 'idle',
  async load() {
    const s = await call<{ configured: boolean; projectId: string | null; email: string | null }>('cloud_status')
    set({ configured: s.configured, projectId: s.projectId ?? undefined, email: s.email ?? undefined })
  },
  async setup(k) { await call('cloud_setup', { ...k }); set({ state: 'idle', problem: undefined, last: undefined }); await get().load() },
  async signIn() {
    set({ state: 'signing-in', problem: undefined })
    try { set({ email: await call<string>('cloud_sign_in'), state: 'idle' }); void get().sync() }
    catch (e) { set({ state: 'idle', problem: e === 'offline' ? 'No internet connection.' : e === 'signed_out' ? 'Google did not accept the sign-in. Try again.' : String(e) }) }
  },
  cancel() { void call('cloud_cancel') },
  async signOut() { await call('cloud_sign_out'); set({ email: undefined, state: 'idle', problem: undefined, last: undefined }) },
  async sync() {
    const { email, state } = get()
    if (!email || state === 'syncing' || state === 'signing-in') return
    set({ state: 'syncing' })
    try {
      const o = await call<Outcome>('cloud_sync')
      useStore.getState().receive(o.items)
      useBiz.getState().receive(o.records)
      const problem = o.tooLarge ? `${o.tooLarge} ${o.tooLarge === 1 ? 'note is' : 'notes are'} too long to sync and stay on this laptop.` : o.imageError && o.imageError !== 'offline' ? `Pictures are waiting: ${o.imageError}` : undefined
      set({ state: 'idle', problem, last: Date.now() })
    } catch (e) {
      if (e === 'offline') set({ state: 'offline', problem: undefined })
      else if (e === 'signed_out') set({ state: 'error', email: undefined, problem: 'Google signed you out. Sign in again to keep syncing.' })
      else set({ state: 'error', problem: String(e) })
    }
  },
}))

/** Sync on start, 3 s after the last change, on focus, and every 15 s while the window is visible. */
export function startSync(): () => void {
  if (!isDesktop) return () => {}
  const run = () => { if (document.visibilityState === 'visible') void useCloud.getState().sync() }
  let wait: ReturnType<typeof setTimeout> | undefined
  const soon = () => { clearTimeout(wait); wait = setTimeout(() => void useCloud.getState().sync(), 3000) }
  const offs = [
    useStore.subscribe((a, b) => { if (a.items !== b.items && !a.receiving) soon() }),
    useBiz.subscribe((a, b) => { if ((a.contacts !== b.contacts || a.deals !== b.deals || a.invoices !== b.invoices || a.projects !== b.projects || a.profile !== b.profile) && !a.receiving) soon() }),
  ]
  const tick = setInterval(run, 15_000)
  addEventListener('focus', run); addEventListener('online', run)
  void useCloud.getState().load().then(run)
  return () => { offs.forEach(f => f()); clearInterval(tick); clearTimeout(wait); removeEventListener('focus', run); removeEventListener('online', run) }
}
