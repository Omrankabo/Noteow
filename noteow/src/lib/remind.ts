import { addDays, time12 } from './dates.ts'

export interface Prefs { on: boolean; lead: number; morning: string } // minutes before; "HH:mm", or "" for no morning list
export const DEFAULT_PREFS: Prefs = { on: true, lead: 0, morning: '09:00' }
/** `at` is when to show it and `until` when the thing itself happens, in ms. `open` is the page a click leads to. */
export interface Reminder { key: string; at: number; until: number; title: string; body: string; open: string }
interface Dated { text: string; meta: string; at: string; done?: boolean; goto: string }

/** Timed things get their own reminder. Things with only a day share one list in the morning. */
export function plan(agenda: (day: string) => Dated[], today: string, p: Prefs): Reminder[] {
  if (!p.on) return []
  const out: Reminder[] = [], ms = (s: string) => new Date(s).getTime()
  for (let n = 0; n <= 30; n++) {
    const day = addDays(today, n), open = agenda(day).filter(e => !e.done)
    for (const e of open) if (e.at.length > 10) { const until = ms(e.at); out.push({ key: `${e.goto}|${e.text}|${e.at}`, at: until - p.lead * 60_000, until, title: e.text, body: `${time12(e.at)}, ${e.meta}`, open: e.goto }) }
    const loose = open.filter(e => e.at.length <= 10)
    if (n <= 7 && p.morning && loose.length) { const at = ms(`${day}T${p.morning}`); out.push({ key: `day|${day}`, at, until: at, title: loose.length === 1 ? loose[0].text : `${loose.length} things for today`, body: loose.length === 1 ? loose[0].meta : loose.slice(0, 3).map(e => e.text).join('\n') + (loose.length > 3 ? `\nand ${loose.length - 3} more` : ''), open: 'today' }) }
  }
  return out
}
