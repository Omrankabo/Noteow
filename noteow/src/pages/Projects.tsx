import { useState } from 'react'
import { live, uid, useBiz } from '../data/business'
import { liveItems, useStore } from '../data/store'
import { Field, Modal, SpacePicker } from '../components/form'
import { usePeople } from '../components/People'
import { useCardDrag } from '../components/useCardDrag'
import { Icon, colorOf, dirProps } from '../components/ui'
import { contactLabel } from '../lib/business'
import { dueLabel } from '../lib/dates'
import { todayKey } from '../lib/hooks'
import { labelOf } from '../lib/links'
import { TEMPLATES, addStage, moveStage, notesIn, place, progress, progressLabel, projectLabel, stageOf, type Project } from '../lib/projects'
import { tasksOf } from '../lib/tasks'
import type { SpaceName } from '../lib/types'

type Go = (h: string) => void
type Say = (m: string, undo?: () => void) => void
const stagesFrom = (names: readonly string[]) => names.map(name => ({ id: uid(), name }))
export const newProject = (p: Partial<Project> & { title: string }, stages: readonly string[] = TEMPLATES.Simple): Project => ({ id: uid(), createdAt: new Date().toISOString(), goal: '', space: 'Work', stages: stagesFrom(stages), ...p })

export function Projects({ creating, go }: { creating: boolean; go: Go }) {
  const projects = live(useBiz(s => s.projects)), items = useStore(s => s.items), today = todayKey()
  const open = projects.filter(p => !p.finishedAt), finished = projects.filter(p => p.finishedAt)
  const rows = (list: Project[]) => <ul className="rows full">{list.map(p => { const late = !p.finishedAt && !!p.due && p.due < today; return (
    <li key={p.id}><button onClick={() => go('projects/' + p.id)}><span><i className={`sw ${colorOf(p.space)}`} /><span {...dirProps(p.title)}>{projectLabel(p)}</span></span>
      <small>{progressLabel(progress(items, p))}{p.due && ', '}{p.due && <span className={late ? 'late' : ''}>due {dueLabel(p.due, today)}</span>}</small></button></li>) })}</ul>
  return (
    <>
      {!projects.length && <div className="start"><h2>Work that takes more than one note</h2><p>A project has its own stages, such as Planned, In progress and Done. You move notes along them.</p><button className="btn" onClick={() => go('projects/new')}>Start a project</button></div>}
      <div className="tasks">
        {open.length > 0 && <section aria-label="Open projects">{rows(open)}</section>}
        {projects.length > 0 && !open.length && <p className="empty">Every project is finished.</p>}
        {finished.length > 0 && <section aria-labelledby="p-fin"><h2 id="p-fin">Finished</h2>{rows(finished)}</section>}
      </div>
      {creating && <Create go={go} />}
    </>
  )
}

function Create({ go }: { go: Go }) {
  const { projects, saveProject } = useBiz(), others = live(projects)
  const [title, setTitle] = useState(''), [space, setSpace] = useState<SpaceName>('Work'), [from, setFrom] = useState('Simple')
  const names = from in TEMPLATES ? TEMPLATES[from as keyof typeof TEMPLATES] : others.find(p => p.id === from)!.stages.map(s => s.name)
  return (
    <Modal label="New project" onClose={() => go('projects')}>
      <form className="form" onSubmit={e => { e.preventDefault(); if (!title.trim()) return; const p = newProject({ title: title.trim(), space }, names); saveProject(p); go('projects/' + p.id) }}>
        <Field label="Project" wide>{f => <input id={f} className="field" autoFocus value={title} {...dirProps(title)} onChange={e => setTitle(e.target.value)} />}</Field>
        <div className="wide"><SpacePicker value={space} onChange={setSpace} /></div>
        <Field label="Stages" wide>{f => <select id={f} className="field" value={from} onChange={e => setFrom(e.target.value)}>{Object.keys(TEMPLATES).map(t => <option key={t}>{t}</option>)}{others.length > 0 && <optgroup label="Same as">{others.map(p => <option key={p.id} value={p.id}>{projectLabel(p)}</option>)}</optgroup>}</select>}</Field>
        <small className="wide">{names.join(', ')}. You can change these later.</small>
        <div className="row wide"><span className="grow" /><button type="button" className="btn" onClick={() => go('projects')}>Cancel</button><button className="btn primary" disabled={!title.trim()}>Create project</button></div>
      </form>
    </Modal>
  )
}

export function ProjectBoard({ p, go, say }: { p: Project; go: Go; say: Say }) {
  const items = useStore(s => s.items), { add, update } = useStore.getState(), { deals, saveProject } = useBiz(), today = todayKey(), people = usePeople()
  const [who, setWho] = useState(''), [dialog, setDialog] = useState<'' | 'edit' | 'pick'>(''), [writing, setWriting] = useState(''), [text, setText] = useState('')
  const all = notesIn(items, p), onIt = people([...new Set(all.flatMap(i => i.people ?? []))]), shown = all.filter(i => !who || !onIt.some(c => c.id === who) || i.people?.includes(who))
  const deal = live(deals).find(d => d.id === p.dealId), last = p.stages.at(-1)!, count = progress(items, p)
  const drag = useCardDrag(p.stages.map(s => s.id), (id, stage) => { const it = all.find(i => i.id === id); if (it) update(id, place(it, p, stage)) })
  const write = (stage: string) => { const title = text.trim(); setText(''); if (title) add({ title, space: p.space, project: { id: p.id, stage } }) }
  const finish = () => { saveProject({ ...p, finishedAt: new Date().toISOString() }); say(`Finished "${projectLabel(p)}".`, () => saveProject({ ...p, finishedAt: undefined })) }
  return (
    <>
      <div className="toolbar">
        <span className="p-state">{progressLabel(count)}{p.due && ', '}{p.due && <span className={!p.finishedAt && p.due < today ? 'late' : ''}>due {dueLabel(p.due, today)}</span>}</span>
        {deal && <button className="linkish" onClick={() => go('deals/' + deal.id)}>Deal: {deal.title || 'Untitled deal'}</button>}
        <span className="grow" />
        {onIt.length > 0 && <label className="inline">Person <select className="field" value={who} onChange={e => setWho(e.target.value)}><option value="">Everyone</option>{onIt.map(c => <option key={c.id} value={c.id}>{contactLabel(c)}</option>)}</select></label>}
        <button className="btn" onClick={() => setDialog('pick')}>Add existing notes</button>
        <button className="btn" onClick={() => setDialog('edit')}>Edit project</button>
        {p.finishedAt ? <button className="btn" onClick={() => saveProject({ ...p, finishedAt: undefined })}>Reopen</button> : count.all > 0 && count.done === count.all && <button className="btn primary" onClick={finish}>Finish project</button>}
      </div>
      {p.goal && <p className="p-goal" {...dirProps(p.goal)}>{p.goal}</p>}
      <div className="board" style={{ gridTemplateColumns: `repeat(${p.stages.length}, minmax(190px, 1fr))` }}>
        {p.stages.map(s => { const col = shown.filter(i => stageOf(i, p) === s.id); return (
          <section key={s.id} aria-label={s.name} data-col={s.id} className={drag.over === s.id ? 'over' : ''}>
            <div className="head"><h2 {...dirProps(s.name)}>{s.name}</h2>{col.length > 0 && <small>{col.length}</small>}</div>
            {col.map(i => { const t = tasksOf(i), names = people(i.people).map(contactLabel).join(', '), label = labelOf(i); return (
              <button key={i.id} className={`p-card ${colorOf(i.space)}`} {...drag.card(i.id, s.id)} onClick={drag.click(() => go('note/' + i.id))}>
                <b className={i.done ? 'done-text' : ''} {...dirProps(label)}>{label}</b>
                {t.length > 0 && <small>{t.filter(x => x.done).length} of {t.length} tasks</small>}
                {i.dueAt && <small className={!i.done && i.dueAt.slice(0, 10) < today ? 'late' : ''}>{dueLabel(i.dueAt, today)}</small>}
                {names && <small>{names}</small>}</button>) })}
            {s.id !== last.id && (writing === s.id
              ? <input className="field" autoFocus aria-label={`New note in ${s.name}`} placeholder="Write and press Enter" value={text} {...dirProps(text)} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') write(s.id); if (e.key === 'Escape') { setText(''); setWriting('') } }} onBlur={() => { write(s.id); setWriting('') }} />
              : <button className="btn quiet" onClick={() => setWriting(s.id)}><Icon name="plus" />Add a note</button>)}
          </section>) })}
      </div>
      {dialog === 'edit' && <Edit p={p} go={go} say={say} onClose={() => setDialog('')} />}
      {dialog === 'pick' && <Pick p={p} onClose={() => setDialog('')} />}
    </>
  )
}

function Edit({ p, go, say, onClose }: { p: Project; go: Go; say: Say; onClose: () => void }) {
  const save = useBiz(s => s.saveProject), set = (x: Partial<Project>) => save({ ...p, ...x })
  return (
    <Modal label="Edit project" onClose={onClose}>
      <form className="form" onSubmit={e => { e.preventDefault(); onClose() }}>
        <Field label="Project" wide>{f => <input id={f} className="field" value={p.title} {...dirProps(p.title)} onChange={e => set({ title: e.target.value })} />}</Field>
        <div className="wide"><SpacePicker value={p.space} onChange={space => set({ space })} /></div>
        <Field label="Due">{f => <input id={f} type="date" className="field" value={p.due ?? ''} onChange={e => set({ due: e.target.value || undefined })} />}</Field>
        <Field label="Goal" wide>{f => <textarea id={f} className="field" rows={2} value={p.goal} {...dirProps(p.goal)} onChange={e => set({ goal: e.target.value })} />}</Field>
        <fieldset className="wide"><legend>Stages. The last one means finished.</legend>
          <ol className="stages">{p.stages.map((s, i) => <li key={s.id}>
            <input className="field" aria-label={`Stage ${i + 1}`} value={s.name} {...dirProps(s.name)} onChange={e => set({ stages: p.stages.map(x => (x.id === s.id ? { ...x, name: e.target.value } : x)) })} />
            <button type="button" className="icon-btn" aria-label={`Move ${s.name} earlier`} title="Move earlier" disabled={i === 0} onClick={() => set({ stages: moveStage(p.stages, i, -1) })}><Icon name="up" /></button>
            <button type="button" className="icon-btn" aria-label={`Move ${s.name} later`} title="Move later" disabled={i === p.stages.length - 1} onClick={() => set({ stages: moveStage(p.stages, i, 1) })}><Icon name="down" /></button>
            <button type="button" className="icon-btn danger" aria-label={`Remove ${s.name}`} title={p.stages.length > 2 ? 'Remove. Its notes move to the first stage.' : 'A project needs two stages'} disabled={p.stages.length < 3} onClick={() => set({ stages: p.stages.filter(x => x.id !== s.id) })}><Icon name="x" /></button></li>)}</ol>
          <button type="button" className="btn" onClick={() => set({ stages: addStage(p.stages, { id: uid(), name: 'New stage' }) })}><Icon name="plus" />Add a stage</button></fieldset>
        <div className="row wide"><button type="button" className="btn quiet danger" title="Its notes are kept" onClick={() => { save({ ...p, deletedAt: new Date().toISOString() }); go('projects'); say(`Deleted "${projectLabel(p)}". Its notes are still in Notes.`, () => save({ ...p, deletedAt: undefined })) }}>Delete</button><span className="grow" /><button className="btn primary">Done</button></div>
      </form>
    </Modal>
  )
}

function Pick({ p, onClose }: { p: Project; onClose: () => void }) {
  const { items, update, search } = useStore(), projects = live(useBiz(s => s.projects)), [q, setQ] = useState('')
  const list = (q.trim() ? search(q) : liveItems(items).slice(0, 40)).filter(i => i.project?.id !== p.id)
  return (
    <Modal label="Add existing notes" className="palette" onClose={onClose}>
      <input autoFocus value={q} placeholder="Find a note to add" aria-label="Find a note to add" {...dirProps(q)} onChange={e => setQ(e.target.value)} />
      <ul>{list.map(i => { const other = projects.find(x => x.id === i.project?.id); return <li key={i.id}><button onClick={() => update(i.id, place(i, p))}><span {...dirProps(labelOf(i))}>{labelOf(i)}</span><small>{other ? `Move from ${projectLabel(other)}` : i.space}</small></button></li> })}{!list.length && <li className="empty">No other notes found.</li>}</ul>
      <div className="row pick-end"><span className="grow" /><button className="btn primary" onClick={onClose}>Done</button></div>
    </Modal>
  )
}
