import { useEffect, useRef, useState } from 'react'
import { classifyPosture, measurePose, medianSignal, scorePosture, smoothScores } from '../../src/posture'
import type { Reading, Scores, Signal } from '../../src/posture'
import { desk } from './bridge'
import type { PostureRecord, Reminder, Snapshot } from './bridge'
import { checkedEyeTime, createSipDetector, facingAway, headDirection, sipFrame } from './gestures.mjs'
import { useVision } from './vision'
import type { Frame } from './vision'

type Direction = { yaw: number; pitch: number }
type Mode = 'water' | 'eye' | 'timed'
type Stage = 'calibrating' | 'watching' | 'away' | 'screen' | 'unclear' | 'detected' | 'failed'
type Check = { id: string; mode: Mode; stage: Stage; remaining: number; hint: string }
type Run = Check & {
  started: number; target: number; elapsed: number; lastFrame: number; away: boolean;
  returned: number; warned: boolean; samples: Direction[]; reference?: Direction;
  sip?: ReturnType<typeof createSipDetector>
}
type PostureSession = {
  id: string; started: number | null; samples: Signal[]; baseline?: Signal; scores?: Scores;
  lastValid: number; lastReading: Reading; leanAt: number; nudged: boolean; cooldown: number;
  stats: PostureRecord;
}

const postureText: Record<Reading, string> = {
  unclear: 'I can’t read your posture clearly. Keep your head and both shoulders in view.',
  near: 'You’re near your starting position.',
  leaning: 'You’re leaning forward. Try easing back toward your starting position.',
  sideways: 'You’re leaning to one side. Try settling back toward the center.',
  slouching: 'You may be slouching. Try sitting a little taller and letting your shoulders relax.',
}
const lookBack = 'You’re looking back at the screen. Look away to continue.'
const unknownEyes = 'I can’t tell where you’re looking.'
const waterGuide = 'Bring a visible cup or bottle to your mouth, pause, then lower your hand.'
const eyeGuide = 'Face your screen to set a starting direction.'

function freshPosture(now = Date.now()): PostureSession {
  const id = crypto.randomUUID()
  return {
    id, started: null, samples: [], lastValid: 0, lastReading: 'unclear', leanAt: 0, nudged: false, cooldown: 0,
    stats: { id, at: now, valid: 0, near: 0, events: 0 },
  }
}
function median(samples: Direction[]): Direction {
  const choose = (key: keyof Direction) => samples.map((point) => point[key]).sort((a, b) => a - b)[Math.floor(samples.length / 2)]
  return { yaw: choose('yaw'), pitch: choose('pitch') }
}

export function useDeskChecks(state: Snapshot, speak: (text: string, mood?: 'nudge' | 'happy') => void) {
  const [postureOn, setPostureOn] = useState(false)
  const [postureStatus, setPostureStatus] = useState<'off' | 'ready' | 'calibrating' | 'tracking'>('off')
  const [reading, setReading] = useState<Reading>('unclear')
  const [cameraProblem, setCameraProblem] = useState('')
  const [check, setCheck] = useState<Check | null>(null)
  const posture = useRef(freshPosture())
  const run = useRef<Run | null>(null)
  const startVersion = useRef(0)
  const committing = useRef(false)
  const stateRef = useRef(state)
  const speakRef = useRef(speak)
  stateRef.current = state
  speakRef.current = speak

  function flush(current = posture.current) {
    if (current.stats.valid > 0) void desk.action({ type: 'posture', sample: { ...current.stats } })
    current.stats = { id: current.id, at: Date.now(), valid: 0, near: 0, events: 0 }
  }

  function stopPosture() {
    flush()
    posture.current = freshPosture()
    setPostureOn(false)
    setPostureStatus('off')
    setReading('unclear')
  }

  function startPosture() {
    if (!state.prefs['posture.enabled'] || state.paused) return
    setCameraProblem('')
    setPostureOn(true)
    setPostureStatus('ready')
  }

  function calibrate() {
    flush()
    const current = freshPosture()
    current.started = performance.now()
    posture.current = current
    setReading('unclear')
    setPostureStatus('calibrating')
  }

  function update(run: Run, stage: Stage, hint: string) {
    const remaining = Math.max(0, Math.ceil((run.target - run.elapsed) / 1000))
    if (stage === run.stage && hint === run.hint && remaining === run.remaining) return
    Object.assign(run, { stage, hint, remaining })
    setCheck({ id: run.id, mode: run.mode, stage, remaining, hint })
  }

  function cancelCheck() {
    startVersion.current += 1
    run.current = null
    committing.current = false
    setCheck(null)
  }

  async function startCheck(row: Reminder, mode: Mode) {
    const version = ++startVersion.current
    if (!await desk.action({ type: 'begin', id: row.id, mode }) || version !== startVersion.current) return
    const target = mode === 'water' ? 0 : stateRef.current.prefs['eye.duration'] * 1000
    const current: Run = {
      id: row.id, mode, stage: mode === 'eye' ? 'calibrating' : 'watching', target, elapsed: 0,
      started: performance.now(), lastFrame: 0, away: false, returned: 0, warned: false, samples: [],
      remaining: target / 1000, hint: mode === 'water' ? waterGuide : mode === 'eye' ? eyeGuide : 'Look away from the screen until I let you know the timed break is over.',
      sip: mode === 'water' ? createSipDetector() : undefined,
    }
    setCameraProblem('')
    run.current = current
    committing.current = false
    setCheck({ ...current })
  }

  async function finishCheck(current: Run) {
    if (committing.current || run.current !== current) return
    committing.current = true
    const evidence = await desk.action({ type: 'evidence', id: current.id, mode: current.mode })
    if (run.current !== current) return
    if (evidence !== true) {
      update(current, 'failed', 'I couldn’t complete this check. Try again or choose the manual option.')
      return
    }
    if (current.mode === 'water') {
      update(current, 'detected', 'Sip-like motion detected. Select “I drank water” to record it.')
      speakRef.current('Sip-like motion detected. Tap I drank water to confirm.')
      return
    }
    const recorded = await desk.action({
      type: 'reminder', id: current.id, action: current.mode === 'eye' ? 'assisted' : 'timed',
    })
    if (recorded === true) {
      speakRef.current(current.mode === 'eye' ? 'Eye break complete. Nice work taking time to look away.' : 'Your timed eye break is complete.', 'happy')
      cancelCheck()
    }
  }

  function processPosture(frame: Frame) {
    if (!postureOn) return
    const current = posture.current
    if (current.started === null && !current.baseline) return
    const points = frame.pose.landmarks[0] ?? []
    const { time } = frame
    const signal = measurePose(points, frame.pose.worldLandmarks[0] ?? [], frame.aspect)
    if (current.started !== null && !current.baseline) {
      if (signal) {
        if (!current.lastValid || time - current.lastValid > 650) {
          current.samples = []
        }
        current.lastValid = time
        current.samples.push(signal)
      }
      if (time - current.started >= 1900 && current.samples.length >= 13 && time - current.lastValid <= 350) {
        current.baseline = medianSignal(current.samples)
        current.started = null
        current.lastValid = 0
        setPostureStatus('tracking')
        speak('I have your starting position.')
      } else if (time - current.started > 10_000) {
        current.started = null
        setPostureStatus('ready')
        speak('I couldn’t get a steady view. Face the camera and try calibration again.')
      }
      return
    }
    if (!current.baseline) return
    if (!signal) {
      current.lastValid = 0
      current.leanAt = 0
      current.lastReading = 'unclear'
      current.scores = undefined
      setReading('unclear')
      return
    }
    const gap = time - current.lastValid
    const previous = current.lastReading
    if (!current.lastValid || gap > 400) {
      current.leanAt = 0
      current.scores = undefined
    }
    current.scores = smoothScores(current.scores, scorePosture(signal, current.baseline))
    const next = classifyPosture(current.scores, previous)
    const adjacent = current.lastValid > 0 && gap > 0 && gap <= 350 && previous !== 'unclear'
    current.lastValid = time
    current.lastReading = next
    setReading(next)
    const wall = Date.now()
    const currentHour = new Date(wall).setMinutes(0, 0, 0)
    const reportHour = new Date(current.stats.at).setMinutes(0, 0, 0)
    if (currentHour !== reportHour) flush(current)
    if (adjacent) {
      current.stats.valid += Math.round(gap)
      if (previous === 'near' && next === 'near') current.stats.near += Math.round(gap)
    }
    if (next === 'near') {
      current.leanAt = 0
      if (current.nudged && !run.current) speak('You’re back near your starting position.', 'happy')
      current.nudged = false
    } else {
      if (!current.leanAt) current.leanAt = time
      if (!current.nudged && time - current.leanAt >= state.prefs['posture.sustain'] * 1000 && adjacent) {
        current.nudged = true
        current.stats.events += 1
        if (time >= current.cooldown && !run.current) {
          current.cooldown = time + state.prefs['posture.cooldown'] * 1000
          speak(postureText[next], 'nudge')
        }
      }
    }
    if (wall - current.stats.at >= 6500) flush(current)
  }

  function onFrame(frame: Frame) {
    processPosture(frame)
    const current = run.current
    if (!current || committing.current || current.mode === 'timed' || current.stage === 'failed') return
    const points = frame.pose.landmarks[0] ?? []
    const { time } = frame
    if (current.mode === 'water') {
      if (current.sip?.update(sipFrame(points, frame.aspect, frame.vessels), time) === 'detected') {
        void finishCheck(current)
      }
      return
    }
    const direction = headDirection(points, frame.aspect)
    if (!current.reference) {
      if (!direction || (current.lastFrame && time - current.lastFrame > 500)) current.samples = []
      if (direction) {
        current.samples.push(direction)
        current.lastFrame = time
      }
      if (current.samples.length >= 14 && time - current.started >= 1600) {
        current.reference = median(current.samples)
        current.lastFrame = 0
        update(current, 'watching', 'Look toward a distant point to begin.')
        speak('Look toward a distant point. I’ll tell you when you’re done.')
      }
      return
    }
    const verdict = facingAway(current.reference, direction, current.away)
    const gap = time - current.lastFrame
    if (current.lastFrame > 0) current.elapsed += checkedEyeTime(current.away, verdict, gap)
    current.lastFrame = time
    current.away = verdict === 'away'
    if (current.elapsed >= current.target) { void finishCheck(current); return }
    if (verdict === 'away') {
      current.returned = 0
      current.warned = false
      update(current, 'away', 'Looking away · estimated time')
    } else if (verdict === 'screen') {
      if (!current.returned) current.returned = time
      if (time - current.returned >= 1100 && !current.warned) {
        current.warned = true
        speak(lookBack, 'nudge')
      }
      update(current, 'screen', time - current.returned >= 1100 ? lookBack : 'Paused while you’re facing the screen.')
    } else {
      current.returned = 0
      update(current, 'unclear', unknownEyes)
    }
  }

  const needsCamera = Boolean(check && check.mode !== 'timed' && check.stage !== 'failed' && check.stage !== 'detected')
  const vision = useVision(!state.paused && (postureOn || needsCamera), needsCamera && check?.mode === 'water', onFrame)

  useEffect(() => {
    if (state.paused || !state.prefs['posture.enabled']) {
      if (postureOn) stopPosture()
    }
    const current = run.current
    if (current && (state.paused || !Object.values(state.pending).some((row) => row?.id === current.id) ||
        (current.mode === 'water' && !state.prefs['water.camera']) ||
        (current.mode === 'eye' && !state.prefs['eye.camera']))) cancelCheck()
  }, [state.paused, state.prefs, state.pending, postureOn])

  useEffect(() => {
    if (vision.status !== 'error' && !vision.objectsUnavailable) return
    if (vision.status === 'error') {
      setCameraProblem(vision.error)
      if (postureOn) stopPosture()
    }
    const current = run.current
    if (current && current.mode !== 'timed' &&
        (vision.status === 'error' || (vision.objectsUnavailable && current.mode === 'water'))) {
      update(current, 'failed', vision.error || 'The cup and bottle detector is unavailable. You can log this manually.')
    }
  }, [vision.status, vision.error, vision.objectsUnavailable, postureOn])

  useEffect(() => {
    const timer = window.setInterval(() => {
      const time = performance.now()
      const current = run.current
      const p = posture.current
      if (p.baseline && p.lastValid && time - p.lastValid > 850) {
        p.lastValid = 0
        p.leanAt = 0
        p.lastReading = 'unclear'
        setReading('unclear')
      }
      if (p.started !== null && !p.baseline && time - p.started > 11_000) {
        p.started = null
        setPostureStatus('ready')
        setCameraProblem('I couldn’t get a steady view. Face the camera with your shoulders visible and recalibrate.')
      }
      if (!current || committing.current || current.stage === 'failed') return
      if (current.mode === 'timed') {
        current.elapsed = time - current.started
        update(current, 'watching', current.hint)
        if (current.elapsed >= current.target + 50) void finishCheck(current)
      } else if (current.mode === 'water' && time - current.started > 15_000) {
        update(current, 'failed', 'I couldn’t see a full sip-like motion with a cup or bottle. Retry or log manually.')
      } else if (current.mode === 'eye') {
        if (!current.reference && time - current.started > 11_000) update(current, 'failed', unknownEyes + ' Retry or choose a timed break.')
        if (current.reference && time - current.lastFrame > 650) {
          current.away = false
          current.returned = 0
          update(current, 'unclear', unknownEyes)
        }
      }
    }, 220)
    const leaving = () => flush()
    window.addEventListener('pagehide', leaving)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('pagehide', leaving)
    }
  }, [])

  return {
    vision, check, postureOn, postureStatus, reading, cameraProblem,
    startPosture, stopPosture, calibrate, startCheck, cancelCheck,
  }
}
