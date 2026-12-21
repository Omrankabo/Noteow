import { useState } from 'react'
import { live, uid, useBiz } from '../data/business'
import { contactLabel } from '../lib/business'
import { Icon, dirProps } from './ui'

/** Names of the people on a note. People who were deleted from Contacts are left out. */
export function usePeople() {
  const contacts = useBiz(s => s.contacts)
  return (ids?: string[]) => live(contacts).filter(c => ids?.includes(c.id))
}

const NEW = '+new'
/** Choose from Contacts, or type a new name, which is added to Contacts as a teammate. */
export function PeoplePicker({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  const { contacts, saveContact } = useBiz(), [name, setName] = useState<string | null>(null)
  const all = live(contacts).sort((a, b) => contactLabel(a).localeCompare(contactLabel(b))), on = all.filter(c => value.includes(c.id)), rest = all.filter(c => !value.includes(c.id))
  const add = () => {
    const n = name?.trim(); setName(null); if (!n) return
    const same = all.find(c => contactLabel(c).toLowerCase() === n.toLowerCase()), id = same?.id ?? uid()
    if (!same) saveContact({ id, createdAt: new Date().toISOString(), name: n, company: '', email: '', phone: '', address: '', role: 'Teammate', notes: '' })
    onChange([...new Set([...value, id])])
  }
  return (
    <div className="opts">
      {on.map(c => <button type="button" key={c.id} className="opt" aria-label={`Remove ${contactLabel(c)}`} title="Remove" onClick={() => onChange(value.filter(x => x !== c.id))}><span {...dirProps(contactLabel(c))}>{contactLabel(c)}</span><Icon name="x" /></button>)}
      {name !== null ? <input className="field tag-in" autoFocus aria-label="Name" placeholder="Name" value={name} {...dirProps(name)} onChange={e => setName(e.target.value)} onBlur={add} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add() } if (e.key === 'Escape') { e.preventDefault(); setName(null) } }} />
        : rest.length ? <select className="field" aria-label="Add a person" value="" onChange={e => (e.target.value === NEW ? setName('') : onChange([...value, e.target.value]))}><option value="" hidden>Add a person</option>{rest.map(c => <option key={c.id} value={c.id}>{contactLabel(c)}</option>)}<option value={NEW}>Someone new</option></select>
          : <button type="button" className="opt" onClick={() => setName('')}><Icon name="plus" />Add a person</button>}
    </div>
  )
}
