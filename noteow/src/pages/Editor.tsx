import { useState } from 'react'
import { useStore } from '../data/store'
import { DuePicker, SpacePicker } from '../components/form'
import { Pictures, useAddPictures } from '../components/Pictures'
import { Check, colorOf, dirProps } from '../components/ui'

export function Editor({ id }: { id: string }) {
  const item = useStore(s => s.items.find(i => i.id === id && !i.deletedAt)), update = useStore(s => s.update)
  const [tag, setTag] = useState(''), [plain, setPlain] = useState(false)
  const pics = useAddPictures(p => { const it = useStore.getState().items.find(i => i.id === id); if (it) update(id, { images: [...it.images ?? [], ...p] }) })
  if (!item) return <p className="empty">This note was deleted.</p>
  const lines = item.body.split('\n'), checks = lines.map((l, i) => ({ l, i })).filter(x => /^- \[[ xX]\] /.test(x.l))
  const flip = (i: number) => update(id, { body: lines.map((l, k) => (k === i ? (l.startsWith('- [ ]') ? l.replace('[ ]', '[x]') : l.replace(/\[[xX]\]/, '[ ]')) : l)).join('\n') })
  const addTag = () => { const t = tag.trim().replace(/^#/, ''); if (t && !item.tags.includes(t)) update(id, { tags: [...item.tags, t] }); setTag('') }
  return (
    <div className="editor" onPaste={pics.onPaste}>
      <article className={`paper ${colorOf(item.space)}`}>
        <input className="ed-title" value={item.title} placeholder="Add a title" aria-label="Title" onChange={e => update(id, { title: e.target.value })} {...dirProps(item.title)} />
        <textarea className={`ed-body ${plain ? 'plain' : ''}`} value={item.body} placeholder="Write here. Start a line with - [ ] for a checkbox." aria-label="Note" onChange={e => update(id, { body: e.target.value })} {...dirProps(item.body)} />
        <Pictures value={item.images ?? []} onRemove={p => update(id, { images: item.images?.filter(x => x.id !== p) })} />
        {checks.length > 0 && <div className="checks">{checks.map(({ l, i }) => { const done = !l.startsWith('- [ ]'); return <div key={i}><Check done={done} label={l.slice(6)} onChange={() => flip(i)} /><span className={done ? 'done-text' : ''} {...dirProps(l)}>{l.slice(6)}</span></div> })}</div>}
      </article>
      <aside>
        <section><h2>Space</h2><SpacePicker value={item.space} onChange={s => update(id, { space: s })} /></section>
        <section><h2>Date</h2><DuePicker value={item.dueAt} onChange={v => update(id, v ? { dueAt: v } : { dueAt: undefined, done: false })} /></section>
        <section><h2>Tags</h2><div className="opts">
          {item.tags.map(t => <button key={t} className="opt" aria-label={`Remove tag ${t}`} title="Remove tag" onClick={() => update(id, { tags: item.tags.filter(x => x !== t) })}>#{t}</button>)}
          <input className="field tag-in" value={tag} placeholder="Add a tag" aria-label="Add a tag" onChange={e => setTag(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addTag() }} onBlur={addTag} />
        </div></section>
        {pics.button && <section><h2>Pictures</h2>{pics.button}{pics.error}</section>}
        <section><h2>Text</h2><div className="seg" role="group" aria-label="Text style"><button aria-pressed={!plain} onClick={() => setPlain(false)}>Handwritten</button><button aria-pressed={plain} onClick={() => setPlain(true)}>Plain</button></div></section>
      </aside>
    </div>
  )
}
