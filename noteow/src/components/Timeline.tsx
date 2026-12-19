import { useState, type ReactNode } from 'react'
import { hour12, time12 } from '../lib/dates'
import { Check, colorOf, dirProps } from './ui'

/** One thing on a day: a dated note, a deal's next step or an invoice. */
export interface Entry { id: string; at: string; text: string; meta: string; space?: string; done?: boolean; late?: boolean; open: () => void; toggle?: () => void }

function Row({ e }: { e: Entry }) {
  return (
    <div className={`tl-event ${e.space ? colorOf(e.space) : 'biz'}`}>
      {e.toggle && <Check done={!!e.done} label={`Done: ${e.text}`} onChange={e.toggle} />}
      <button className="tl-open" onClick={e.open}><span className={e.done ? 'done-text' : ''} {...dirProps(e.text)}>{e.text}</span><small className={e.late ? 'late' : ''}>{e.meta}</small></button>
    </div>
  )
}

export function Timeline({ date, entries, isToday }: { date: string; entries: Entry[]; isToday: boolean }) {
  const [open, setOpen] = useState<Set<string>>(new Set())
  const anytime = entries.filter(e => e.at.length <= 10)
  const timed = entries.filter(e => e.at.length > 10).sort((a, b) => a.at.localeCompare(b.at))
  const d = new Date(), now = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  const rows: ReactNode[] = []
  let run: number[] = []
  const flush = () => {
    if (!run.length) return
    const hours = run, key = `${date}-${hours[0]}`; run = []
    if (open.has(key)) hours.forEach(h => rows.push(<div className="tl-row free" key={`${key}-${h}`}><time>{hour12(h)}</time><span>free</span></div>))
    else rows.push(<div className="tl-row" key={key}><time>{hour12(hours[0])}</time><button className="tl-fold" onClick={() => setOpen(new Set(open).add(key))}>{hours.length} free hour{hours.length > 1 ? 's' : ''}</button></div>)
  }
  for (let h = 0; h < 24; h++) {
    const here = timed.filter(e => +e.at.slice(11, 13) === h), isNow = isToday && d.getHours() === h
    if (!here.length && !isNow) { run.push(h); continue }
    flush()
    const row = (e: Entry) => <div className="tl-row" key={e.id}><time>{time12(e.at)}</time><Row e={e} /></div>
    rows.push(...here.filter(e => !isNow || e.at.slice(11) < now).map(row))
    if (isNow) { rows.push(<div className="tl-row tl-now" key="now"><time>{time12(`${date}T${now}`)}</time><span>Now</span></div>); rows.push(...here.filter(e => e.at.slice(11) >= now).map(row)) }
  }
  flush()
  return (
    <div className="timeline">
      {anytime.length > 0 && <div className="tl-any">{anytime.map(e => <Row key={e.id} e={e} />)}</div>}
      {!entries.length && <p className="empty">Nothing planned. Give a note a date and it lands here.</p>}
      {(timed.length > 0 || isToday) && rows}
    </div>
  )
}
