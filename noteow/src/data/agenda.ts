import type { Entry } from '../components/Timeline'
import { contactLabel, money, statusOf, totals, type Deal, type Invoice } from '../lib/business'
import { shortDate } from '../lib/dates'
import { todayKey } from '../lib/hooks'
import { plain } from '../lib/links'
import { projectLabel, type Project } from '../lib/projects'
import { todosOf } from '../lib/tasks'
import type { Item } from '../lib/types'
import { live, useBiz } from './business'
import { useStore } from './store'

export interface Dated { id: string; at: string; text: string; meta: string; space?: string; done?: boolean; late?: boolean; goto: string; todo?: { id: string; line?: number } }

/** Everything dated, from notes, their tasks, projects and the business side, in one list. */
export function agendaOf(items: Item[], deals: Deal[], invoices: Invoice[], projects: Project[], today: string): (day: string) => Dated[] {
  const all: Dated[] = [
    ...todosOf(items).filter(t => t.due).map(t => ({ id: t.key, at: t.due!, text: plain(t.text), meta: t.from && t.from !== plain(t.text) ? t.from : t.space as string, space: t.space as string, done: t.done, goto: 'note/' + t.item.id, todo: { id: t.item.id, line: t.line } })),
    ...live(projects).filter(p => p.due && !p.finishedAt).map(p => ({ id: p.id, at: p.due!, text: `${projectLabel(p)} is due`, meta: 'Project', space: p.space as string, goto: 'projects/' + p.id })),
    ...live(deals).filter(d => d.nextDate && d.stage !== 'Won' && d.stage !== 'Lost').map(d => ({ id: d.id, at: d.nextDate!, text: d.next || d.title, meta: `Deal: ${d.title}`, goto: 'deals/' + d.id })),
    ...live(invoices).filter(i => i.status === 'sent').map(i => ({ id: i.id, at: i.due, text: `${i.number} is due`, meta: `${contactLabel(i.billTo)}, ${money(totals(i).total, i.currency)}`, late: statusOf(i, today) === 'overdue', goto: 'invoices/' + i.id })),
  ]
  // Unfinished things from earlier days carry over to today, so they cannot be forgotten.
  return day => all.flatMap(e => {
    const on = e.at.slice(0, 10)
    if (on === day) return [e]
    return day === today && on < today && !e.done ? [{ ...e, at: today, late: true, meta: `${e.meta}, since ${shortDate(on)}` }] : []
  })
}

export function useAgenda(go: (h: string) => void): (day: string) => Entry[] {
  const items = useStore(s => s.items), setTodo = useStore(s => s.setTodo), { deals, invoices, projects } = useBiz()
  const get = agendaOf(items, deals, invoices, projects, todayKey())
  return day => get(day).map(({ goto, todo, ...e }) => ({ ...e, open: () => go(goto), toggle: todo && (() => setTodo(todo.id, todo.line, { done: !e.done })) }))
}
