import type { Entry } from '../components/Timeline'
import { labelOf } from '../components/ui'
import { contactLabel, money, statusOf, totals } from '../lib/business'
import { shortDate } from '../lib/dates'
import { todayKey } from '../lib/hooks'
import { live, useBiz } from './business'
import { useStore } from './store'

/** Everything dated, from notes and from the business side, in one list. */
export function useAgenda(go: (h: string) => void): (day: string) => Entry[] {
  const items = useStore(s => s.items), toggle = useStore(s => s.toggleDone), { deals, invoices } = useBiz()
  const today = todayKey()
  const all: Entry[] = [
    ...items.filter(i => i.dueAt && !i.deletedAt).map(i => ({ id: i.id, at: i.dueAt!, text: labelOf(i), meta: i.space as string, space: i.space as string, done: !!i.done, open: () => go('note/' + i.id), toggle: () => toggle(i.id) })),
    ...live(deals).filter(d => d.nextDate && d.stage !== 'Won' && d.stage !== 'Lost').map(d => ({ id: d.id, at: d.nextDate!, text: d.next || d.title, meta: `Deal: ${d.title}`, open: () => go('deals/' + d.id) })),
    ...live(invoices).filter(i => i.status === 'sent').map(i => ({ id: i.id, at: i.due, text: `${i.number} is due`, meta: `${contactLabel(i.billTo)}, ${money(totals(i).total, i.currency)}`, late: statusOf(i, today) === 'overdue', open: () => go('invoices/' + i.id) })),
  ]
  // Unfinished things from earlier days carry over to today, so they cannot be forgotten.
  return day => all.flatMap(e => {
    const on = e.at.slice(0, 10)
    if (on === day) return [e]
    return day === today && on < today && !e.done ? [{ ...e, at: today, late: true, meta: `${e.meta}, since ${shortDate(on)}` }] : []
  })
}
