import { useState } from 'react'
import { live, uid, useBiz } from '../data/business'
import { Field } from '../components/form'
import { Icon, dirProps } from '../components/ui'
import { ROLES, contactLabel, money, statusOf, totals, type Contact } from '../lib/business'
import { todayKey } from '../lib/hooks'
import { liveItems, useStore } from '../data/store'
import { dueLabel } from '../lib/dates'
import { labelOf } from '../lib/links'
import { blankDeal } from './Deals'

export const blankContact = (): Contact => ({ id: uid(), createdAt: new Date().toISOString(), name: '', company: '', email: '', phone: '', address: '', role: 'Client', notes: '' })

export function Contacts({ id, go, say }: { id?: string; go: (h: string) => void; say: (m: string, undo?: () => void) => void }) {
  const { contacts, deals, invoices, projects, profile, saveContact, newInvoice, saveDeal } = useBiz()
  const items = useStore(s => s.items), [q, setQ] = useState('')
  const all = live(contacts).sort((a, b) => contactLabel(a).localeCompare(contactLabel(b)))
  const list = all.filter(c => `${c.name} ${c.company} ${c.email}`.toLowerCase().includes(q.toLowerCase()))
  const c = all.find(x => x.id === id), today = todayKey()
  const create = () => { const n = blankContact(); saveContact(n); go('contacts/' + n.id) }
  if (!all.length) return <div className="start"><h2>Keep clients in one place</h2><p>Add someone once and their name, company and address fill in on every invoice you write them.</p><button className="btn primary" onClick={create}>Add a contact</button></div>
  const set = (p: Partial<Contact>) => saveContact({ ...c!, ...p })
  const text = (label: string, k: 'name' | 'company' | 'email' | 'phone', type = 'text') => <Field label={label}>{f => <input id={f} type={type} className="field" value={c![k]} {...dirProps(c![k])} onChange={e => set({ [k]: e.target.value })} autoFocus={k === 'name' && !c!.name && !c!.company} />}</Field>
  const theirNotes = liveItems(items).filter(i => !i.done && i.people?.includes(c?.id ?? ''))
  const theirDeals = live(deals).filter(d => d.contactId === id), theirInvoices = live(invoices).filter(i => i.contactId === id)
  return (
    <div className="split">
      <section aria-label="All contacts">
        <input className="field" type="search" placeholder="Find a contact" aria-label="Find a contact" value={q} onChange={e => setQ(e.target.value)} />
        <ul className="rows pick">{list.map(x => <li key={x.id}><button aria-current={x.id === id ? 'true' : undefined} onClick={() => go('contacts/' + x.id)}><span {...dirProps(contactLabel(x))}>{contactLabel(x)}</span><small>{[x.name && x.company, x.role].filter(Boolean).join(', ')}</small></button></li>)}</ul>
        {!list.length && <p className="empty">No contact matches that.</p>}
      </section>
      {!c ? <p className="empty">Choose a contact to see their details, deals and invoices.</p> : <section className="panel" key={c.id}>
        <div className="head"><h2>{contactLabel(c)}</h2><div className="pager">
          <button className="btn" onClick={() => { const d = { ...blankDeal(), contactId: c.id }; saveDeal(d); go('deals/' + d.id) }}>New deal</button>
          <button className="btn" onClick={() => go('invoices/' + newInvoice({ contact: c }).id)}>New invoice</button>
          <button className="icon-btn danger" aria-label="Delete contact" title="Delete contact" onClick={() => { saveContact({ ...c, deletedAt: new Date().toISOString() }); go('contacts'); say(`Deleted ${contactLabel(c)}.`, () => saveContact({ ...c, deletedAt: undefined })) }}><Icon name="trash" /></button></div></div>
        <div className="form">
          {text('Name', 'name')}{text('Company', 'company')}{text('Email', 'email', 'email')}{text('Phone', 'phone', 'tel')}
          <Field label="Address" wide>{f => <textarea id={f} className="field" rows={2} value={c.address} {...dirProps(c.address)} onChange={e => set({ address: e.target.value })} />}</Field>
          <Field label="Type">{f => <select id={f} className="field" value={c.role} onChange={e => set({ role: e.target.value as Contact['role'] })}>{ROLES.map(r => <option key={r}>{r}</option>)}</select>}</Field>
          <Field label="Notes" wide>{f => <textarea id={f} className="field" rows={3} value={c.notes} {...dirProps(c.notes)} onChange={e => set({ notes: e.target.value })} />}</Field>
        </div>
        {theirNotes.length > 0 && <><h2>Working on</h2><ul className="rows">{theirNotes.map(i => <li key={i.id}><button onClick={() => go('note/' + i.id)}><span {...dirProps(labelOf(i))}>{labelOf(i)}</span><small>{[live(projects).find(p => p.id === i.project?.id)?.title ?? i.space, i.dueAt && dueLabel(i.dueAt, today)].filter(Boolean).join(', ')}</small></button></li>)}</ul></>}
        {theirDeals.length > 0 && <><h2>Deals</h2><ul className="rows">{theirDeals.map(d => <li key={d.id}><button onClick={() => go('deals/' + d.id)}><span>{d.title || 'Untitled deal'}</span><small>{d.stage}, {money(d.valueCents, profile.currency)}</small></button></li>)}</ul></>}
        {theirInvoices.length > 0 && <><h2>Invoices</h2><ul className="rows">{theirInvoices.map(i => <li key={i.id}><button onClick={() => go('invoices/' + i.id)}><span>{i.number}</span><small>{statusOf(i, today)}, {money(totals(i).total, i.currency)}</small></button></li>)}</ul></>}
      </section>}
    </div>
  )
}
