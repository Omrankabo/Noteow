import { live, uid, useBiz } from '../data/business'
import { useCardDrag } from '../components/useCardDrag'
import { Field, Modal, MoneyInput } from '../components/form'
import { TEMPLATES, projectLabel } from '../lib/projects'
import { newProject } from './Projects'
import { STAGES, contactLabel, money, type Deal } from '../lib/business'
import { shortDate } from '../lib/dates'
import { todayKey } from '../lib/hooks'

export const blankDeal = (): Deal => ({ id: uid(), createdAt: new Date().toISOString(), title: '', stage: 'Lead', valueCents: 0, next: '' })

export function Deals({ id, go, say }: { id?: string; go: (h: string) => void; say: (m: string, undo?: () => void) => void }) {
  const { deals, contacts, profile, projects, saveDeal, saveProject, newInvoice } = useBiz()
  const all = live(deals), people = live(contacts), d = all.find(x => x.id === id), today = todayKey()
  const set = (p: Partial<Deal>) => saveDeal({ ...d!, ...p })
  const drag = useCardDrag(STAGES, (id, stage) => { const x = all.find(y => y.id === id); if (x) saveDeal({ ...x, stage: stage as Deal['stage'] }) })
  const who = (x: Deal) => { const c = people.find(p => p.id === x.contactId); return c ? contactLabel(c) : '' }
  const project = d && live(projects).find(p => p.dealId === d.id)
  const open = (x: Deal) => x.stage !== 'Won' && x.stage !== 'Lost'
  if (!all.length) return <div className="start"><h2>Follow every quote to an answer</h2><p>A deal holds the value, who it is for and the next step. Give the step a date and it shows up on Today.</p><button className="btn primary" onClick={() => { const n = blankDeal(); saveDeal(n); go('deals/' + n.id) }}>Add a deal</button></div>
  return (
    <>
      <div className="board">
        {STAGES.map(st => { const col = all.filter(x => x.stage === st); return (
          <section key={st} aria-label={st} data-col={st} className={drag.over === st ? 'over' : ''}>
            <div className="head"><h2>{st}</h2>{col.length > 0 && <small>{money(col.reduce((s, x) => s + x.valueCents, 0), profile.currency)}</small>}</div>
            {col.map(x => <button key={x.id} className="deal" {...drag.card(x.id, st)} onClick={drag.click(() => go('deals/' + x.id))}>
              <b>{x.title || 'Untitled deal'}</b>{who(x) && <span>{who(x)}</span>}<span className="num">{money(x.valueCents, profile.currency)}</span>
              {x.next && <small className={x.nextDate && x.nextDate < today && open(x) ? 'late' : ''}>{x.next}{x.nextDate ? `, ${shortDate(x.nextDate)}` : ''}</small>}</button>)}
          </section>) })}
      </div>
      {d && <Modal label="Deal" onClose={() => go('deals')}>
        <form className="form" onSubmit={e => { e.preventDefault(); go('deals') }}>
          <Field label="Deal" wide>{f => <input id={f} className="field" value={d.title} placeholder="What you are selling" onChange={e => set({ title: e.target.value })} />}</Field>
          <Field label="Contact">{f => <select id={f} className="field" value={d.contactId ?? ''} onChange={e => set({ contactId: e.target.value || undefined })}><option value="">No contact</option>{people.map(p => <option key={p.id} value={p.id}>{contactLabel(p)}</option>)}</select>}</Field>
          <Field label="Stage">{f => <select id={f} className="field" value={d.stage} onChange={e => set({ stage: e.target.value as Deal['stage'] })}>{STAGES.map(s => <option key={s}>{s}</option>)}</select>}</Field>
          <Field label={`Value (${profile.currency})`}>{f => <MoneyInput id={f} value={d.valueCents} currency={profile.currency} onChange={v => set({ valueCents: v })} />}</Field>
          <Field label="Next step on">{f => <input id={f} type="date" className="field" value={d.nextDate ?? ''} onChange={e => set({ nextDate: e.target.value || undefined })} />}</Field>
          <Field label="Next step" wide>{f => <input id={f} className="field" value={d.next} placeholder="Call about the quote" onChange={e => set({ next: e.target.value })} />}</Field>
          <div className="row wide">
            <button type="button" className="btn quiet danger" onClick={() => { saveDeal({ ...d, deletedAt: new Date().toISOString() }); go('deals'); say(`Deleted "${d.title || 'Untitled deal'}".`, () => saveDeal({ ...d, deletedAt: undefined })) }}>Delete</button><span className="grow" />
            {project ? <button type="button" className="btn" title={projectLabel(project)} onClick={() => go('projects/' + project.id)}>Open project</button>
              : d.stage === 'Won' && <button type="button" className="btn" onClick={() => { const p = newProject({ title: d.title || 'Untitled project', dealId: d.id }, TEMPLATES['Client job']); saveProject(p); go('projects/' + p.id) }}>Start project</button>}
            <button type="button" className="btn" onClick={() => go('invoices/' + newInvoice({ deal: d, contact: people.find(p => p.id === d.contactId) }).id)}>Invoice this</button>
            <button className="btn primary">Done</button></div>
        </form></Modal>}
    </>
  )
}
