import { useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState, type KeyboardEvent, type Ref } from 'react'
import { liveItems, useStore } from '../data/store'
import { cleanName, indexOf, labelOf, linkAt, parts } from '../lib/links'
import { normalize } from '../lib/normalize'
import type { SpaceName } from '../lib/types'
import { Icon, colorOf, dirProps } from './ui'

export interface LinkAreaHandle { focus(): void; startLink(): void; startTask(): void }
interface Choice { key: string; verb?: string; label: string; meta?: string; color?: string; run: () => void }

/** A text box where [[ offers your notes, and links are marked and can be opened. */
export function LinkArea({ value, onChange, className, placeholder, space, self, go, ref }: {
  value: string; onChange: (v: string) => void; className: string; placeholder: string; space: SpaceName; self?: string; go?: (h: string) => void; ref?: Ref<LinkAreaHandle>
}) {
  const items = useStore(s => s.items), add = useStore(s => s.add), listId = useId()
  const box = useRef<HTMLTextAreaElement>(null), mirror = useRef<HTMLDivElement>(null), touched = useRef(false)
  const [moved, setMoved] = useState(0) // counts scrolls, so the list follows the text
  const [caret, setCaret] = useState<number | null>(null), [at, setAt] = useState(0), [spot, setSpot] = useState<{ x: number; y: number } | null>(null)

  const type = (from: number, to: number, text: string) => {
    const t = box.current!; t.focus(); t.setSelectionRange(from, to)
    document.execCommand('insertText', false, text) // keeps Ctrl+Z working, unlike setting the value
    setCaret(t.selectionStart); setAt(0)
  }
  useImperativeHandle(ref, () => ({
    focus: () => { const t = box.current; t?.focus(); t?.setSelectionRange(t.value.length, t.value.length) },
    startLink: () => { const t = box.current!, p = touched.current ? t.selectionEnd : t.value.length; type(p, p, `${p && !/\s/.test(t.value[p - 1]) ? ' ' : ''}[[`) },
    startTask: () => { const v = box.current!.value; type(v.length, v.length, `${v && !v.endsWith('\n') ? '\n' : ''}- [ ] `) },
  }))

  const link = caret === null ? null : linkAt(value, caret), index = indexOf(items)
  const create = (name: string) => { const it = add({ title: cleanName(name), space }); return { it, ref: indexOf(useStore.getState().items).ref(it.id) ?? name } }
  const choices: Choice[] = []
  if (link?.open) {
    const q = normalize(link.query.trim()), insert = (name: string) => type(link.start, caret!, `[[${name}]]`)
    const found = liveItems(items).flatMap(i => { const r = index.ref(i.id); return r && i.id !== self && normalize(r).includes(q) ? [{ i, r, first: normalize(r).startsWith(q) }] : [] })
      .sort((a, b) => Number(b.first) - Number(a.first) || b.i.updatedAt.localeCompare(a.i.updatedAt)).slice(0, 6)
    choices.push(...found.map(({ i, r }) => ({ key: i.id, label: r, meta: i.space as string, color: colorOf(i.space), run: () => insert(r) })))
    if (cleanName(link.query) && !found.some(f => normalize(f.r) === q)) choices.push({ key: 'new', verb: 'New note', label: cleanName(link.query), run: () => insert(create(link.query).ref) })
  } else if (link && go) {
    const to = index.find(link.query)
    if (to && !to.deletedAt) { if (to.id !== self) choices.push({ key: 'open', verb: 'Open', label: labelOf(to), run: () => go('note/' + to.id) }) }
    else if (cleanName(link.query)) choices.push({ key: 'new', verb: 'Create note', label: cleanName(link.query), run: () => go('note/' + create(link.query).it.id) })
  }
  const shown = choices.length > 0, start = link?.start, sel = Math.min(at, choices.length - 1), picking = !!link?.open

  // The mirror holds the same text in the same place, so it can tell where the link sits on screen.
  useLayoutEffect(() => {
    if (!shown || start === undefined || !mirror.current) return setSpot(null)
    const walk = document.createTreeWalker(mirror.current, NodeFilter.SHOW_TEXT), range = document.createRange()
    let left = start, node = walk.nextNode()
    while (node && left >= node.textContent!.length) { left -= node.textContent!.length; node = walk.nextNode() }
    if (!node) return setSpot(null)
    range.setStart(node, left); range.setEnd(node, left + 1)
    const b = range.getBoundingClientRect(), h = choices.length * 36 + 10, below = b.bottom + 4
    setSpot({ x: Math.max(8, Math.min(b.left, innerWidth - 368)), y: below + h > innerHeight ? Math.max(8, b.top - h - 4) : below })
  }, [shown, start, value, choices.length, moved])
  useEffect(() => { const f = () => setMoved(n => n + 1); addEventListener('scroll', f, true); addEventListener('resize', f); return () => { removeEventListener('scroll', f, true); removeEventListener('resize', f) } }, [])

  const look = () => { const t = box.current!; setCaret(t.selectionStart === t.selectionEnd ? t.selectionStart : null) }
  const keys = (e: KeyboardEvent) => {
    // Enter in a checklist starts the next line; on an empty one it ends the list.
    if (e.key === 'Enter' && !(shown && picking) && !e.nativeEvent.isComposing && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      const t = box.current!, p = t.selectionStart, from = value.lastIndexOf('\n', p - 1) + 1, m = /^- \[[ xX]\] ?(.*)$/.exec(value.slice(from, p))
      if (m && p === t.selectionEnd) { e.preventDefault(); if (m[1].trim()) type(p, p, '\n- [ ] '); else { t.setSelectionRange(from, p); document.execCommand('delete') } return }
    }
    if (!shown || e.nativeEvent.isComposing) return
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setCaret(null) }
    if (!picking || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setAt((sel + (e.key === 'ArrowDown' ? 1 : choices.length - 1)) % choices.length) }
    if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); choices[sel].run() }
  }
  return (
    <div className="link-area">
      <div ref={mirror} className={`${className} mirror`} aria-hidden="true" {...dirProps(value)}>{parts(value).map((p, i) => ('name' in p ? <mark key={i} className={index.find(p.name)?.deletedAt === undefined && index.find(p.name) ? '' : 'gone'}>{p.raw}</mark> : p.text))}{'\u200b'}</div>
      <textarea ref={box} className={className} value={value} placeholder={placeholder} aria-label="Note" aria-autocomplete="list" aria-controls={shown ? listId : undefined} aria-activedescendant={shown && picking ? `${listId}-${sel}` : undefined} {...dirProps(value)}
        onChange={e => { onChange(e.target.value); setCaret(e.target.selectionStart); setAt(0) }} onKeyDown={keys} onBlur={() => setCaret(null)} onClick={look} onFocus={() => { touched.current = true }}
        onKeyUp={e => { if (/^(Arrow(Left|Right)|Home|End)$/.test(e.key) || (!picking && /^Arrow/.test(e.key))) look() }} />
      {shown && spot && <div className="menu link-menu" id={listId} role="listbox" aria-label="Notes" style={{ left: spot.x, top: spot.y }} onMouseDown={e => e.preventDefault()}>
        {choices.map((c, i) => <button type="button" key={c.key} id={`${listId}-${i}`} role="option" tabIndex={-1} aria-selected={picking && i === sel} onClick={c.run}>
          {c.color ? <i className={`sw ${c.color}`} /> : <Icon name={picking ? 'plus' : 'right'} />}{c.verb ? <span>{c.verb} <bdi>{c.label}</bdi></span> : <span {...dirProps(c.label)}>{c.label}</span>}{c.meta && <small>{c.meta}</small>}</button>)}
      </div>}
    </div>
  )
}

/** Read-only text whose links can be clicked. */
export function LinkedText({ text, go }: { text: string; go: (h: string) => void }) {
  const index = indexOf(useStore(s => s.items))
  return <>{parts(text).map((p, i) => { const to = 'name' in p ? index.find(p.name) : undefined; return to && !to.deletedAt ? <button key={i} className="linkish" onClick={() => go('note/' + to.id)}>{p.text}</button> : <span key={i}>{p.text}</span> })}</>
}
