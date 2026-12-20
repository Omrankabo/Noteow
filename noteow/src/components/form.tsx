import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { SPACES, type SpaceName } from '../lib/types'
import { addDays, dueLabel } from '../lib/dates'
import { parseMoney, unitScale } from '../lib/business'
import { todayKey } from '../lib/hooks'
import { Icon } from './ui'

/** Native dialog: the browser keeps focus inside and returns it on close. Esc and a click outside call onClose. */
export function Modal({ label, onClose, children, className = '' }: { label: string; onClose: () => void; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  return <dialog ref={ref} className={`dialog ${className}`} aria-label={label} onCancel={e => { e.preventDefault(); onClose() }} onMouseDown={e => { if (e.target === ref.current) onClose() }}><div className="dialog-in">{children}</div></dialog>
}

export function Field({ label, children, wide }: { label: string; children: (id: string) => ReactNode; wide?: boolean }) {
  const id = useId()
  return <div className={`f ${wide ? 'wide' : ''}`}><label htmlFor={id}>{label}</label>{children(id)}</div>
}

export function SpacePicker({ value, onChange }: { value: SpaceName; onChange: (s: SpaceName) => void }) {
  return <div className="opts" role="group" aria-label="Space">{SPACES.map(s => <button type="button" key={s.name} className="opt" aria-pressed={value === s.name} onClick={() => onChange(s.name)}><span className="sw" style={{ background: `var(--${s.color})` }} />{s.name}</button>)}</div>
}

/** A day, with an optional time. Value is "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm". */
export function DuePicker({ value, onChange, found }: { value?: string; onChange: (v?: string) => void; found?: string | null }) {
  const today = todayKey(), tomorrow = addDays(today, 1), day = value?.slice(0, 10) ?? '', time = value?.slice(11) ?? ''
  const set = (d: string, t: string) => onChange(d ? (t ? `${d}T${t}` : d) : undefined)
  return (
    <div className="opts" role="group" aria-label="Date">
      {found && !value && <button type="button" className="opt found" title="From your text" onClick={() => onChange(found)}><Icon name="calendar" />{dueLabel(found, today)}</button>}
      <button type="button" className="opt" aria-pressed={day === today} onClick={() => set(day === today ? '' : today, time)}>Today</button>
      <button type="button" className="opt" aria-pressed={day === tomorrow} onClick={() => set(day === tomorrow ? '' : tomorrow, time)}>Tomorrow</button>
      <input type="date" className="field" aria-label="Pick a date" value={day} onChange={e => set(e.target.value, time)} />
      {day && <input type="time" className="field" aria-label="Time, optional" value={time} onChange={e => set(day, e.target.value)} />}
      {day && <button type="button" className="icon-btn" aria-label="Remove date" title="Remove date" onClick={() => onChange(undefined)}><Icon name="x" /></button>}
    </div>
  )
}

/** Keeps what you type until you leave the field, so "12." is not rewritten while typing. */
export function MoneyInput({ id, value, currency, onChange, label }: { id?: string; value: number; currency: string; onChange: (amount: number) => void; label?: string }) {
  const [text, setText] = useState<string | null>(null)
  const shown = value ? (value / unitScale(currency)).toFixed(Math.log10(unitScale(currency))) : ''
  return <input id={id} className="field num" inputMode="decimal" placeholder="0" aria-label={label} value={text ?? shown}
    onChange={e => { setText(e.target.value); const c = parseMoney(e.target.value, currency); if (c !== null) onChange(c); else if (!e.target.value.trim()) onChange(0) }} onBlur={() => setText(null)} />
}
export function NumInput({ id, value, onChange, label }: { id?: string; value: number; onChange: (n: number) => void; label?: string }) {
  const [text, setText] = useState<string | null>(null)
  return <input id={id} className="field num" inputMode="decimal" aria-label={label} value={text ?? String(value)}
    onChange={e => { setText(e.target.value); const n = Number(e.target.value); if (Number.isFinite(n) && n >= 0) onChange(n) }} onBlur={() => setText(null)} />
}
