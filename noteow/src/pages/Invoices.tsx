import { live, uid, useBiz } from '../data/business'
import { Field, MoneyInput, NumInput } from '../components/form'
import { Icon, dirProps } from '../components/ui'
import { CURRENCIES, contactLabel, lineTotal, money, statusOf, totals, unitScale, type Invoice, type Line } from '../lib/business'
import { MONTHS, parseDay, shortDate } from '../lib/dates'
import { todayKey } from '../lib/hooks'

type Say = (m: string, undo?: () => void) => void
const full = (s: string) => { const d = parseDay(s); return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` }

export function Invoices({ go }: { go: (h: string) => void }) {
  const { invoices, newInvoice } = useBiz(), today = todayKey(), all = live(invoices)
  if (!all.length) return <div className="start"><h2>Write an invoice in a minute</h2><p>Pick a contact, list the work and print it or save it as a PDF. Numbers and totals are worked out for you.</p><div className="row"><button className="btn primary" onClick={() => go('invoices/' + newInvoice().id)}>New invoice</button><button className="btn" onClick={() => go('settings')}>Add your business details</button></div></div>
  const owed: Record<string, number> = {}
  all.filter(i => i.status === 'sent').forEach(i => { owed[i.currency] = (owed[i.currency] ?? 0) + totals(i).total })
  return (
    <>
      {Object.keys(owed).length > 0 && <p className="lead">You are owed <b>{Object.entries(owed).map(([c, v]) => money(v, c)).join(' and ')}</b>.</p>}
      <div className="scroll-x"><table className="table"><thead><tr><th>Number</th><th>Client</th><th>Issued</th><th>Due</th><th>Status</th><th className="num">Total</th></tr></thead>
        <tbody>{all.map(i => { const st = statusOf(i, today), who = i.billTo.name || i.billTo.company || 'No client yet'; return <tr key={i.id} onClick={() => go('invoices/' + i.id)}><td><button className="linkish" onClick={e => { e.stopPropagation(); go('invoices/' + i.id) }}>{i.number || 'No number'}</button></td><td {...dirProps(who)}>{who}</td><td>{shortDate(i.issued)}</td><td>{shortDate(i.due)}</td><td><span className={`status ${st}`}>{st}</span></td><td className="num">{money(totals(i).total, i.currency)}</td></tr> })}</tbody></table></div>
    </>
  )
}

export function InvoiceEditor({ id, go, say }: { id: string; go: (h: string) => void; say: Say }) {
  const { invoices, contacts, profile, saveInvoice } = useBiz(), today = todayKey()
  const inv = live(invoices).find(i => i.id === id)
  if (!inv) return <p className="empty">This invoice was deleted.</p>
  const set = (p: Partial<Invoice>) => saveInvoice({ ...inv, ...p })
  const setLine = (lid: string, p: Partial<Line>) => set({ lines: inv.lines.map(l => (l.id === lid ? { ...l, ...p } : l)) })
  // Amounts are whole smallest units, so changing to a currency with other decimals must rescale them.
  const setCurrency = (c: string) => { const k = unitScale(c) / unitScale(inv.currency); set({ currency: c, lines: inv.lines.map(l => ({ ...l, unitCents: Math.round(l.unitCents * k) })) }) }
  const t = totals(inv), draft = inv.status === 'draft', st = statusOf(inv, today)
  const clash = live(invoices).some(i => i.id !== id && i.number === inv.number)
  const missing = [!profile.name && 'your business name', !(inv.billTo.name || inv.billTo.company) && 'a client', !inv.number.trim() && 'an invoice number', clash && 'a number no other invoice uses', !inv.lines.some(l => l.desc.trim()) && 'at least one line of work'].filter(Boolean) as string[]
  // The page title becomes the suggested PDF file name.
  const print = () => { const old = document.title; document.title = inv.number; window.print(); document.title = old }
  return (
    <>
      <div className="toolbar no-print">
        <span className={`status ${st}`}>{st}</span><span className="grow" />
        <button className="icon-btn danger" aria-label="Delete invoice" title="Delete invoice" onClick={() => { saveInvoice({ ...inv, deletedAt: new Date().toISOString() }); go('invoices'); say(`Deleted ${inv.number}.`, () => saveInvoice({ ...inv, deletedAt: undefined })) }}><Icon name="trash" /></button>
        {draft ? <button className="btn" disabled={missing.length > 0} onClick={() => set({ status: 'sent' })}>Mark as sent</button>
          : <>{inv.status === 'sent' && <button className="btn" onClick={() => set({ status: 'draft' })}>Edit again</button>}<button className="btn" onClick={() => set({ status: inv.status === 'paid' ? 'sent' : 'paid' })}>{inv.status === 'paid' ? 'Mark as unpaid' : 'Mark as paid'}</button></>}
        <button className="btn primary" disabled={missing.length > 0} onClick={print}><Icon name="print" />Print or save PDF</button>
      </div>
      {missing.length > 0 && <p className="missing no-print">Still needs {missing.join(', ')}. {!profile.name && <button className="linkish" onClick={() => go('settings')}>Add your business details</button>}</p>}
      <div className={`inv ${draft ? '' : 'locked'}`}>
        {draft && <div className="form no-print">
          <Field label="Client" wide>{f => <select id={f} className="field" value={inv.contactId ?? ''} onChange={e => { const c = contacts.find(x => x.id === e.target.value); set({ contactId: c?.id, billTo: c ? { name: c.name, company: c.company, address: c.address, email: c.email } : inv.billTo }) }}><option value="">Not in contacts</option>{live(contacts).map(c => <option key={c.id} value={c.id}>{contactLabel(c)}</option>)}</select>}</Field>
          {(['name', 'company', 'email'] as const).map(k => <Field key={k} label={{ name: 'Client name', company: 'Company', email: 'Email' }[k]} wide={k === 'email'}>{f => <input id={f} className="field" value={inv.billTo[k]} {...dirProps(inv.billTo[k])} onChange={e => set({ billTo: { ...inv.billTo, [k]: e.target.value } })} />}</Field>)}
          <Field label="Address" wide>{f => <textarea id={f} className="field" rows={2} value={inv.billTo.address} {...dirProps(inv.billTo.address)} onChange={e => set({ billTo: { ...inv.billTo, address: e.target.value } })} />}</Field>
          <Field label="Invoice number">{f => <input id={f} className="field" value={inv.number} onChange={e => set({ number: e.target.value })} />}</Field>
          <Field label="Currency">{f => <select id={f} className="field" value={inv.currency} onChange={e => setCurrency(e.target.value)}>{CURRENCIES.map(c => <option key={c}>{c}</option>)}</select>}</Field>
          <Field label="Issued">{f => <input id={f} type="date" className="field" value={inv.issued} onChange={e => { if (e.target.value) set({ issued: e.target.value }) }} />}</Field>
          <Field label="Due">{f => <input id={f} type="date" className="field" value={inv.due} onChange={e => { if (e.target.value) set({ due: e.target.value }) }} />}</Field>
          <fieldset className="wide"><legend>Work</legend>
            {inv.lines.map((l, i) => <div className="line" key={l.id}>
              <input className="field" placeholder="Description" aria-label={`Line ${i + 1} description`} value={l.desc} {...dirProps(l.desc)} onChange={e => setLine(l.id, { desc: e.target.value })} />
              <div className="line-n"><NumInput label={`Line ${i + 1} quantity`} value={l.qty} onChange={qty => setLine(l.id, { qty })} /><span aria-hidden="true">×</span><MoneyInput label={`Line ${i + 1} price`} value={l.unitCents} currency={inv.currency} onChange={unitCents => setLine(l.id, { unitCents })} /><b>{money(lineTotal(l), inv.currency)}</b>
                <button type="button" className="icon-btn" aria-label={`Remove line ${i + 1}`} title="Remove line" onClick={() => set({ lines: inv.lines.filter(x => x.id !== l.id) })}><Icon name="x" /></button></div></div>)}
            <button type="button" className="btn" onClick={() => set({ lines: [...inv.lines, { id: uid(), desc: '', qty: 1, unitCents: 0 }] })}><Icon name="plus" />Add a line</button></fieldset>
          <Field label="Tax %">{f => <NumInput id={f} value={inv.taxRate} onChange={taxRate => set({ taxRate })} />}</Field>
          <Field label="Note to the client" wide>{f => <textarea id={f} className="field" rows={2} value={inv.notes} {...dirProps(inv.notes)} onChange={e => set({ notes: e.target.value })} />}</Field>
        </div>}
        <article className="sheet-inv" aria-label="Invoice preview">
          <header><div><strong>{profile.name || 'Your business name'}</strong><p>{[profile.address, profile.email, profile.phone, profile.taxId && `Tax ID ${profile.taxId}`].filter(Boolean).join('\n')}</p></div><div><h2>Invoice</h2><p>{inv.number}</p></div></header>
          <div className="inv-meta"><div><h3>Billed to</h3><p {...dirProps(contactLabel(inv.billTo))}>{[inv.billTo.name, inv.billTo.company, inv.billTo.address, inv.billTo.email].filter(Boolean).join('\n') || 'Client'}</p></div><dl><dt>Issued</dt><dd>{full(inv.issued)}</dd><dt>Due</dt><dd>{full(inv.due)}</dd></dl></div>
          <table><thead><tr><th>Description</th><th className="num">Qty</th><th className="num">Price</th><th className="num">Amount</th></tr></thead><tbody>{inv.lines.map(l => <tr key={l.id}><td {...dirProps(l.desc)}>{l.desc}</td><td className="num">{l.qty}</td><td className="num">{money(l.unitCents, inv.currency)}</td><td className="num">{money(lineTotal(l), inv.currency)}</td></tr>)}</tbody></table>
          <dl className="inv-total"><dt>Subtotal</dt><dd>{money(t.subtotal, inv.currency)}</dd>{inv.taxRate > 0 && <><dt>Tax {inv.taxRate}%</dt><dd>{money(t.tax, inv.currency)}</dd></>}<dt className="big">Total due</dt><dd className="big">{money(t.total, inv.currency)}</dd></dl>
          {(inv.notes || profile.payment) && <footer>{inv.notes && <p {...dirProps(inv.notes)}>{inv.notes}</p>}{profile.payment && <><h3>How to pay</h3><p>{profile.payment}</p></>}</footer>}
        </article>
      </div>
    </>
  )
}
