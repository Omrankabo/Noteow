import { useEffect, useState } from 'react'
import { useBiz } from '../data/business'
import { useStore } from '../data/store'
import { isDesktop } from '../data/storage'
import { Reminders } from './Reminders'
import { Account } from './Account'
import { Field, NumInput } from '../components/form'
import { CURRENCIES, type Profile } from '../lib/business'
import { getLang, getModel, setLang, setModel, voiceStatus, type VoiceStatus } from '../lib/voice'

export function Settings({ say }: { say: (m: string) => void }) {
  const items = useStore(s => s.items), clear = useStore(s => s.clearSamples), { profile, saveProfile, contacts, deals, invoices, projects } = useBiz()
  const samples = items.filter(i => i.id.startsWith('seed-')).length
  const set = (p: Partial<Profile>) => saveProfile({ ...profile, ...p })
  const backup = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ notes: items, contacts, deals, invoices, projects, profile }, null, 2)], { type: 'application/json' }))
    Object.assign(document.createElement('a'), { href: url, download: 'noteow-backup.json' }).click(); URL.revokeObjectURL(url)
  }
  const text = (label: string, k: 'name' | 'email' | 'phone' | 'taxId') => <Field label={label}>{f => <input id={f} className="field" value={profile[k]} onChange={e => set({ [k]: e.target.value })} />}</Field>
  return (
    <div className="settings">
      <section><h2>Your business</h2><p>Printed at the top of every invoice.</p>
        <div className="form">{text('Business name', 'name')}{text('Email', 'email')}{text('Phone', 'phone')}{text('Tax ID', 'taxId')}
          <Field label="Address" wide>{f => <textarea id={f} className="field" rows={2} value={profile.address} onChange={e => set({ address: e.target.value })} />}</Field>
          <Field label="Currency">{f => <select id={f} className="field" value={profile.currency} onChange={e => set({ currency: e.target.value })}>{CURRENCIES.map(c => <option key={c}>{c}</option>)}</select>}</Field>
          <Field label="Usual tax %">{f => <NumInput id={f} value={profile.taxRate} onChange={taxRate => set({ taxRate })} />}</Field>
          <Field label="Days to pay">{f => <NumInput id={f} value={profile.termsDays} onChange={n => set({ termsDays: Math.round(n) })} />}</Field>
          <Field label="How clients pay you" wide>{f => <textarea id={f} className="field" rows={3} value={profile.payment} onChange={e => set({ payment: e.target.value })} />}</Field></div></section>
      {isDesktop && <Account />}
      {isDesktop && <Reminders say={say} />}
      {isDesktop && <VoiceSettings say={say} />}
      <section><h2>Data</h2>
        <div className="set-row"><span>Download a backup of everything</span><button className="btn" onClick={backup}>Download</button></div>
        {samples > 0 && <div className="set-row"><span>Remove the {samples} sample notes</span><button className="btn" onClick={() => { clear(); say('Sample notes removed.') }}>Remove</button></div>}</section>
      <section><h2>Shortcuts</h2><dl className="keys"><dt>Capture</dt><dd>Ctrl Space</dd>{isDesktop && <><dt>Hold to talk, from any app</dt><dd>Ctrl Alt Space</dd></>}<dt>Search</dt><dd>Ctrl K</dd><dt>Link to a note, while writing</dt><dd>[[</dd><dt>Move a card on a board</dt><dd>Drag, or arrow keys</dd></dl></section>
      <section><h2>Agents</h2><p>No agent connected. When you add one, it runs on this laptop.</p></section>
    </div>
  )
}

function VoiceSettings({ say }: { say: (m: string) => void }) {
  const [vs, setVs] = useState<VoiceStatus | null>(null), [lang, setL] = useState('auto'), [model, setM] = useState('base')
  useEffect(() => { const quiet = () => {}; voiceStatus().then(setVs).catch(quiet); getLang().then(setL).catch(quiet); getModel().then(setM).catch(quiet) }, [])
  const missing = vs && [!vs.hasProgram && 'whisper-cli.exe', !vs.hasModel && 'a ggml model file'].filter(Boolean).join(' and ')
  return (
    <section><h2>Voice notes</h2>
      {missing && <p>Not set up. Put {missing} in {vs.dir}</p>}
      <div className="set-row"><span>Language you speak</span><div className="seg" role="group" aria-label="Language">{[['auto', 'Auto'], ['en', 'English'], ['ar', 'Arabic']].map(([k, l]) => <button key={k} aria-pressed={lang === k} onClick={() => { setL(k); setLang(k).catch(e => say(String(e))) }}>{l}</button>)}</div></div>
      <div className="set-row"><span>Transcription</span><div className="seg" role="group" aria-label="Transcription">{[['base', 'Faster'], ['small', 'More accurate']].map(([k, l]) => { const have = !!vs?.models.some(m => m.includes(k)); return <button key={k} aria-pressed={model === k} disabled={!have} title={have ? undefined : 'Not installed'} onClick={() => { setM(k); setModel(k).catch(e => say(String(e))) }}>{l}</button> })}</div></div>
    </section>
  )
}
