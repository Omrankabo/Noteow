import { useEffect, useState } from 'react'

export function useHash(): [string, (h: string) => void] {
  const read = () => location.hash.replace(/^#\/?/, '') || 'today'
  const [h, setH] = useState(read)
  useEffect(() => { const f = () => setH(read()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  return [h, (x: string) => { location.hash = '#/' + x }]
}
export const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
