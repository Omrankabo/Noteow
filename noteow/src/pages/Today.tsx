import { useEffect, useState } from 'react'
import { liveItems, useStore } from '../data/store'
import { useAgenda } from '../data/agenda'
import { Card, Icon, dirProps } from '../components/ui'
import { labelOf } from '../lib/links'
import { Timeline } from '../components/Timeline'
import { DOW_FULL, addDays, daysBetween, longDate, parseDay } from '../lib/dates'
import { todayKey } from '../lib/hooks'

export function Today({ go, menu }: { go: (h: string) => void; menu: (id: string, el: HTMLElement) => void }) {
  const all = liveItems(useStore(s => s.items)), agenda = useAgenda(go), today = todayKey()
  const [idx, setIdx] = useState(0), [sel, setSel] = useState(today)
  const pinned = all.filter(i => i.pinned), n = pinned.length, cur = n ? idx % n : 0
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!n || document.querySelector('dialog[open]') || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName ?? '')) return
      if (e.key === 'ArrowRight') setIdx(i => (i + 1) % n)
      if (e.key === 'ArrowLeft') setIdx(i => (i - 1 + n) % n)
    }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [n])
  const back = all.filter(i => !i.pinned && !i.dueAt && daysBetween(i.updatedAt, today) >= 14).sort((a, b) => a.updatedAt.localeCompare(b.updatedAt)).slice(0, 3)
  const recent = all.filter(i => !i.pinned && daysBetween(i.createdAt, today) <= 7).slice(0, 4)
  return (
    <div className="today">
      <section className="panel" aria-labelledby="t-day">
        <h2 id="t-day">{sel === today ? 'Your day' : longDate(sel)}</h2>
        <div className="days" role="group" aria-label="Choose a day">
          {Array.from({ length: 7 }, (_, i) => addDays(today, i)).map(k => { const d = parseDay(k), has = agenda(k).some(e => !e.done); return <button key={k} aria-pressed={sel === k} aria-label={longDate(k)} onClick={() => setSel(k)}><span>{DOW_FULL[d.getDay()].slice(0, 3)}</span><b>{d.getDate()}</b><i className={has ? 'has' : ''} /></button> })}
        </div>
        <Timeline date={sel} entries={agenda(sel)} isToday={sel === today} />
      </section>
      <div className="today-side">
        <section aria-labelledby="t-pin">
          <div className="head"><h2 id="t-pin">Pinned</h2>{n > 1 && <div className="pager"><button className="icon-btn" aria-label="Previous pinned note" onClick={() => setIdx((cur - 1 + n) % n)}><Icon name="left" /></button><span>{cur + 1} of {n}</span><button className="icon-btn" aria-label="Next pinned note" onClick={() => setIdx((cur + 1) % n)}><Icon name="right" /></button></div>}</div>
          {n === 0 && <p className="empty">Pin a note from its menu to keep it in front of you.</p>}
          {n > 0 && <div className="stack">{pinned.map((it, i) => { const k = (i - cur + n) % n, s = Math.min(k, 2); return <div key={it.id} inert={k > 0} className="stack-card" style={{ transform: `translate(${s * 10}px,${s * 10}px) rotate(${[-0.6, 0.6, 1.2][s]}deg)`, zIndex: n - k, opacity: k > 2 ? 0 : 1 }}><Card item={it} today={today} onOpen={() => go('note/' + it.id)} onMenu={el => menu(it.id, el)} /></div> })}</div>}
        </section>
        {back.length > 0 && <section aria-labelledby="t-back"><h2 id="t-back">Back on your desk</h2><ul className="rows">{back.map(i => <li key={i.id}><button onClick={() => go('note/' + i.id)}><span {...dirProps(labelOf(i))}>{labelOf(i)}</span><small>untouched for {daysBetween(i.updatedAt, today)} days</small></button></li>)}</ul></section>}
        {recent.length > 0 && <section aria-labelledby="t-new"><h2 id="t-new">Just captured</h2><ul className="rows">{recent.map(i => <li key={i.id}><button onClick={() => go('note/' + i.id)}><span {...dirProps(labelOf(i))}>{labelOf(i)}</span><small>{i.space}</small></button></li>)}</ul></section>}
      </div>
    </div>
  )
}
