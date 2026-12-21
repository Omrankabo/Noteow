import { useEffect, useRef, useState } from 'react'
import { whenInNote } from '../lib/tasks'
import type { Picture, SpaceName } from '../lib/types'
import { isDesktop } from '../data/storage'
import { friendly, onVoice, voiceStart, voiceStop } from '../lib/voice'
import { live, useBiz } from '../data/business'
import { projectLabel } from '../lib/projects'
import { DuePicker, Modal, SpacePicker } from './form'
import { LinkArea, type LinkAreaHandle } from './LinkArea'
import { Pictures, useAddPictures } from './Pictures'
import { Icon, dirProps } from './ui'

export interface Draft { body: string; title: string; titled: boolean; space: SpaceName; dueAt?: string; voice?: boolean; images?: Picture[]; project?: string }
const blank = (): Draft => ({ body: '', title: '', titled: false, space: 'Studies' })
const withText = (d: Draft, text: string): Draft => ({ ...d, body: [d.body.trimEnd(), text.trim()].filter(Boolean).join('\n'), voice: true })
// Closing with Esc or a stray click keeps what you wrote; it is back the next time Capture opens.
let kept: Draft = blank()
/** Opens the next Capture on an empty checkbox line, after anything already waiting. */
export const addTask = () => { kept = { ...kept, body: kept.body.trim() ? `${kept.body.trimEnd()}\n- [ ] ` : '- [ ] ' } }
/** Adds text spoken through the system-wide hotkey to the waiting draft. */
export const addSpoken = (text: string) => { kept = withText(kept, text) }

export function Capture({ space, project, onClose, onSave }: { space?: SpaceName; project?: string; onClose: () => void; onSave: (d: Draft) => void }) {
  const [d, setD] = useState<Draft>(() => (kept.body || kept.title || kept.images?.length ? kept : { ...blank(), space: space ?? kept.space, project }))
  const projects = live(useBiz(s => s.projects)).filter(p => !p.finishedAt)
  const [phase, setPhase] = useState<'idle' | 'rec' | 'work'>('idle'), [level, setLevel] = useState(0), [err, setErr] = useState('')
  const now = useRef(d), rec = useRef(false)
  const body = useRef<LinkAreaHandle>(null), title = useRef<HTMLInputElement>(null)
  const put = (next: Draft) => { now.current = kept = next; setD(next) }
  const set = (p: Partial<Draft>) => put({ ...now.current, ...p })
  useEffect(() => { body.current?.focus() }, [])
  useEffect(() => { const p = onVoice<number>('voice-level', setLevel); return () => { void p.then(f => f()) } }, [])

  const pics = useAddPictures(p => set({ images: [...now.current.images ?? [], ...p] }))
  const ok = !!(d.body.replace(/- \[ \]/g, '').trim() || d.title.trim() || d.images?.length) && phase === 'idle'
  const save = () => { if (!ok) return; kept = { ...blank(), space: d.space }; onSave({ ...d, body: d.body.trim().replace(/(^|\n)- \[ \]$/, ''), title: d.title.trim() }) }
  const down = async () => { if (phase !== 'idle') return; rec.current = true; setErr(''); setPhase('rec'); try { await voiceStart() } catch (e) { rec.current = false; setPhase('idle'); setErr(friendly(e)) } }
  const up = async () => {
    if (!rec.current) return
    rec.current = false; setPhase('work')
    try { put(withText(now.current, (await voiceStop()).text)) } catch (e) { setErr(friendly(e)) }
    setPhase('idle'); setLevel(0); body.current?.focus()
  }
  const holdKey = (e: React.KeyboardEvent) => e.key === ' ' || e.key === 'Enter'

  return (
    <Modal label="Capture a note" onClose={onClose}>
      <form onPaste={pics.onPaste} onSubmit={e => { e.preventDefault(); save() }} onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save() } }}>
        <div className="cap-paper">
          {d.titled && <input ref={title} className="cap-title" value={d.title} placeholder="Title" aria-label="Title" {...dirProps(d.title)} onChange={e => set({ title: e.target.value })} onKeyDown={e => { if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); body.current?.focus() } }} />}
          <LinkArea ref={body} className="cap-body" value={d.body} placeholder="Write it down" space={d.space} onChange={body => set({ body })} />
          <Pictures value={d.images ?? []} onRemove={id => set({ images: d.images?.filter(p => p.id !== id) })} />
        </div>
        <SpacePicker value={d.space} onChange={s => set({ space: s })} />
        <DuePicker found={whenInNote(`${d.title}\n${d.body}`, new Date())} value={d.dueAt} onChange={v => set({ dueAt: v })} />
        {projects.length > 0 && <label className="inline">Project <select className="field" value={projects.some(p => p.id === d.project) ? d.project : ''} onChange={e => { const p = projects.find(x => x.id === e.target.value); set({ project: p?.id, space: p?.space ?? d.space }) }}><option value="">None</option>{projects.map(p => <option key={p.id} value={p.id}>{projectLabel(p)}</option>)}</select></label>}
        {pics.error}
        {err && <p className="late" role="alert">{err}</p>}
        <div className="row">
          <button type="button" className="btn quiet" onClick={() => { if (d.titled) set({ titled: false, title: '' }); else { set({ titled: true }); setTimeout(() => title.current?.focus()) } }}><Icon name={d.titled ? 'x' : 'plus'} />{d.titled ? 'Remove title' : 'Add title'}</button>
          <button type="button" className="btn quiet" onClick={() => body.current?.startTask()}><Icon name="tasks" />Add task</button>
          {pics.button}
          {isDesktop && <button type="button" className={`btn quiet hold ${phase}`} disabled={phase === 'work'} onMouseDown={down} onMouseUp={up} onMouseLeave={up} onBlur={up}
            onKeyDown={e => { if (holdKey(e)) { e.preventDefault(); if (!e.repeat) void down() } }} onKeyUp={e => { if (holdKey(e)) void up() }}>
            <Icon name="mic" />{phase === 'rec' ? 'Listening' : phase === 'work' ? 'Writing it out' : 'Hold to talk'}
            {phase === 'rec' && <i className="level" style={{ transform: `scaleX(${Math.min(1, level * 8)})` }} />}</button>}
          <span className="row act"><button type="button" className="btn" onClick={() => { kept = blank(); onClose() }}>Discard</button>
          <button className="btn primary" disabled={!ok} title="Ctrl+Enter">Save note</button></span>
        </div>
      </form>
    </Modal>
  )
}
