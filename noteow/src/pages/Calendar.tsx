import { useState } from 'react'
import { liveItems, useStore } from '../data/store'
import { useAgenda } from '../data/agenda'
import { Icon, colorOf, dirProps } from '../components/ui'
import { labelOf } from '../lib/links'
import { Timeline } from '../components/Timeline'
import { MONTHS, dayKey, localDay, longDate } from '../lib/dates'
import { todayKey } from '../lib/hooks'

export function Calendar({ go }: { go: (h: string) => void }) {
  const items = liveItems(useStore(s => s.items)), agenda = useAgenda(go), today = todayKey(), now = new Date()
  const [cur, setCur] = useState({ y: now.getFullYear(), m: now.getMonth() }), [sel, setSel] = useState(today)
  const off = (new Date(cur.y, cur.m, 1).getDay() + 6) % 7, weeks = Math.ceil((off + new Date(cur.y, cur.m + 1, 0).getDate()) / 7)
  const step = (n: number) => { const d = new Date(cur.y, cur.m + n, 1); setCur({ y: d.getFullYear(), m: d.getMonth() }) }
  const wrote = items.filter(i => localDay(i.createdAt) === sel)
  return (
    <div className="cal">
      <section>
        <div className="head"><h2>{MONTHS[cur.m]} {cur.y}</h2><div className="pager"><button className="icon-btn" aria-label="Previous month" onClick={() => step(-1)}><Icon name="left" /></button><button className="btn" onClick={() => { setCur({ y: now.getFullYear(), m: now.getMonth() }); setSel(today) }}>Today</button><button className="icon-btn" aria-label="Next month" onClick={() => step(1)}><Icon name="right" /></button></div></div>
        <div className="month">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <div className="dow" key={d}>{d}</div>)}
          {Array.from({ length: weeks * 7 }, (_, i) => { const d = new Date(cur.y, cur.m, 1 - off + i), k = dayKey(d), es = agenda(k); return (
            <button key={k} className={`day ${d.getMonth() !== cur.m ? 'out' : ''} ${k === today ? 'today' : ''}`} aria-pressed={k === sel} aria-label={`${longDate(k)}, ${es.length} planned`} onClick={() => setSel(k)}>
              <b>{d.getDate()}</b><span>{es.slice(0, 6).map(e => <i key={e.id} className={e.space ? colorOf(e.space) : 'biz'} />)}</span></button>) })}
        </div>
      </section>
      <section className="panel">
        <h2>{longDate(sel)}</h2>
        <Timeline date={sel} entries={agenda(sel)} isToday={sel === today} />
        {wrote.length > 0 && <><h2>Written this day</h2><ul className="rows">{wrote.map(i => <li key={i.id}><button onClick={() => go('note/' + i.id)}><span {...dirProps(labelOf(i))}>{labelOf(i)}</span><small>{i.space}</small></button></li>)}</ul></>}
      </section>
    </div>
  )
}
