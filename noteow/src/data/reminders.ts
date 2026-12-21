import { todayKey } from '../lib/hooks'
import { DEFAULT_PREFS, plan, type Prefs } from '../lib/remind'
import { agendaOf } from './agenda'
import { useBiz } from './business'
import { isDesktop } from './storage'
import { useStore } from './store'

// This works out what to remind you of. Rust (src-tauri/src/remind.rs) keeps the clock and shows it,
// because a hidden window's timers cannot be trusted.
const call = async <T,>(cmd: string, args?: Record<string, unknown>) => (await import('@tauri-apps/api/core')).invoke<T>(cmd, args)
const PREFS = 'reminders.prefs', KEEP = 'app.keep'

export async function loadPrefs(): Promise<Prefs> {
  try { return { ...DEFAULT_PREFS, ...JSON.parse((await call<string | null>('meta_get', { key: PREFS })) ?? '{}') } } catch { return DEFAULT_PREFS }
}
export async function savePrefs(p: Prefs) { await call('meta_set', { key: PREFS, value: JSON.stringify(p) }); await send() }
export const loadKeep = async () => (await call<string | null>('meta_get', { key: KEEP })) === '1'
export const saveKeep = (on: boolean) => call<void>('meta_set', { key: KEEP, value: on ? '1' : '0' })
export const testReminder = () => call<void>('reminder_test')

async function send() {
  const prefs = await loadPrefs(), { deals, invoices, projects } = useBiz.getState(), today = todayKey()
  await call('reminders_set', { list: plan(agendaOf(useStore.getState().items, deals, invoices, projects, today), today, prefs) })
}
export function startReminders(): () => void {
  if (!isDesktop) return () => {}
  let wait: ReturnType<typeof setTimeout> | undefined
  const soon = () => { clearTimeout(wait); wait = setTimeout(() => void send().catch(e => console.error('reminders', e)), 1000) }
  const offs = [useStore.subscribe((a, b) => { if (a.items !== b.items) soon() }), useBiz.subscribe((a, b) => { if (a.deals !== b.deals || a.invoices !== b.invoices || a.projects !== b.projects) soon() })]
  const tick = setInterval(soon, 30 * 60_000) // a new day moves unfinished things to today
  soon()
  return () => { offs.forEach(f => f()); clearInterval(tick); clearTimeout(wait) }
}
