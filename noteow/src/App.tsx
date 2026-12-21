import { useEffect, useState } from 'react'
import { liveItems, useStore } from './data/store'
import { startSync, useCloud } from './data/cloud'
import { startReminders } from './data/reminders'
import { live, useBiz } from './data/business'
import { Capture, addSpoken, addTask } from './components/Capture'
import { Modal } from './components/form'
import { Icon, dirProps } from './components/ui'
import { SPACES } from './lib/types'
import { contactLabel, type Base } from './lib/business'
import { labelOf } from './lib/links'
import { dateNew } from './lib/tasks'
import { longDate } from './lib/dates'
import { todayKey, useHash } from './lib/hooks'
import { friendly, onVoice, type Transcript } from './lib/voice'
import { Today } from './pages/Today'
import { Notes } from './pages/Notes'
import { Editor } from './pages/Editor'
import { Board } from './pages/Board'
import { Tasks } from './pages/Tasks'
import { ProjectBoard, Projects } from './pages/Projects'
import { projectLabel } from './lib/projects'
import { Calendar } from './pages/Calendar'
import { Contacts, blankContact } from './pages/Contacts'
import { Deals, blankDeal } from './pages/Deals'
import { InvoiceEditor, Invoices } from './pages/Invoices'
import { Settings } from './pages/Settings'

const DESK = [['today', 'Today'], ['notes', 'Notes'], ['tasks', 'Tasks'], ['projects', 'Projects'], ['calendar', 'Calendar'], ['board', 'Corkboard']] as const
const BUSINESS = [['contacts', 'Contacts'], ['deals', 'Deals'], ['invoices', 'Invoices']] as const
const PAGES = [...DESK, ...BUSINESS, ['settings', 'Settings']] as const
type Act = { label: string; run: () => void }

export default function App() {
  const ready = useStore(s => s.ready), saveError = useStore(s => s.saveError), items = liveItems(useStore(s => s.items))
  const { add, remove, undoRemove, togglePin, setSpace } = useStore.getState()
  const biz = useBiz(), syncTrouble = useCloud(s => s.state === 'error')
  const [hash, go] = useHash(), [name, rawArg] = hash.split('/'), arg = rawArg && decodeURIComponent(rawArg)
  const [menu, setMenu] = useState<{ id: string; x: number; y: number; moving: boolean } | null>(null)
  const [capture, setCapture] = useState(0), [palette, setPalette] = useState(false), [hotRec, setHotRec] = useState(false)
  const [toast, setToast] = useState<{ msg: string; act?: Act } | null>(null)
  const tell = (msg: string, act?: Act) => setToast({ msg, act })
  const say = (msg: string, undo?: () => void) => tell(msg, undo && { label: 'Undo', run: undo })

  useEffect(() => {
    let stop = () => {}, gone = false
    const notes = () => useStore.getState().init()
    void useBiz.getState().load().then(notes, async e => { await notes(); useStore.setState({ saveError: String(e) }) }).then(() => { if (gone) return; const a = startSync(), b = startReminders(); stop = () => { a(); b() } })
    return () => { gone = true; stop() }
  }, [])
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 5000); return () => clearTimeout(t) }, [toast])
  useEffect(() => {
    const subs = [
      onVoice<boolean>('voice-recording', setHotRec),
      // A new key remounts Capture, so it picks up the spoken text even when it is already open.
      onVoice<Transcript>('voice-transcript', t => { addSpoken(t.text); setPalette(false); setCapture(n => n + 1) }),
      onVoice<string>('reminder-open', to => { location.hash = '#/' + to }),
      onVoice<string>('voice-error', m => { setHotRec(false); setToast({ msg: friendly(m) }) }),
    ]
    return () => subs.forEach(p => void p.then(f => f()))
  }, [])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenu(null)
      if (document.querySelector('dialog[open]')) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette(true) }
      if (e.ctrlKey && !e.altKey && !e.shiftKey && e.code === 'Space') { e.preventDefault(); setCapture(n => n + 1) }
    }
    const c = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('.menu')) setMenu(null) }
    addEventListener('keydown', k); addEventListener('click', c, true)
    return () => { removeEventListener('keydown', k); removeEventListener('click', c, true) }
  }, [])

  if (!ready) return <p className="empty" style={{ padding: 32 }}>Opening your notes</p>
  const page = name === 'note' || PAGES.some(p => p[0] === name) ? name : 'today'
  const space = page === 'notes' ? SPACES.find(s => s.name === arg)?.name : undefined
  const invoice = page === 'invoices' && arg ? live(biz.invoices).find(i => i.id === arg) : undefined
  const note = page === 'note' ? items.find(i => i.id === arg) : undefined
  const project = page === 'projects' && arg ? live(biz.projects).find(p => p.id === arg) : undefined
  const back = project ? 'projects' : page === 'note' ? 'notes' : page === 'invoices' && arg ? 'invoices' : ''
  const title = page === 'note' ? 'Note' : invoice ? invoice.number || 'Invoice' : project ? projectLabel(project) : space ?? PAGES.find(p => p[0] === page)![1]
  const create: Record<string, [string, Base[], () => void]> = {
    projects: ['New project', biz.projects, () => go('projects/new')],
    contacts: ['New contact', biz.contacts, () => { const c = blankContact(); biz.saveContact(c); go('contacts/' + c.id) }],
    deals: ['New deal', biz.deals, () => { const d = blankDeal(); biz.saveDeal(d); go('deals/' + d.id) }],
    invoices: ['New invoice', biz.invoices, () => go('invoices/' + biz.newInvoice().id)],
  }
  const newTask = () => { addTask(); setCapture(n => n + 1) }
  const make = back ? undefined : create[page]
  const openMenu = (id: string, el: HTMLElement) => { const b = el.getBoundingClientRect(); setMenu({ id, x: Math.max(8, Math.min(b.right - 180, innerWidth - 188)), y: Math.min(b.bottom + 4, innerHeight - 190), moving: false }) }
  const m = menu && items.find(i => i.id === menu.id)
  const nav = (list: readonly (readonly [string, string])[]) => list.map(([k, l]) => <button key={k} className="nav" aria-current={(page === k && !space) || (page === 'note' && k === 'notes') ? 'page' : undefined} onClick={() => go(k)}><Icon name={k} />{l}</button>)

  return (
    <>
      <div className="app">
        <nav className="rail" aria-label="Main">
          <div className="brand"><img src="/logo.svg" alt="" width={32} height={32} />Noteow</div>
          <button className="btn capture" title="Ctrl+Space" onClick={() => setCapture(n => n + 1)}><Icon name="plus" />Capture</button>
          <div className="nav-g">{nav(DESK)}</div>
          <div className="nav-g" role="group" aria-labelledby="g-sp"><h2 id="g-sp">Spaces</h2>{SPACES.map(s => <button key={s.name} className="nav" aria-current={space === s.name ? 'page' : undefined} onClick={() => go('notes/' + s.name)}><i className="sw" style={{ background: `var(--${s.color})` }} />{s.name}</button>)}</div>
          <div className="nav-g" role="group" aria-labelledby="g-bz"><h2 id="g-bz">Business</h2>{nav(BUSINESS)}</div>
          <div className="nav-g last">{syncTrouble && <button className="nav late" onClick={() => go('settings')}>Sync stopped</button>}{nav([['settings', 'Settings']])}</div>
        </nav>
        <main>
          {saveError && <p role="alert" className="alert">Your last change was not saved: {saveError}. Copy anything important, then restart Noteow.</p>}
          <header className="topbar">
            {back && <button className="icon-btn" aria-label={note ? 'Back' : `Back to ${back}`} onClick={() => (note && history.length > 1 ? history.back() : go(back))}><Icon name="left" /></button>}
            <h1 {...dirProps(title)}>{title}</h1>{page === 'today' && <span className="sub">{longDate(todayKey())}</span>}{(note ?? project) && <span className="sub">{(note ?? project)!.space}</span>}<span className="grow" />
            <button className="btn" title="Ctrl+K" onClick={() => setPalette(true)}><Icon name="search" />Search</button>
            {page === 'tasks' && <button className="btn primary" onClick={newTask}>New task</button>}
            {make && live(make[1]).length > 0 && <button className="btn primary" onClick={make[2]}>{make[0]}</button>}
          </header>
          <div className="view" key={page}>
            {page === 'today' && <Today go={go} menu={openMenu} say={say} />}
            {page === 'notes' && <Notes space={space} go={go} menu={openMenu} />}
            {page === 'note' && <Editor key={arg} id={arg} go={go} />}
            {page === 'board' && <Board focus={arg} go={go} />}
            {page === 'tasks' && <Tasks go={go} say={say} capture={newTask} />}
            {page === 'projects' && (project ? <ProjectBoard key={project.id} p={project} go={go} say={say} /> : <Projects creating={arg === 'new'} go={go} />)}
            {page === 'calendar' && <Calendar go={go} />}
            {page === 'contacts' && <Contacts id={arg} go={go} say={say} />}
            {page === 'deals' && <Deals id={arg} go={go} say={say} />}
            {page === 'invoices' && (arg ? <InvoiceEditor id={arg} go={go} say={say} /> : <Invoices go={go} />)}
            {page === 'settings' && <Settings say={say} />}
          </div>
        </main>
      </div>

      {menu && m && <div className="menu" role="menu" style={{ left: menu.x, top: menu.y }}>
        {menu.moving ? SPACES.map(s => <button key={s.name} role="menuitemradio" aria-checked={m.space === s.name} onClick={() => { setSpace(m.id, s.name); setMenu(null) }}><i className="sw" style={{ background: `var(--${s.color})` }} />{s.name}{m.space === s.name && <Icon name="check" />}</button>) : <>
          <button role="menuitem" autoFocus onClick={() => { setMenu(null); go('note/' + m.id) }}><Icon name="edit" />Edit</button>
          <button role="menuitem" onClick={() => { togglePin(m.id); setMenu(null) }}><Icon name="pin" />{m.pinned ? 'Unpin' : 'Pin to Today'}</button>
          <button role="menuitem" onClick={() => setMenu({ ...menu, moving: true })}><Icon name="folder" />Move to space</button>
          <button role="menuitem" className="danger" onClick={() => { remove(m.id); setMenu(null); say(`Deleted "${labelOf(m).slice(0, 40)}".`, undoRemove) }}><Icon name="trash" />Delete</button></>}
      </div>}
      {capture > 0 && <Capture key={capture} space={space ?? project?.space} project={project && !project.finishedAt ? project.id : undefined} onClose={() => setCapture(0)} onSave={d => { const p = live(biz.projects).find(x => x.id === d.project), it = add({ ...(p && { project: { id: p.id, stage: p.stages[0].id } }), type: d.voice ? 'voice' : 'note', title: d.title, body: dateNew('', d.body, new Date()), space: d.space, dueAt: d.dueAt, images: d.images }); setCapture(0); tell(`Saved to ${p ? projectLabel(p) : d.space}.`, { label: 'Open', run: () => go('note/' + it.id) }) }} />}
      {palette && <Palette onClose={() => setPalette(false)} go={k => { setPalette(false); go(k) }} />}
      {hotRec ? <div className="toast" role="status">Listening. Let go to finish.</div>
        : toast && <div className="toast" role="status">{toast.msg}{toast.act && <button onClick={() => { toast.act!.run(); setToast(null) }}>{toast.act.label}</button>}</div>}
    </>
  )
}

function Palette({ onClose, go }: { onClose: () => void; go: (k: string) => void }) {
  const [q, setQ] = useState(''), [at, setAt] = useState(0), biz = useBiz(), s = q.trim().toLowerCase()
  const has = (...t: string[]) => t.join(' ').toLowerCase().includes(s)
  const hits = [
    ...PAGES.filter(([, l]) => has(l)).map(([k, l]) => ({ key: k as string, label: l as string, meta: 'Page' })),
    ...(s ? [
      ...useStore.getState().search(q).map(i => ({ key: 'note/' + i.id, label: labelOf(i), meta: i.space as string })),
      ...live(biz.projects).filter(p => has(p.title, p.goal)).map(p => ({ key: 'projects/' + p.id, label: projectLabel(p), meta: 'Project' })),
      ...live(biz.contacts).filter(c => has(c.name, c.company, c.email)).map(c => ({ key: 'contacts/' + c.id, label: contactLabel(c), meta: 'Contact' })),
      ...live(biz.deals).filter(d => has(d.title, d.next)).map(d => ({ key: 'deals/' + d.id, label: d.title || 'Untitled deal', meta: 'Deal' })),
      ...live(biz.invoices).filter(i => has(i.number, i.billTo.name, i.billTo.company)).map(i => ({ key: 'invoices/' + i.id, label: i.number, meta: 'Invoice' })),
    ] : []),
  ].slice(0, 12)
  return (
    <Modal label="Search" className="palette" onClose={onClose}>
      <input autoFocus value={q} placeholder="Search notes, people, invoices" aria-label="Search" {...dirProps(q)} onChange={e => { setQ(e.target.value); setAt(0) }}
        onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); setAt(Math.max(0, Math.min(at + 1, hits.length - 1))) } if (e.key === 'ArrowUp') { e.preventDefault(); setAt(Math.max(at - 1, 0)) } if (e.key === 'Enter' && hits[at]) go(hits[at].key) }} />
      <ul>{hits.map((h, i) => <li key={h.key}><button className={i === at ? 'at' : ''} onClick={() => go(h.key)}><span {...dirProps(h.label)}>{h.label}</span><small>{h.meta}</small></button></li>)}{!hits.length && <li className="empty">Nothing matches.</li>}</ul>
    </Modal>
  )
}
