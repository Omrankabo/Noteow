import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'

/** Moving cards between columns, by dragging or with the left and right arrow keys. Built on pointer events,
 *  because the browser's own drag and drop does not reach the page inside the Windows desktop window.
 *  Columns need `data-col`. Spread `card(id, column)` on each card and open it with `click`. */
export function useCardDrag(cols: readonly string[], onMove: (id: string, col: string) => void) {
  const [over, setOver] = useState(''), drag = useRef<{ el: HTMLElement; x: number; y: number; far: boolean; col: string } | null>(null)
  const end = (id: string, from: string, drop: boolean) => {
    const d = drag.current; if (!d) return
    d.el.style.cssText = ''; setOver('')
    if (drop && d.far && d.col && d.col !== from) onMove(id, d.col)
    setTimeout(() => { drag.current = null }) // the click that follows still sees that this was a drag
  }
  return {
    over,
    click: (open: () => void) => () => { if (!drag.current?.far) open() },
    card: (id: string, from: string) => ({
      'data-card': id,
      onPointerDown: (e: PointerEvent<HTMLElement>) => { if (e.button || e.pointerType === 'touch') return; drag.current = { el: e.currentTarget, x: e.clientX, y: e.clientY, far: false, col: from }; e.currentTarget.setPointerCapture(e.pointerId) },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        const d = drag.current; if (!d) return
        const dx = e.clientX - d.x, dy = e.clientY - d.y
        if (!d.far && Math.hypot(dx, dy) < 5) return
        d.far = true
        d.el.style.cssText = `transform: translate(${dx}px, ${dy}px); position: relative; z-index: 2; pointer-events: none; cursor: grabbing; box-shadow: var(--lift)`
        d.col = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-col]')?.dataset.col ?? ''
        setOver(d.col)
      },
      onPointerUp: () => end(id, from, true),
      onPointerCancel: () => end(id, from, false),
      onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
        const to = cols[cols.indexOf(from) + (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : NaN)]
        if (!to) return
        e.preventDefault(); onMove(id, to)
        setTimeout(() => document.querySelector<HTMLElement>(`[data-card="${CSS.escape(id)}"]`)?.focus()) // it is a new element in the new column
      },
    }),
  }
}
