import { useEffect, useRef, useState } from 'react'
import { Camera, Droplets, Eye, Footprints, Pause, Play, Volume2, VolumeX } from 'lucide-react'
import { desk, reminderNames } from './bridge'
import type { Reminder, Snapshot } from './bridge'
import { useDeskChecks } from './checks'
import { useDesktopVoice } from './voice'

const reminderIcons = { water: Droplets, eye: Eye, movement: Footprints }
const reminderSpeech = {
  water: 'Water break. Take a sip when you’re ready.',
  eye: 'Give your eyes a break. Look toward a distant point.',
  movement: 'Time to stand, stretch, or take a short walk.',
}
const postureLabel = {
  near: 'Near baseline', leaning: 'Leaning forward', sideways: 'Leaning sideways', slouching: 'Slouching', unclear: 'Tracking unclear',
}

export function CameraPage({ state }: { state: Snapshot }) {
  const p = state.prefs
  const voice = useDesktopVoice(p['voice.enabled'], p['voice.muted'], p['voice.volume'])
  const [caption, setCaption] = useState('')
  const [selected, setSelected] = useState('')
  const enableToStart = useRef(false)
  const playedReminders = useRef(new Set<string>())

  function say(text: string, mood: 'idle' | 'nudge' | 'happy' = 'idle') {
    setCaption(text)
    void desk.action({ type: 'petMessage', text, mood })
    void voice.say(text)
  }

  const checks = useDeskChecks(state, say)
  const options = Object.values(state.pending).filter((row): row is Reminder => Boolean(row && row.showAt <= Date.now()))
  const row = options.find((item) => item.id === selected) ?? options[0]
  const check = checks.check?.id === row?.id ? checks.check : null

  useEffect(() => {
    if (state.paused) return
    const unannounced = options.filter((item) => !playedReminders.current.has(item.id + ':' + item.showAt))
    if (!unannounced.length) return
    for (const item of unannounced) playedReminders.current.add(item.id + ':' + item.showAt)
    say(reminderSpeech[unannounced[0].kind], 'nudge')
  }, [state.pending, state.paused])

  useEffect(() => { if (state.paused) voice.stop() }, [state.paused])
  useEffect(() => { void desk.action({ type: 'petSpeaking', active: voice.speaking }) }, [voice.speaking])
  useEffect(() => {
    void desk.action({ type: 'cameraStatus', active: checks.vision.status === 'on' || checks.vision.status === 'loading' })
  }, [checks.vision.status])
  useEffect(() => {
    if (p['posture.enabled'] && enableToStart.current) {
      enableToStart.current = false
      checks.startPosture()
    }
  }, [p['posture.enabled']])

  async function resolve(action: 'manual' | 'assisted' | 'snooze' | 'skip') {
    if (!row || await desk.action({ type: 'reminder', id: row.id, action }) !== true) return
    checks.cancelCheck()
    if (action === 'snooze') say('Snoozed for five minutes.')
    else if (action === 'skip') setCaption('Break skipped.')
    else say(row.kind === 'water' ? 'Water break recorded.' : 'Movement break recorded.', 'happy')
  }

  const cameraOnline = checks.vision.status === 'on'
  const status = cameraOnline ? 'Camera on' : checks.vision.status === 'loading' ? 'Starting camera…' : 'Camera off'

  return <>
    <header className="desk-page-heading">
      <div><h1>Camera</h1><p>Calibrate once after starting the camera. Posture checks continue while Deskling is minimized.</p></div>
      <div className="desk-icon-actions">
        <button className="desk-icon" type="button" aria-label={state.paused ? 'Resume reminders' : 'Pause reminders'}
          onClick={() => { voice.stop(); checks.cancelCheck(); void desk.action({ type: 'pause' }) }}>
          {state.paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
        </button>
        <button className="desk-icon" type="button" disabled={!p['voice.enabled']}
          aria-label={p['voice.muted'] ? 'Unmute pet' : 'Mute pet'}
          onClick={() => { voice.stop(); void desk.action({ type: 'mute' }) }}>
          {p['voice.muted'] || !p['voice.enabled'] ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
        </button>
      </div>
    </header>

    <section className="desk-card desk-camera-card" aria-label="Live posture camera">
      <div className="desk-live-preview" data-live={cameraOnline}>
        <video ref={checks.vision.video} playsInline muted aria-label="Live on-device camera preview" />
        {!cameraOnline && <div className="desk-preview-placeholder">
          {status === 'Camera off' && <Camera size={32} aria-hidden="true" />}
          <span>{status}</span>
        </div>}
      </div>
      <div className="desk-camera-line" role="status">
        <span className="desk-camera-indicator" data-on={cameraOnline}>{status}</span>
        {checks.postureStatus === 'ready' && cameraOnline && <span>Ready to calibrate</span>}
        {checks.postureStatus === 'calibrating' && <span>Sit comfortably and keep still.</span>}
        {checks.postureStatus === 'tracking' && <strong>{postureLabel[checks.reading]}</strong>}
      </div>
      {(checks.cameraProblem || checks.vision.error) && <p role="alert" className="feedback error">{checks.cameraProblem || checks.vision.error}</p>}
      {state.paused ? <p>Reminders are paused.</p> : <div className="desk-buttons">
        {!checks.postureOn
          ? <button className="button primary" onClick={() => {
            if (p['posture.enabled']) checks.startPosture()
            else {
              enableToStart.current = true
              void desk.action({ type: 'preference', key: 'posture.enabled', value: true })
            }
          }}><Camera aria-hidden="true" /> Start posture camera</button>
          : <>
            <button className="button primary" disabled={!cameraOnline || checks.postureStatus === 'calibrating'} onClick={checks.calibrate}>
              {checks.postureStatus === 'tracking' ? 'Recalibrate' : 'Calibrate'}
            </button>
            <button className="button secondary" onClick={checks.stopPosture}>Stop posture camera</button>
          </>}
      </div>}
      {caption && !state.paused && <p className="desk-camera-caption" role="status">{caption}</p>}
    </section>

    {row && !state.paused && <section className="desk-card" aria-label={reminderNames[row.kind]}>
      {options.length > 1 && <div className="desk-field">
        <label htmlFor="reminder-list">Pending reminders</label>
        <select id="reminder-list" value={row.id} onChange={(event) => {
          checks.cancelCheck()
          setSelected(event.target.value)
        }}>{options.map((item) => <option key={item.id} value={item.id}>{reminderNames[item.kind]}</option>)}</select>
      </div>}
      <div className="desk-break-title">
        {(() => { const Icon = reminderIcons[row.kind]; return <Icon size={17} aria-hidden="true" /> })()}
        <h2>{reminderNames[row.kind]}</h2>
        {check && row.kind === 'eye' && <span>{check.remaining}s left</span>}
      </div>
      {check?.hint && <p className="desk-check-hint" role="status">{check.hint}</p>}
      <div className="desk-buttons">
        {row.kind === 'water' && (p['water.camera'] ? <>
          {check?.stage === 'detected' ? <button className="button primary" onClick={() => void resolve('assisted')}>I drank water</button>
            : (!check || check.stage === 'failed') && <button className="button primary" onClick={() => void checks.startCheck(row, 'water')}>
              {check ? 'Retry camera check' : 'Check with camera'}
            </button>}
          {check?.stage === 'watching' && <button className="button secondary" onClick={checks.cancelCheck}>Cancel check</button>}
          <button className="button secondary" onClick={() => void resolve('manual')}>Log manually</button>
        </> : <button className="button primary" onClick={() => void resolve('manual')}>I drank water</button>)}
        {row.kind === 'eye' && <>
          {p['eye.camera'] && (!check || ['failed', 'unclear'].includes(check.stage)) &&
            <button className="button primary" onClick={() => void checks.startCheck(row, 'eye')}>
              {check ? 'Retry camera check' : 'Check with camera'}
            </button>}
          {(!check || check.mode === 'eye') &&
            <button className={`button ${p['eye.camera'] ? 'secondary' : 'primary'}`} onClick={() => void checks.startCheck(row, 'timed')}>Timed break without camera</button>}
          {check && <button className="button secondary" onClick={checks.cancelCheck}>Cancel break</button>}
        </>}
        {row.kind === 'movement' && <button className="button primary" onClick={() => void resolve('manual')}>Done</button>}
        <button className="button secondary" onClick={() => void resolve('snooze')}>Snooze 5 min</button>
        <button className="button secondary" onClick={() => void resolve('skip')}>Skip</button>
      </div>
    </section>}
  </>
}
