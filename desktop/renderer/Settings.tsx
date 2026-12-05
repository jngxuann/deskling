import { useEffect, useState } from 'react'
import { ArrowUpRight, AudioLines, Camera, ChartNoAxesColumn, Leaf, ScanLine, Smile } from 'lucide-react'
import { desk, reminderNames } from './bridge'
import type { Accessory, Kind, Preferences, Snapshot, Tab } from './bridge'
import { integerLimits } from '../core.mjs'
import { desktopPets, PetArt } from './PetArt'
import { CameraPage } from './CameraPage'
import { Progress } from './Progress'
import { useDesktopVoice } from './voice'

const tabs = [
  { name: 'Camera', icon: Camera },
  { name: 'Pet', icon: Smile }, { name: 'Reminders', icon: ScanLine },
  { name: 'Audio', icon: AudioLines }, { name: 'Progress', icon: ChartNoAxesColumn },
] as const
const time = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', month: 'short', day: 'numeric' })

function set(key: keyof Preferences, value: string | number | boolean) {
  return desk.action({ type: 'preference', key, value })
}

function Toggle({ setting, value, label }: { setting: keyof Preferences; value: boolean; label: string }) {
  return <label className="desk-toggle">
    <input type="checkbox" checked={value} onChange={(event) => void set(setting, event.target.checked)} />
    <span>{label}</span>
  </label>
}

function NumberSetting({ prefs, setting, label, unit }: { prefs: Preferences; setting: keyof typeof integerLimits; label: string; unit: string }) {
  const [min, max] = integerLimits[setting]
  const [draft, setDraft] = useState(String(prefs[setting]))
  const [error, setError] = useState('')
  useEffect(() => { setDraft(String(prefs[setting])) }, [prefs[setting]])

  function commit() {
    const value = Number(draft)
    if (!/^\d+$/.test(draft.trim()) || !Number.isInteger(value) || value < min || value > max) {
      setError(`Enter a whole number from ${min} to ${max} ${unit}.`)
      return
    }
    setError('')
    void set(setting, value)
  }
  return <div className="desk-field">
    <label htmlFor={setting}>{label} <small>({unit})</small></label>
    <input id={setting} inputMode="numeric" type="text" value={draft} onChange={(event) => setDraft(event.target.value)}
      aria-invalid={!!error} onBlur={commit} onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur() }} />
    {error && <p role="alert">{error}</p>}
  </div>
}

function PetSettings({ state }: { state: Snapshot }) {
  const p = state.prefs
  const [selectedPet, setSelectedPet] = useState(p['pet.id'])
  const [url, setUrl] = useState(p['app.webUrl'])
  const [error, setError] = useState('')
  const name = p['pet.name'].trim() || desktopPets.find((pet) => pet.id === selectedPet)!.name
  const display = state.displays.some(({ id }) => id === p['pet.display']) ? p['pet.display'] : 'primary'
  return <>
    <div className="desk-page-heading"><div><h1>Pet</h1><p>Choose who keeps you company at your desk.</p></div></div>
    <div className="desk-custom-grid">
      <section className="desk-card">
        <fieldset className="desk-pet-choices">
          <legend>Choose a pet</legend>
          {desktopPets.map((pet) => <label key={pet.id} className="pet-choice">
            <input type="radio" name="desktop-pet" checked={pet.id === selectedPet} onChange={() => {
              setSelectedPet(pet.id)
              void set('pet.id', pet.id)
            }} />
            <span><PetArt id={pet.id} accessory="none" small /><strong>{pet.species}</strong></span>
          </label>)}
        </fieldset>
        <div className="desk-field">
          <label htmlFor="pet-name">Name your pet</label>
          <input id="pet-name" defaultValue={p['pet.name']} maxLength={24} placeholder={name}
            onChange={(event) => { void set('pet.name', event.target.value) }} />
        </div>
        <div className="desk-field">
          <label htmlFor="accessory">Accessory</label>
          <select id="accessory" value={p['pet.accessory']} onChange={(event) => void set('pet.accessory', event.target.value as Accessory)}>
            <option value="none">None</option><option value="bow">Bow</option><option value="leaf">Leaf</option><option value="star">Star</option>
          </select>
        </div>
      </section>
      <section className="desk-card desk-pet-preview" aria-label="Pet preview">
        <PetArt id={selectedPet} accessory={p['pet.accessory']} />
        <strong>{name}</strong>
      </section>
    </div>
    <section className="desk-card">
      <h2>Taskbar pet</h2>
      <p>Your pet appears above the taskbar when you minimize Deskling or switch to another app.</p>
      <Toggle setting="pet.walk" value={p['pet.walk']} label="Walk along the taskbar" />
      <div className="desk-field">
        <label htmlFor="pet-display">Pet display</label>
        <select id="pet-display" value={display} onChange={(event) => void set('pet.display', event.target.value)}>
          <option value="primary">Primary display</option>
          {state.displays.map(({ id, label }, index) => <option key={id} value={id}>{index + 1} · {label}</option>)}
        </select>
      </div>
    </section>
    <section className="desk-card">
      <h2>Desk photo advice</h2>
      <p>Open Deskling’s website to get a suggestion for your desk photo.</p>
      <form className="desk-weburl" onSubmit={async (event) => {
        event.preventDefault()
        const receipt = await set('app.webUrl', url)
        if (typeof receipt === 'object' && (receipt.prefs['app.webUrl'] || !url.trim())) {
          setUrl(receipt.prefs['app.webUrl']); setError('')
        } else setError('Enter the HTTPS address of the deployed Deskling site.')
      }}>
        <label htmlFor="desk-web-url">Deskling website URL</label>
        <input id="desk-web-url" type="text" inputMode="url" value={url} placeholder="https://deskling.example" onChange={(event) => setUrl(event.target.value)} />
        <button className="button secondary">Save URL</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {p['app.webUrl'] && <button className="button primary" onClick={() => void desk.action({ type: 'deskHelp' })}>Help me adjust my desk <ArrowUpRight /></button>}
    </section>
  </>
}

function Reminders({ state }: { state: Snapshot }) {
  const p = state.prefs
  return <>
    <div className="desk-page-heading">
      <div><h1>Reminders</h1><p>Turn on the checks that fit your workday.</p></div>
      <button className="button secondary" onClick={() => void desk.action({ type: 'pause' })}>{state.paused ? 'Resume reminders' : 'Pause reminders'}</button>
    </div>
    <section className="desk-card">
      <div className="desk-card-title"><h2>Posture</h2><Toggle setting="posture.enabled" label="Enable posture" value={p['posture.enabled']} /></div>
      <p>Start the camera and calibrate from the Camera page. Nudges happen automatically.</p>
      <div className="desk-field-row">
        <NumberSetting setting="posture.sustain" prefs={p} label="Lean before a nudge" unit="seconds" />
        <NumberSetting setting="posture.cooldown" prefs={p} label="Nudge cooldown" unit="seconds" />
      </div>
    </section>
    {(['water', 'eye', 'movement'] as Kind[]).map((kind) => {
      const row = state.pending[kind]
      const due = state.due[kind]
      const next = row ? row.showAt > Date.now() ? 'Snoozed until ' + time.format(row.showAt) : 'Reminder pending'
        : due ? 'Next due ' + time.format(due) : 'Off'
      return <section className="desk-card" key={kind}>
        <div className="desk-card-title">
          <h2>{reminderNames[kind]}</h2>
          <Toggle setting={`${kind}.enabled`} label={`Enable ${reminderNames[kind].toLowerCase()}`} value={p[`${kind}.enabled`]} />
        </div>
        <p>{state.paused && p[`${kind}.enabled`] ? 'Paused' : next}</p>
        <div className="desk-field-row">
          <NumberSetting setting={`${kind}.interval`} prefs={p} label="Reminder interval" unit="minutes" />
          {kind === 'eye' && <NumberSetting setting="eye.duration" prefs={p} label="Break duration" unit="seconds" />}
        </div>
        {kind === 'water' && <>
          <Toggle setting="water.camera" label="Offer a camera check" value={p['water.camera']} />
          <p>Looks for a sip-like motion with a cup or bottle. You confirm separately before it’s recorded.</p>
        </>}
        {kind === 'eye' && <>
          <Toggle setting="eye.camera" label="Offer a camera check" value={p['eye.camera']} />
          <p>Estimates looking-away time from head direction. A timed break without a camera is also available.</p>
        </>}
      </section>
    })}
  </>
}

function AudioSettings({ state }: { state: Snapshot }) {
  const p = state.prefs
  const voice = useDesktopVoice(p['voice.enabled'], p['voice.muted'], p['voice.volume'])
  return <>
    <div className="desk-page-heading"><div><h1>Audio</h1><p>Choose how your pet delivers reminders.</p></div></div>
    <section className="desk-card">
      <fieldset className="desk-audio-mode">
        <legend>Reminder delivery</legend>
        <label><input type="radio" name="voice" checked={!p['voice.enabled']} onChange={() => void set('voice.enabled', false)} /> Text only</label>
        <label><input type="radio" name="voice" checked={p['voice.enabled']} onChange={() => void set('voice.enabled', true)} /> Text + voice</label>
      </fieldset>
      <div className="desk-field">
        <label htmlFor="voice-volume">Volume · {p['voice.volume']}%</label>
        <input id="voice-volume" type="range" min={0} max={100} value={p['voice.volume']} onChange={(event) => void set('voice.volume', Number(event.target.value))} />
      </div>
      <button className="button secondary" disabled={!p['voice.enabled'] || p['voice.muted']}
        onClick={() => voice.speaking ? voice.stop() : void voice.say('Hi, I’m your Deskling. I’ll be here when you need a little break.')}>
        {voice.speaking ? 'Stop preview' : 'Preview voice'}
      </button>
      {p['voice.muted'] && <button className="button secondary" onClick={() => void desk.action({ type: 'mute' })}>Unmute pet</button>}
      {voice.problem && <p role="alert">{voice.problem}</p>}
    </section>
  </>
}

export function Settings({ state }: { state: Snapshot }) {
  const requested = new URLSearchParams(location.search).get('tab')
  const [tab, setTab] = useState<Tab>(tabs.find(({ name }) => name === requested)?.name ?? 'Camera')
  useEffect(() => desk.onTab(setTab), [])
  return <main className="desk-settings">
    <aside className="desk-settings-nav">
      <div className="desk-wordmark"><Leaf aria-hidden="true" /> Deskling</div>
      <nav aria-label="Settings pages">
        {tabs.map(({ name, icon: Icon }) => <button key={name} type="button" aria-current={tab === name ? 'page' : undefined} onClick={() => setTab(name)}>
          <Icon size={17} aria-hidden="true" /> {name}
        </button>)}
      </nav>
    </aside>
    <div className="desk-settings-content">
      <div hidden={tab !== 'Camera'}><CameraPage state={state} /></div>
      {tab === 'Pet' && <PetSettings state={state} />}
      {tab === 'Reminders' && <Reminders state={state} />}
      {tab === 'Audio' && <AudioSettings state={state} />}
      {tab === 'Progress' && <Progress state={state} />}
    </div>
  </main>
}
