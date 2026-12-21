import { useEffect, useRef, useState } from 'react'
import { useStore } from '../data/store'
import { DuePicker, SpacePicker } from '../components/form'
import { LinkArea, LinkedText, type LinkAreaHandle } from '../components/LinkArea'
import { Pictures, useAddPictures } from '../components/Pictures'
import { Check, Icon, colorOf, dirProps } from '../components/ui'
import { tasksOf } from '../lib/tasks'
import { live, useBiz } from '../data/business'
import { PeoplePicker } from '../components/People'
import { place, projectLabel, stageOf } from '../lib/projects'
import { DueButton } from './Tasks'
import { indexOf, labelOf, parts, plain } from '../lib/links'
import type { Item } from '../lib/types'

export function Editor({ id, go }: { id: string; go: (h: string) => void }) {
  const items = useStore(s => s.items), item = items.find(i => i.id === id && !i.deletedAt), update = useStore(s => s.update), setTodo = useStore(s => s.setTodo)
  const projects = live(useBiz(s => s.projects))
  const [dating, setDating] = useState<number | null>(null)
  const [tag, setTag] = useState(''), [plainText, setPlain] = useState(false), area = useRef<LinkAreaHandle>(null)
  const pics = useAddPictures(p => { const it = useStore.getState().items.find(i => i.id === id); if (it) update(id, { images: [...it.images ?? [], ...p] }) })
  // Links follow a new name once you finish typing it, not at every letter.
  const named = useRef(item)
  const rename = () => {
    const now = useStore.getState().items.find(i => i.id === id), was = named.current
    if (now && was && now.body !== was.body) useStore.getState().dateTasks(id, was.body)
    if (!now || !was || !(now.title.trim() || now.body.trim())) return
    if (labelOf(now) !== labelOf(was)) useStore.getState().relink(was)
    named.current = useStore.getState().items.find(i => i.id === id)
  }
  const finish = useRef(rename)
  useEffect(() => { finish.current = rename })
  useEffect(() => { const f = () => finish.current(); addEventListener('pagehide', f); document.addEventListener('visibilitychange', f); return () => { removeEventListener('pagehide', f); document.removeEventListener('visibilitychange', f); f() } }, [])
  if (!item) return <p className="empty">This note was deleted.</p>
  const checks = tasksOf(item), project = projects.find(p => p.id === item.project?.id)
  const addTag = () => { const t = tag.trim().replace(/^#/, ''); if (t && !item.tags.includes(t)) update(id, { tags: [...item.tags, t] }); setTag('') }
  const index = indexOf(items), out = index.out(id), into = index.into(id)
  // The words around the link, so you can see why that note mentions this one.
  const context = (from: Item) => {
    const ps = parts(from.body), k = ps.findIndex(p => 'name' in p && index.find(p.name)?.id === id)
    const before = ps.slice(0, k).map(p => p.text).join('').split('\n').pop()!.replace(/^- \[[ xX]\] /, ''), after = ps.slice(k).map(p => p.text).join('').split('\n')[0]
    return (before.length > 30 ? '…' + before.slice(-30).replace(/^\S*\s/, '') : before) + after
  }
  return (
    <div className="editor" onPaste={pics.onPaste}>
      <article className={`paper ${colorOf(item.space)}`} onBlur={rename}>
        <input className="ed-title" value={item.title} placeholder="Add a title" aria-label="Title" onChange={e => update(id, { title: e.target.value })} {...dirProps(item.title)} />
        <LinkArea ref={area} className={`ed-body ${plainText ? 'plain' : ''}`} value={item.body} placeholder="Write here" space={item.space} self={id} go={go} onChange={body => update(id, { body })} />
        <Pictures value={item.images ?? []} onRemove={p => update(id, { images: item.images?.filter(x => x.id !== p) })} />
        {checks.length > 0 && <div className="checks">{checks.map(t => <div key={t.line}><Check done={t.done} label={plain(t.text)} onChange={() => setTodo(id, t.line, { done: !t.done })} /><span className={t.done ? 'done-text' : ''} {...dirProps(t.text)}><LinkedText text={t.text} go={go} /></span>
          {dating === t.line ? <DuePicker value={t.due} onChange={due => setTodo(id, t.line, { due: due ?? null })} /> : <DueButton due={t.due} done={t.done} onClick={() => setDating(t.line)} />}</div>)}</div>}
        <button className="btn quiet add-task" onClick={() => area.current?.startTask()}><Icon name="plus" />Add a task</button>
      </article>
      <aside>
        <section><h2>Space</h2><SpacePicker value={item.space} onChange={s => update(id, { space: s })} /></section>
        <section><h2>Date</h2><DuePicker value={item.dueAt} onChange={v => setTodo(id, undefined, { due: v ?? null })} /></section>
        {projects.length > 0 && <section><h2>Project</h2><div className="opts">
          <select className="field" aria-label="Project" value={project?.id ?? ''} onChange={e => update(id, place(item, projects.find(p => p.id === e.target.value)))}><option value="">None</option>{projects.filter(p => !p.finishedAt || p.id === project?.id).map(p => <option key={p.id} value={p.id}>{projectLabel(p)}</option>)}</select>
          {project && <><select className="field" aria-label="Stage" value={stageOf(item, project)} onChange={e => update(id, place(item, project, e.target.value))}>{project.stages.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
            <button className="btn" onClick={() => go('projects/' + project.id)}>Open project</button></>}</div></section>}
        <section><h2>People</h2><PeoplePicker value={item.people ?? []} onChange={people => update(id, { people })} /></section>
        <section><h2>Tags</h2><div className="opts">
          {item.tags.map(t => <button key={t} className="opt" aria-label={`Remove tag ${t}`} title="Remove tag" onClick={() => update(id, { tags: item.tags.filter(x => x !== t) })}>#{t}</button>)}
          <input className="field tag-in" value={tag} placeholder="Add a tag" aria-label="Add a tag" onChange={e => setTag(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addTag() }} onBlur={addTag} />
        </div></section>
        <section><h2>Links</h2>
          {out.length > 0 && <ul className="rows">{out.map(i => <li key={i.id}><button onClick={() => go('note/' + i.id)}><span {...dirProps(labelOf(i))}>{labelOf(i)}</span></button></li>)}</ul>}
          <div className="row"><button className="btn" title="Or type [[ in the note" onClick={() => area.current?.startLink()}><Icon name="plus" />Link a note</button>
            {(out.length > 0 || into.length > 0) && <button className="btn" title="Show on corkboard" onClick={() => go('board/' + id)}><Icon name="board" />Corkboard</button>}</div>
        </section>
        {into.length > 0 && <section><h2>Linked from</h2><ul className="rows">{into.map(i => <li key={i.id}><button onClick={() => go('note/' + i.id)}><span {...dirProps(labelOf(i))}>{labelOf(i)}</span>{context(i) !== labelOf(i) && <small {...dirProps(context(i))}>{context(i)}</small>}</button></li>)}</ul></section>}
        {pics.button && <section><h2>Pictures</h2>{pics.button}{pics.error}</section>}
        <section><h2>Text</h2><div className="seg" role="group" aria-label="Text style"><button aria-pressed={!plainText} onClick={() => setPlain(false)}>Handwritten</button><button aria-pressed={plainText} onClick={() => setPlain(true)}>Plain</button></div></section>
      </aside>
    </div>
  )
}
