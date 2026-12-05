import { useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { ArrowDownToLine, ArrowRight, Camera, Droplet, Eye, Footprints, Leaf, LockKeyhole,
  Monitor, ScanLine, Settings2, Sparkles, VideoOff, AudioLines, Volume2, VolumeX } from 'lucide-react'
import { Pet, pets, usePetChoice } from './Pet'
import { DeskAdvice } from './DeskAdvice'
import { LiveDesk } from './LiveDesk'
import { usePosture } from './usePosture'
import { usePetVoice } from './usePetVoice'
import { distanceGuide, distanceMaximum, distanceMinimum, postureLabels } from './posture'

const reminders = [
  { title: 'Posture', text: 'Ease back toward your comfortable sitting position.', icon: ScanLine, className: 'sage', stage: 'Browser trial' },
  { title: 'Water', text: 'Take a moment for a sip when you get caught up in work.', icon: Droplet, className: 'blue', stage: 'Planned for Windows' },
  { title: 'Eye breaks', text: 'Give your eyes a short break from the screen.', icon: Eye, className: 'peach', stage: 'Planned for Windows' },
  { title: 'Movement', text: 'Make a little time to stand, stretch, or walk.', icon: Footprints, className: 'sand', stage: 'Planned for Windows' },
]

function Brand() {
  return <Link className="brand" to="/" aria-label="Deskling home"><img src="/deskling.svg" alt="" />Deskling<span>.</span></Link>
}

function Home() {
  return <main id="main" className="container home">
    <section className="hero">
      <div className="hero-copy">
        <span className="eyebrow"><Leaf size={14} aria-hidden="true" /> YOUR LITTLE DESK COMPANION</span>
        <h1>A little company<br className="hero-break" /> for your <em>desk.</em></h1>
        <p>Meet Deskling, a gentle desk pet for study sessions and workdays. Try a posture check in your browser and settle into a more comfortable spot.</p>
        <div className="hero-actions">
          <Link className="button primary" to="/try">Try in browser <ArrowRight aria-hidden="true" /></Link>
          <Link className="button secondary" to="/download"><ArrowDownToLine aria-hidden="true" /> Windows download</Link>
        </div>
        <div className="privacy"><LockKeyhole aria-hidden="true" /> Posture tracking stays on your device</div>
      </div>
      <div className="hero-art">
        <span className="art-orbit orbit-one" aria-hidden="true" />
        <span className="art-orbit orbit-two" aria-hidden="true" />
        <Sparkles className="art-star star-one" aria-hidden="true" />
        <Sparkles className="art-star star-two" aria-hidden="true" />
        <Leaf className="art-leaf" aria-hidden="true" />
        <div className="hero-pet"><Pet pet="rabbit" /></div>
        <div className="pet-caption"><span /> Meet Clover, the rabbit</div>
      </div>
    </section>
    <section className="reminders" aria-labelledby="reminders-title">
      <div className="section-heading">
        <span className="eyebrow">DESKLING REMINDERS</span>
        <h2 id="reminders-title">Little nudges for long days.</h2>
      </div>
      <div className="card-grid">
        {reminders.map(({ title, text, icon: Icon, className, stage }) => <article className="feature-card" key={title}>
          <span className={`icon-tile ${className}`}><Icon aria-hidden="true" /></span>
          <h3>{title}</h3><p>{text}</p><span className="stage">{stage}</span>
        </article>)}
      </div>
    </section>
  </main>
}

function Trial() {
  const [pet, setPet] = usePetChoice()
  const selected = pets.find((item) => item.id === pet)!
  const voice = usePetVoice()
  const posture = usePosture(voice.speak)
  const { phase, reading, distance } = posture
  const cancelSpeech = voice.cancel
  useEffect(() => {
    if (phase === 'off' || phase === 'error' || (phase === 'tracking' && reading === 'unclear')) cancelSpeech()
  }, [phase, reading, cancelSpeech])
  const [distanceInput, setDistanceInput] = useState('')
  const referenceCm = distanceInput ? Number(distanceInput) : undefined
  const invalidDistance = referenceCm !== undefined &&
    (!Number.isInteger(referenceCm) || referenceCm < distanceMinimum || referenceCm > distanceMaximum)
  const showCamera = ['loading', 'ready', 'calibrating', 'tracking'].includes(phase)
  const status = {
    off: 'Camera is off', starting: 'Waiting for camera access…', loading: 'Loading the posture tracker…',
    ready: 'Ready to calibrate', calibrating: 'Calibrating. Sit comfortably and hold still…',
    tracking: reading === 'unclear' ? 'Tracking unclear. Keep your head and shoulders in view.'
      : postureLabels[reading],
    error: 'Camera or tracker unavailable',
  }[phase]
  const calibratingSpeech = 'I’m learning your starting position. I’ll let you know if you drift.'
  const petSpeech = {
    off: 'Hi! Start the camera when you’re ready, and I’ll help you check your posture.',
    starting: 'Allow camera access when your browser asks.',
    loading: 'I’m getting ready. Keep your head and shoulders in view.',
    ready: posture.message ? 'Let’s try again. Face the camera and select Calibrate.'
      : 'Sit comfortably, then select Calibrate so I can learn your starting position.',
    calibrating: calibratingSpeech,
    tracking: posture.answer || (reading === 'unclear'
      ? 'I can’t see your posture clearly yet. Keep your face and both shoulders in the preview and I’ll resume when I can.'
      : posture.advice || posture.message || 'You’re near your starting position. I’ll give you a nudge if that changes.'),
    error: 'I couldn’t start the posture check. See the camera message for what to try.',
  }[phase]

  return <main id="main" className="container inner-page">
    <header className="page-heading">
      <span className="eyebrow"><Leaf size={14} aria-hidden="true" /> BROWSER TRIAL</span>
      <h1>Try Deskling</h1>
      <p>Pick a pet and find a comfortable sitting position. Deskling can nudge you when you lean forward, slouch, or lean to one side.</p>
    </header>
    <div className="trial-grid">
      <section className="panel companion" data-camera-active={showCamera} aria-labelledby="pet-title">
        <h2 id="pet-title">Choose your companion</h2>
        <div className="pet-stage">
          <div className="pet-bubble">
            <div className="pet-bubble-heading">
              <strong>{selected.name}</strong>
              <button type="button" className="pet-voice" disabled={!voice.supported}
                aria-label={!voice.supported ? 'Pet voice unavailable' : voice.muted ? 'Unmute pet voice' : 'Mute pet voice'}
                title={voice.failed ? 'Your browser could not play pet audio' : voice.muted ? 'Unmute pet voice' : 'Mute pet voice'}
                onClick={voice.toggle}>
                {voice.muted || !voice.supported || voice.failed ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
              </button>
            </div>
            <p role="status" aria-atomic="true"><span className="sr-only">{selected.name} says </span><span>{petSpeech}</span></p>
          </div>
          <div className="pet-avatar">
            <Sparkles className="companion-star" aria-hidden="true" />
            <Pet key={`${pet}-${posture.mood}`} pet={pet} mood={posture.mood} />
          </div>
        </div>
        <fieldset className="pet-picker">
          <legend className="sr-only">Pet choices</legend>
          {pets.map((item) => <label key={item.id} className="pet-choice">
            <input type="radio" name="pet" checked={pet === item.id} onChange={() => setPet(item.id)} />
            <span><Pet pet={item.id} animate={false} /><strong>{item.species}</strong></span>
          </label>)}
        </fieldset>
      </section>
      <section className="panel posture" aria-labelledby="posture-title">
        <div className="panel-heading">
          <span className="icon-tile sage"><ScanLine aria-hidden="true" /></span>
          <div><h2 id="posture-title">Posture check</h2><p>Face the camera with your head and both shoulders in view. If you can, include your waist to help Deskling spot side leaning.</p></div>
        </div>
        <div className="camera-preview" data-visible={showCamera}>
          <video ref={posture.video} muted playsInline aria-label="Your local camera preview" />
          {!showCamera && <div className="camera-placeholder"><VideoOff aria-hidden="true" /><span>{status}</span></div>}
        </div>
        <p className="tracking-status" role="status"><span data-state={phase === 'tracking' ? reading : phase} />{status}</p>
        {['ready', 'calibrating', 'tracking'].includes(phase) && <div className="screen-distance">
          <label htmlFor="screen-distance">Measured eye-to-screen distance in cm <span>(optional)</span></label>
          <input id="screen-distance" type="number" inputMode="numeric" min={distanceMinimum} max={distanceMaximum}
            value={distanceInput} disabled={phase === 'calibrating'} aria-invalid={invalidDistance}
            aria-describedby={invalidDistance ? 'distance-help distance-error' : 'distance-help'}
            onChange={(event) => setDistanceInput(event.target.value)} />
          <p id="distance-help">If your webcam is on or beside the screen, measure the distance from your eyes to the screen, enter it, and calibrate. This gives a rough estimate as you move.</p>
          {invalidDistance && <p id="distance-error" role="alert">Enter a whole number from {distanceMinimum} to {distanceMaximum} cm, or leave the field blank.</p>}
          {distance.state !== 'off' && <div className="distance-reading">
            {'cm' in distance && <strong>About {distance.cm} cm</strong>}
            <p role="status">{distance.state === 'close' ? `Possibly closer than the ${distanceGuide} cm guide.`
              : distance.state === 'near' ? `At or beyond the ${distanceGuide} cm guide.`
                : distance.state === 'unavailable' ? 'Distance unavailable. Recalibrate with both eyes facing the camera.'
                  : 'Distance unclear. Face the camera so both eyes are visible.'}</p>
          </div>}
        </div>}
        <div className="posture-actions">
          {phase === 'off' || phase === 'error'
            ? <button className="button primary" onClick={posture.start}><Camera aria-hidden="true" /> Start camera</button>
            : <>
              <button className="button primary" disabled={invalidDistance || (phase !== 'ready' && phase !== 'tracking')}
                onClick={() => {
                  posture.calibrate(referenceCm)
                  voice.speak(calibratingSpeech)
                }}>
                {phase === 'tracking' ? 'Recalibrate' : 'Calibrate'}
              </button>
              <button className="button secondary" onClick={() => {
                voice.cancel()
                posture.stop()
              }}>Stop camera</button>
            </>}
          <button className="button secondary" disabled={phase !== 'tracking'} onClick={posture.ask}>How’s my posture now?</button>
        </div>
        {posture.message && ['error', 'ready'].includes(phase) && <p className="feedback error" role="alert">{posture.message}</p>}
        <div className="privacy"><LockKeyhole aria-hidden="true" /> Webcam frames are processed on this device.</div>
      </section>
    </div>
    <LiveDesk petName={selected.name} muted={voice.muted} toggleVoice={voice.toggle} />
    <DeskAdvice latestReading={posture.latestReading} />
  </main>
}

const desktopFeatures = [
  { icon: Monitor, title: 'Taskbar pet', text: 'Keep your pet just above the taskbar while you work in other apps.', className: 'sage' },
  { icon: AudioLines, title: 'Optional voice', text: 'Hear your pet’s reminders and posture cues with offline Windows speech.', className: 'peach' },
  { icon: Droplet, title: 'Gentle reminders', text: 'Get nudges for posture, water, eye breaks, and movement.', className: 'blue' },
  { icon: Settings2, title: 'Personal settings', text: 'Choose your pet and adjust how often it checks in.', className: 'sand' },
]

function Download() {
  const [installer, setInstaller] = useState<string | null | undefined>(undefined)
  const [error, setError] = useState(false)
  useEffect(() => {
    const request = new AbortController()
    fetch('/api/config', { signal: request.signal }).then(async (response) => {
      if (!response.ok) throw new Error('Config unavailable')
      const data = await response.json()
      setInstaller(typeof data.installerUrl === 'string' && data.installerUrl.startsWith('https://') ? data.installerUrl : null)
    }).catch(() => {
      if (!request.signal.aborted) {
        setError(true)
        setInstaller(null)
      }
    })
    return () => request.abort()
  }, [])

  return <main id="main" className="container inner-page">
    <header className="page-heading">
      <span className="eyebrow"><Monitor size={14} aria-hidden="true" /> WINDOWS APP</span>
      <h1>Deskling for Windows</h1>
      <p>A little desk companion that can keep you company while you study or work in other apps.</p>
    </header>
    <section className="download-banner">
      <div>
        <h2>{installer === undefined ? 'Checking Windows availability…' : installer ? 'Get Deskling for Windows' : error ? 'Windows download unavailable' : 'Windows download coming soon'}</h2>
        <p>{installer ? 'Windows 64-bit (x64) · .exe installer' : 'You can meet the pets and try posture tracking in your browser today.'}</p>
        <div className="hero-actions">
          {installer && <a className="button primary" href={installer}><ArrowDownToLine aria-hidden="true" /> Download for Windows</a>}
          <Link className={`button ${installer ? 'secondary' : 'primary'}`} to="/try">Try in browser <ArrowRight aria-hidden="true" /></Link>
        </div>
        {installer && <ol className="install-steps" aria-label="How to install Deskling">
          <li>Open the downloaded <strong>.exe</strong> from Downloads and follow the setup prompts.</li>
          <li>After setup, open <strong>Deskling</strong> from the Windows Start menu.</li>
        </ol>}
      </div>
      <Pet pet="cat" />
    </section>
    <section className="reminders" aria-labelledby="desktop-title">
      <div className="section-heading"><h2 id="desktop-title">What the Windows app adds</h2></div>
      <div className="card-grid">
        {desktopFeatures.map(({ title, text, icon: Icon, className }) => <article className="feature-card" key={title}>
          <span className={`icon-tile ${className}`}><Icon aria-hidden="true" /></span><h3>{title}</h3><p>{text}</p>
        </article>)}
      </div>
    </section>
  </main>
}

export function App() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    document.title = pathname === '/try' ? 'Try Deskling' : pathname === '/download' ? 'Download Deskling' : 'Deskling — A little company for your desk'
    if (pathname === '/try' && hash === '#desk-advice') document.getElementById('desk-advice')?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [pathname, hash])
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="site-header">
      <div className="container header-inner">
        <Brand />
        <nav aria-label="Main navigation">
          <NavLink end to="/">Home</NavLink>
          <NavLink to="/try">Try Deskling</NavLink>
          <NavLink to="/download">Download</NavLink>
        </nav>
      </div>
    </header>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/try" element={<Trial />} />
      <Route path="/download" element={<Download />} />
      <Route path="*" element={<main id="main" className="container inner-page"><h1>Page not found</h1><Link to="/">Return home</Link></main>} />
    </Routes>
    <footer className="site-footer"><div className="container footer-inner"><Brand /><nav aria-label="Footer navigation"><Link to="/try">Browser trial</Link><Link to="/download">Windows app</Link></nav></div></footer>
  </>
}
