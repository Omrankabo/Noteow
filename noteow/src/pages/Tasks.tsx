import { useState } from 'react'
import { useStore } from '../data/store'
import { live, useBiz } from '../data/business'
import { usePeople } from '../components/People'
import { contactLabel } from '../lib/business'
import { projectLabel } from '../lib/projects'
import { DuePicker, Modal } from '../components/form'
import { Check, Icon, colorOf, dirProps } from '../components/ui'
import { dueLabel } from '../lib/dates'
import { todayKey } from '../lib/hooks'
import { plain } from '../lib/links'
import { todosOf, type Todo } from '../lib/tasks'
import { SPACES } from '../lib/types'

type Say = (m: string, undo?: () => void) => void

/** A date that opens the picker, or a calendar icon when there is none. */
export function DueButton({ due, done, onClick }: { due?: string; done?: boolean; onClick: () => void }) {
  const today = todayKey(), late = !!due && !done && due.slice(0, 10) < today
  return <button type="button" className={`btn quiet ${late ? 'late' : ''}`} aria-label={due ? `Change date, ${dueLabel(due, today)}` : 'Set a date'} title={due ? 'Change date' : 'Set a date'} onClick={onClick}>{due ? dueLabel(due, today) : <Icon name="calendar" />}</button>
}

export function TodoRows({ list, go, say }: { list: Todo[]; go: (h: string) => void; say: Say }) {
  const set = useStore(s => s.setTodo), [dating, setDating] = useState<Todo | null>(null)
  const tick = (t: Todo) => { set(t.item.id, t.line, { done: !t.done }); say(`Done: "${plain(t.text).slice(0, 40)}".`, () => set(t.item.id, t.line, { done: t.done })) }
  return (
    <>
      <ul className="todos">{list.map(t => { const text = plain(t.text); return (
        <li key={t.key}><Check done={t.done} label={`Done: ${text}`} onChange={() => tick(t)} />
          <button className="todo" onClick={() => go('note/' + t.item.id)}><span {...dirProps(text)}>{text}</span><small><i className={`sw ${colorOf(t.space)}`} />{t.from && t.from !== text ? <bdi>{t.from}</bdi> : t.space}</small></button>
          <DueButton due={t.due} onClick={() => setDating(t)} /></li>) })}</ul>
      {dating && <Modal label="Set a date" onClose={() => setDating(null)}><div className="dating"><h2 {...dirProps(dating.text)}>{plain(dating.text)}</h2>
        <DuePicker value={dating.due} onChange={due => { set(dating.item.id, dating.line, { due: due ?? null }); setDating({ ...dating, due }) }} />
        <div className="row act"><button className="btn primary" onClick={() => setDating(null)}>Done</button></div></div></Modal>}
    </>
  )
}

export function Tasks({ go, say, capture }: { go: (h: string) => void; say: Say; capture: () => void }) {
  const items = useStore(s => s.items), today = todayKey(), [space, setSpace] = useState(''), [project, setProject] = useState(''), [who, setWho] = useState('')
  const all = todosOf(items).filter(t => !t.done), projects = live(useBiz(s => s.projects)).filter(p => all.some(t => t.item.project?.id === p.id)), people = usePeople()([...new Set(all.flatMap(t => t.item.people ?? []))])
  // A filter whose last task was just ticked disappears, and stops filtering.
  const inProject = projects.some(p => p.id === project) && project, forWho = people.some(c => c.id === who) && who
  const list = all.filter(t => (!space || t.space === space) && (!inProject || t.item.project?.id === inProject) && (!forWho || t.item.people?.includes(forWho)))
  const day = (t: Todo) => t.due?.slice(0, 10) ?? ''
  const byDate = (a: Todo, b: Todo) => a.due!.localeCompare(b.due!)
  const groups: [string, Todo[]][] = [
    ['Late', list.filter(t => t.due && day(t) < today).sort(byDate)],
    ['Today', list.filter(t => day(t) === today).sort(byDate)],
    ['Upcoming', list.filter(t => day(t) > today).sort(byDate)],
    ['No date', list.filter(t => !t.due).sort((a, b) => b.item.updatedAt.localeCompare(a.item.updatedAt) || a.line! - b.line!)],
  ]
  if (!all.length) return <div className="start"><h2>Nothing to do</h2><p>Checkbox lines from your notes collect here. Write "tomorrow 6am" in one and it gets that date.</p><button className="btn" onClick={capture}>Write a task</button></div>
  return (
    <div className="tasks">
      <div className="toolbar"><label className="inline">Space <select className="field" value={space} onChange={e => setSpace(e.target.value)}><option value="">All</option>{SPACES.map(s => <option key={s.name}>{s.name}</option>)}</select></label>
        {projects.length > 0 && <label className="inline">Project <select className="field" value={inProject || ''} onChange={e => setProject(e.target.value)}><option value="">All</option>{projects.map(p => <option key={p.id} value={p.id}>{projectLabel(p)}</option>)}</select></label>}
        {people.length > 0 && <label className="inline">Person <select className="field" value={forWho || ''} onChange={e => setWho(e.target.value)}><option value="">Everyone</option>{people.map(c => <option key={c.id} value={c.id}>{contactLabel(c)}</option>)}</select></label>}</div>
      {groups.filter(g => g[1].length).map(([label, l]) => <section key={label} aria-label={label}><h2>{label}</h2><TodoRows list={l} go={go} say={say} /></section>)}
      {!list.length && <p className="empty">No open tasks match that.</p>}
    </div>
  )
}
