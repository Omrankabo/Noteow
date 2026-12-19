import { useState } from 'react'
import { liveItems, useStore } from '../data/store'
import { Card, Icon, colorOf, dirProps } from '../components/ui'
import { labelOf } from '../lib/links'
import type { Item } from '../lib/types'
import { monthKey, monthLabel, shortDate } from '../lib/dates'
import { todayKey } from '../lib/hooks'

const SORTS = { date: 'Newest', time: 'Due date', title: 'Title', size: 'Length' } as const
type Sort = keyof typeof SORTS

export function Notes({ space, go, menu }: { space?: string; go: (h: string) => void; menu: (id: string, el: HTMLElement) => void }) {
  const items = liveItems(useStore(s => s.items)), today = todayKey()
  const [sort, setSort] = useState<Sort>('date'), [view, setView] = useState<'grid' | 'list'>('grid')
  const list = items.filter(i => !space || i.space === space).sort((a, b) =>
    sort === 'date' ? b.createdAt.localeCompare(a.createdAt) : sort === 'time' ? (a.dueAt ?? '9').localeCompare(b.dueAt ?? '9') : sort === 'title' ? labelOf(a).localeCompare(labelOf(b)) : b.body.length - a.body.length)
  const groups: [string, Item[]][] = sort === 'date' ? [...new Set(list.map(i => monthKey(i.createdAt)))].map(k => [monthLabel(k), list.filter(i => monthKey(i.createdAt) === k)]) : [['', list]]
  return (
    <>
      <div className="toolbar">
        <label className="inline">Sort by <select className="field" value={sort} onChange={e => setSort(e.target.value as Sort)}>{Object.entries(SORTS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <span className="grow" />
        <div className="seg" role="group" aria-label="View">{(['grid', 'list'] as const).map(v => <button key={v} aria-pressed={view === v} aria-label={v === 'grid' ? 'Cards' : 'List'} onClick={() => setView(v)}><Icon name={v} /></button>)}</div>
      </div>
      {!list.length && <p className="empty">No notes{space ? ` in ${space}` : ''} yet. Press Capture to write the first one.</p>}
      {groups.map(([label, arr]) => (
        <section key={label || 'all'}>
          {label && <h2 className="month-h">{label}</h2>}
          {view === 'grid'
            ? <div className="cards">{arr.map(i => <Card key={i.id} item={i} today={today} onOpen={() => go('note/' + i.id)} onMenu={el => menu(i.id, el)} />)}</div>
            : <ul className="rows full">{arr.map(i => <li key={i.id}><button onClick={() => go('note/' + i.id)}><span><i className={`sw ${colorOf(i.space)}`} /><span {...dirProps(labelOf(i))}>{labelOf(i)}</span></span><small>{i.space}, {shortDate(i.createdAt)}</small></button><button className="icon-btn" aria-label={`More actions for ${labelOf(i)}`} onClick={e => menu(i.id, e.currentTarget)}><Icon name="dots" /></button></li>)}</ul>}
        </section>
      ))}
    </>
  )
}
