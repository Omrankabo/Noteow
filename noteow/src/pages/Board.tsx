import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { liveItems, useStore } from '../data/store'
import { Icon, colorOf, dirProps } from '../components/ui'
import { CARD, layout, type Spot } from '../lib/board'
import { indexOf, labelOf } from '../lib/links'

// Where you moved cards to. Kept on this device only.
const KEY = 'noteow.board'
const readMoved = (): Record<string, Spot> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { return {} } }

export function Board({ focus, go }: { focus?: string; go: (h: string) => void }) {
  const all = useStore(s => s.items), index = indexOf(all), items = liveItems(all).filter(i => index.out(i.id).length || index.into(i.id).length)
  const [moved, setMoved] = useState(readMoved), [on, setOn] = useState(focus), [width] = useState(() => Math.max(560, innerWidth - 296))
  const drag = useRef<{ id: string; dx: number; dy: number; far: boolean } | null>(null), board = useRef<HTMLDivElement>(null)
  // Two notes that link to each other share one string.
  const shape = JSON.stringify([items.map(i => i.id), [...new Set(items.flatMap(i => index.out(i.id).map(o => [i.id, o.id].sort().join(' '))))].map(s => s.split(' '))])
  const { links, auto } = useMemo(() => { const [ids, links] = JSON.parse(shape) as [string[], [string, string][]]; return { links, auto: layout(ids, links, width) } }, [shape, width])
  useEffect(() => { if (focus) { const c = document.getElementById('card-' + focus); c?.scrollIntoView({ block: 'center', inline: 'center' }); c?.focus({ preventScroll: true }) } }, [focus])

  if (!items.length) return <div className="start"><h2>No linked notes yet</h2><p>Open a note, type [[ and pick another note. Linked notes hang here, joined by string.</p><button className="btn" onClick={() => go('notes')}>Open Notes</button></div>
  const at = (id: string) => moved[id] ?? auto.get(id)!
  const keep = (m: Record<string, Spot>) => { setMoved(m); localStorage.setItem(KEY, JSON.stringify(m)) }
  const place = (id: string, x: number, y: number) => ({ ...moved, [id]: { x: Math.max(0, Math.round(x)), y: Math.max(0, Math.round(y)) } })
  const point = (e: PointerEvent) => { const b = board.current!.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top } }
  const down = (e: PointerEvent, id: string) => { if (e.button) return; const p = point(e), s = at(id); drag.current = { id, dx: p.x - s.x, dy: p.y - s.y, far: false }; e.currentTarget.setPointerCapture(e.pointerId) }
  const move = (e: PointerEvent) => {
    const d = drag.current; if (!d) return
    const p = point(e), s = at(d.id)
    if (!d.far && Math.hypot(p.x - d.dx - s.x, p.y - d.dy - s.y) < 5) return
    d.far = true; setMoved(place(d.id, p.x - d.dx, p.y - d.dy))
  }
  const up = () => { if (drag.current?.far) keep(moved); setTimeout(() => { drag.current = null }) }
  const w = Math.max(...items.map(i => at(i.id).x)) + CARD.w, h = Math.max(...items.map(i => at(i.id).y)) + CARD.h
  const tack = (id: string) => { const s = at(id); return { x: s.x + CARD.w / 2, y: s.y + 8 } }
  return (
    <>
      <div className="toolbar"><button className="btn" disabled={!items.some(i => moved[i.id])} onClick={() => keep({})}><Icon name="grid" />Tidy up</button></div>
      <div className="cork" ref={board} style={{ width: w, height: h }}>
        <svg width={w} height={h + 60} aria-hidden="true">{links.map(([a, b]) => { const p = tack(a), q = tack(b), sag = Math.min(34, Math.hypot(p.x - q.x, p.y - q.y) * .1); return <path key={a + b} className={on === a || on === b ? 'on' : ''} d={`M${p.x} ${p.y}Q${(p.x + q.x) / 2} ${(p.y + q.y) / 2 + sag * 2} ${q.x} ${q.y}`} /> })}</svg>
        {items.map(i => { const s = at(i.id), label = labelOf(i), n = new Set([...index.out(i.id), ...index.into(i.id)]).size; return (
          <button key={i.id} id={'card-' + i.id} className={`cork-card ${colorOf(i.space)}`} style={{ left: s.x, top: s.y, width: CARD.w, height: CARD.h }} aria-label={`${label}, linked to ${n} ${n === 1 ? 'note' : 'notes'}`}
            onPointerDown={e => down(e, i.id)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClick={() => { if (!drag.current?.far) go('note/' + i.id) }}
            onFocus={() => setOn(i.id)} onPointerEnter={() => setOn(i.id)}
            onKeyDown={e => { const d = ({ ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] } as Record<string, number[]>)[e.key]; if (d) { e.preventDefault(); keep(place(i.id, s.x + d[0], s.y + d[1])) } }}>
            <i className="tack" /><span {...dirProps(label)}>{label}</span><small>{i.space}</small>
          </button>) })}
      </div>
    </>
  )
}
