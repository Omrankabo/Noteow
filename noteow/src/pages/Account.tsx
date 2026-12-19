import { useEffect, useState } from 'react'
import { useCloud } from '../data/cloud'
import { Field } from '../components/form'

const ago = (t: number, now: number) => { const m = Math.floor((now - t) / 60_000); return m < 1 ? 'just now' : m === 1 ? 'a minute ago' : `${m} minutes ago` }

export function Account() {
  const c = useCloud(), [editing, setEditing] = useState(false), [now, setNow] = useState(() => Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 20_000); return () => clearInterval(t) }, [])
  if (!c.configured || editing) return <Keys onDone={() => setEditing(false)} cancel={c.configured} />
  const status = c.state === 'syncing' && !c.last ? 'Syncing' : c.state === 'offline' ? 'Offline. Changes are saved here and sync later.' : c.last ? `Synced ${ago(c.last, Math.max(now, c.last))}` : ''
  return (
    <section><h2>Sync</h2>
      {c.email ? <>
        <div className="set-row"><span>{c.email}{status && <><br /><small role="status">{status}</small></>}</span><span className="row"><button className="btn" disabled={c.state === 'syncing'} onClick={() => void c.sync()}>Sync now</button><button className="btn" onClick={() => void c.signOut()}>Sign out</button></span></div>
      </> : c.state === 'signing-in' ? <div className="set-row"><span role="status">Finish signing in in your browser</span><button className="btn" onClick={c.cancel}>Cancel</button></div>
        : <div className="set-row"><span>Keep notes, business records and pictures on all your devices</span><button className="btn primary" onClick={() => void c.signIn()}>Sign in with Google</button></div>}
      {c.problem && <p className="late" role="alert">{c.problem}</p>}
      {!c.email && c.state !== 'signing-in' && <p>Project {c.projectId}. <button className="linkish" onClick={() => setEditing(true)}>Change it</button></p>}
    </section>
  )
}

function Keys({ onDone, cancel }: { onDone: () => void; cancel: boolean }) {
  const setup = useCloud(s => s.setup)
  const [file, setFile] = useState<{ clientId: string; clientSecret: string } | null>(null), [project, setProject] = useState(''), [key, setKey] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const read = async (f?: File) => {
    setErr(''); setFile(null)
    if (!f) return
    try {
      const j = JSON.parse(await f.text()).installed
      if (!j?.client_id || !j.client_secret) throw Error()
      setFile({ clientId: j.client_id, clientSecret: j.client_secret }); setProject(j.project_id ?? '')
    } catch { setErr('That is not a desktop app key file. In Google Cloud, create an OAuth client of type "Desktop app" and download its JSON.') }
  }
  const save = async () => { if (!file) return; setBusy(true); try { await setup({ ...file, projectId: project, apiKey: key }); onDone() } catch (e) { setErr(String(e)) } setBusy(false) }
  return (
    <section><h2>Sync</h2><p>Sync uses your own Google project. Follow docs/GOOGLE-SETUP.md once, then add the two keys here.</p>
      <form className="form" onSubmit={e => { e.preventDefault(); void save() }}>
        <Field label="Desktop app key file (JSON)" wide>{f => <input id={f} type="file" accept=".json,application/json" className="field" onChange={e => void read(e.target.files?.[0])} />}</Field>
        <Field label="Firebase project ID">{f => <input id={f} className="field" value={project} spellCheck={false} onChange={e => setProject(e.target.value)} />}</Field>
        <Field label="Web API key">{f => <input id={f} className="field" value={key} spellCheck={false} autoComplete="off" onChange={e => setKey(e.target.value)} />}</Field>
        {err && <p className="late wide" role="alert">{err}</p>}
        <div className="row wide">{cancel && <button type="button" className="btn" onClick={onDone}>Cancel</button>}<button className="btn primary" disabled={busy || !file || !project.trim() || !key.trim()}>Save keys</button></div>
      </form>
    </section>
  )
}
