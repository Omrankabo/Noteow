import { useEffect, useState } from 'react'
import { loadKeep, loadPrefs, saveKeep, savePrefs, testReminder } from '../data/reminders'
import type { Prefs } from '../lib/remind'

export function Reminders({ say }: { say: (m: string) => void }) {
  const [p, setP] = useState<Prefs | null>(null), [keep, setKeep] = useState(false)
  useEffect(() => { void loadPrefs().then(setP); loadKeep().then(setKeep).catch(() => {}) }, [])
  if (!p) return null
  const fail = (e: unknown) => say(String(e))
  const set = (x: Partial<Prefs>) => { const n = { ...p, ...x }; setP(n); savePrefs(n).catch(fail) }
  const onOff = (label: string, on: boolean, f: (v: boolean) => void) => <div className="seg" role="group" aria-label={label}><button aria-pressed={!on} onClick={() => f(false)}>Off</button><button aria-pressed={on} onClick={() => f(true)}>On</button></div>
  return (
    <section><h2>Reminders</h2>
      <div className="set-row"><span>Show Windows notifications</span>{onOff('Reminders', p.on, on => set({ on }))}</div>
      {p.on && <>
        <div className="set-row"><label htmlFor="r-lead">For things with a time</label><select id="r-lead" className="field" value={p.lead} onChange={e => set({ lead: +e.target.value })}><option value={0}>On time</option><option value={10}>10 minutes before</option><option value={60}>1 hour before</option></select></div>
        <div className="set-row"><label htmlFor="r-day">For things with only a day, one list at</label><input id="r-day" type="time" className="field" value={p.morning} onChange={e => set({ morning: e.target.value })} /></div>
        <div className="set-row"><span>See what one looks like</span><button className="btn" onClick={() => testReminder().catch(fail)}>Send a test</button></div>
      </>}
      <div className="set-row"><span>Keep running when I close the window<br /><small>Reminders only arrive while Noteow runs. To quit, right-click its icon near the clock.</small></span>{onOff('Keep running', keep, on => { setKeep(on); saveKeep(on).catch(fail) })}</div>
    </section>
  )
}
