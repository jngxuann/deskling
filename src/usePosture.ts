import { useCallback, useEffect, useRef, useState } from 'react'
import type { PoseLandmarker } from '@mediapipe/tasks-vision'
import type { PetMood } from './Pet'
import { classifyPosture, distanceGuide, estimateDistance, measurePose, medianSignal, readingLifetime,
  sampleInterval, scorePosture, smoothScores } from './posture'
import type { Reading, Scores, Signal } from './posture'

type Phase = 'off' | 'starting' | 'loading' | 'ready' | 'calibrating' | 'tracking' | 'error'
type Calibration = { deadline: number; start: number; samples: Signal[] }
type Issue = Exclude<Reading, 'near' | 'unclear'> | 'close'
type Distance = { state: 'off' | 'unclear' | 'unavailable' } | { state: 'near' | 'close'; cm: number }
type Session = {
  stream?: MediaStream
  tracker?: PoseLandmarker
  frame?: number
  calibration?: Calibration
  baseline?: Signal
  scores?: Scores
  referenceCm?: number
  distanceCm?: number
  distance: Distance
  lastValid: number
  issue?: Issue
  issueSince: number
  nudged?: Issue
  nextNudge: number
  nudgeAfter: Partial<Record<Issue, number>>
  reading: Reading
}

const readingText: Record<Reading, string> = {
  near: 'You’re sitting close to your baseline.',
  leaning: 'You’re leaning forward compared with your baseline.',
  slouching: 'You may be slouching. Your head and upper body have dropped from your starting position.',
  sideways: 'You’re leaning to one side compared with your baseline.',
  unclear: 'Your posture is unclear. Face the camera and keep your head and shoulders in view.',
}

const nudgeText: Record<Issue, string> = {
  leaning: 'You’re leaning forward. Ease back a little. If the text is hard to read, try zooming in.',
  slouching: 'You may be slouching. Sit a little taller and let your shoulders relax.',
  sideways: 'You’re leaning to one side. Try settling back toward the center.',
  close: 'You may be close to the screen. Try moving back a little if the text is easy to read.',
}

function postureIssue(reading: Reading, distance: Distance): Issue | undefined {
  if (reading === 'unclear') return
  if (reading !== 'near') return reading
  if (distance.state === 'close') return 'close'
}

export function usePosture(speakNudge: (text: string) => void) {
  const video = useRef<HTMLVideoElement>(null)
  const active = useRef<Session | null>(null)
  const moodTimer = useRef<number | undefined>(undefined)
  const [phase, setPhase] = useState<Phase>('off')
  const [reading, setReading] = useState<Reading>('unclear')
  const [distance, setDistance] = useState<Distance>({ state: 'off' })
  const [message, setMessage] = useState('')
  const [answer, setAnswer] = useState('')
  const [mood, setMood] = useState<PetMood>('idle')

  const release = useCallback(() => {
    const session = active.current
    active.current = null
    if (session?.frame !== undefined) cancelAnimationFrame(session.frame)
    if (moodTimer.current !== undefined) window.clearTimeout(moodTimer.current)
    session?.stream?.getTracks().forEach((track) => track.stop())
    if (video.current) video.current.srcObject = null
    session?.tracker?.close()
  }, [])

  const stop = useCallback(() => {
    release()
    setPhase('off')
    setReading('unclear')
    setDistance({ state: 'off' })
    setMessage('')
    setAnswer('')
    setMood('idle')
  }, [release])

  useEffect(() => {
    window.addEventListener('pagehide', stop)
    return () => {
      window.removeEventListener('pagehide', stop)
      release()
    }
  }, [release, stop])

  function react(mood: PetMood) {
    window.clearTimeout(moodTimer.current)
    setMood(mood)
    moodTimer.current = window.setTimeout(() => setMood('idle'), 1000)
  }

  function fail(session: Session, text: string) {
    if (active.current !== session) return
    stop()
    setPhase('error')
    setMessage(text)
  }

  async function start() {
    if (active.current) return
    const session: Session = {
      lastValid: -Infinity, issueSince: 0, nextNudge: 0, nudgeAfter: {}, reading: 'unclear', distance: { state: 'off' },
    }
    active.current = session
    setPhase('starting')
    setMessage('')
    const preview = video.current
    if (!preview || !navigator.mediaDevices?.getUserMedia) {
      fail(session, 'Camera access needs HTTPS or localhost and a browser with webcam support.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      })
      if (active.current !== session) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      session.stream = stream
      stream.getVideoTracks().forEach((track) => track.addEventListener('ended', () => {
        fail(session, 'The camera disconnected. Reconnect it and try again.')
      }, { once: true }))
      preview.srcObject = stream
      setPhase('loading')
      await preview.play()
    } catch (error) {
      const name = error instanceof Error ? error.name : ''
      const text = name === 'NotAllowedError' || name === 'SecurityError'
        ? 'Camera permission was blocked. Allow camera access in your browser and try again.'
        : name === 'NotFoundError'
          ? 'No camera was found. Connect a camera and try again.'
          : 'Your camera could not start. Check that it’s connected and available, then retry.'
      fail(session, text)
      return
    }

    if (active.current !== session) return
    try {
      const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision')
      const files = await FilesetResolver.forVisionTasks('/tracker/wasm')
      if (active.current !== session) return
      const tracker = await PoseLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task' },
        runningMode: 'VIDEO',
        numPoses: 1,
      })
      if (active.current !== session) {
        tracker.close()
        return
      }
      session.tracker = tracker
      setPhase('ready')
      let lastSample = -Infinity
      let lastVideoTime = -1
      function frame(now: number) {
        if (active.current !== session || !preview) return
        try {
          const calibration = session.calibration
          if (calibration && now >= calibration.deadline) {
            session.calibration = undefined
            setPhase('ready')
            setMessage('We couldn’t get a steady view. Face the camera with your head and shoulders visible, then try again.')
          }
          if (now - lastSample >= sampleInterval && preview.readyState >= 2 && preview.currentTime !== lastVideoTime) {
            lastSample = now
            lastVideoTime = preview.currentTime
            if (session.calibration || session.baseline) {
              const pose = tracker.detectForVideo(preview, now)
              const signal = measurePose(pose.landmarks[0] ?? [], pose.worldLandmarks[0] ?? [], preview.videoWidth / preview.videoHeight)
              updateSession(session, signal, now)
            }
          }
          if (session.baseline && now - session.lastValid > readingLifetime) markUnclear(session)
          session.frame = requestAnimationFrame(frame)
        } catch {
          fail(session, 'Posture tracking stopped unexpectedly. Start the camera to try again.')
        }
      }
      session.frame = requestAnimationFrame(frame)
    } catch {
      fail(session, 'The posture tracker couldn’t load. Check your connection and try again.')
    }
  }

  function markUnclear(session: Session) {
    if (session.reading !== 'unclear') {
      session.reading = 'unclear'
      setReading('unclear')
      setAnswer('')
      setMessage('')
    }
    session.issue = undefined
    session.scores = undefined
    session.distanceCm = undefined
    if (session.referenceCm && session.baseline?.eyeSpan) updateDistance(session, { state: 'unclear' })
  }

  function updateDistance(session: Session, next: Distance) {
    const previous = session.distance
    if (next.state === previous.state &&
        (!('cm' in next) || ('cm' in previous && next.cm === previous.cm))) return
    session.distance = next
    setDistance(next)
  }

  function trackDistance(session: Session, signal: Signal, baseline: Signal) {
    if (!session.referenceCm) return
    if (!baseline.eyeSpan) {
      updateDistance(session, { state: 'unavailable' })
      return
    }
    const estimate = estimateDistance(signal.eyeSpan, baseline.eyeSpan, session.referenceCm)
    if (estimate === null) {
      session.distanceCm = undefined
      updateDistance(session, { state: 'unclear' })
      return
    }
    const cm = session.distanceCm === undefined ? estimate : session.distanceCm * 0.8 + estimate * 0.2
    session.distanceCm = cm
    const close = cm < distanceGuide + (session.distance.state === 'close' ? 3 : 0)
    updateDistance(session, { state: close ? 'close' : 'near', cm: Math.round(cm / 5) * 5 })
  }

  function updateSession(session: Session, signal: Signal | null, now: number) {
    const calibration = session.calibration
    if (!signal) return
    const previousReadingTime = session.lastValid
    session.lastValid = now
    if (calibration) {
      if (!calibration.samples.length || now - previousReadingTime > readingLifetime) {
        calibration.samples = []
        calibration.start = now
      }
      calibration.samples.push(signal)
      if (now - calibration.start >= 2000 && calibration.samples.length >= 14) {
        session.baseline = medianSignal(calibration.samples)
        session.calibration = undefined
        setPhase('tracking')
        setMessage('')
      }
    }
    if (!session.baseline) return
    if (now - previousReadingTime > readingLifetime) markUnclear(session)
    if (now - previousReadingTime > sampleInterval * 4) session.issueSince = now
    session.scores = smoothScores(session.scores, scorePosture(signal, session.baseline))
    const reading = classifyPosture(session.scores, session.reading)
    trackDistance(session, signal, session.baseline)
    if (session.reading !== reading) {
      session.reading = reading
      setReading(reading)
      setAnswer('')
    }
    const issue = postureIssue(reading, session.distance)
    if (issue !== session.issue) {
      session.issue = issue
      session.issueSince = now
      setAnswer('')
      setMessage('')
    }
    if (issue && issue !== session.nudged && now >= Math.max(session.nextNudge, session.nudgeAfter[issue] ?? 0) &&
        now - session.issueSince >= 1700) {
      session.nudged = issue
      session.nextNudge = now + 3000
      session.nudgeAfter[issue] = now + 15_000
      setAnswer('')
      speakNudge(nudgeText[issue])
      react('nudge')
    }
    if (!issue && session.nudged && (session.nudged !== 'close' || session.distance.state === 'near')) {
      setAnswer('')
      setMessage(session.nudged === 'close' ? 'You’ve moved back from the screen.' : 'You’re back near your baseline.')
      session.nudged = undefined
      react('happy')
    }
  }

  function calibrate(referenceCm?: number) {
    const session = active.current
    if (!session?.tracker) return
    const now = performance.now()
    session.baseline = undefined
    session.referenceCm = referenceCm
    session.nudged = undefined
    updateDistance(session, { state: 'off' })
    session.lastValid = -Infinity
    markUnclear(session)
    window.clearTimeout(moodTimer.current)
    setMood('idle')
    session.calibration = { deadline: now + 10_000, start: now, samples: [] }
    setAnswer('')
    setMessage('')
    setPhase('calibrating')
  }

  function latestReading(): Reading {
    const session = active.current
    return session?.baseline && performance.now() - session.lastValid <= readingLifetime ? session.reading : 'unclear'
  }

  function ask() {
    const session = active.current
    if (!session?.baseline) {
      setAnswer('Calibrate first so Deskling has a baseline to compare with.')
      return
    }
    const reading = latestReading()
    const currentDistance = session.distance
    const distanceText = reading !== 'unclear' && 'cm' in currentDistance
      ? ` Estimated screen distance is about ${currentDistance.cm} cm.` : ''
    setAnswer(readingText[reading] + distanceText)
  }

  const issue = postureIssue(reading, distance)
  const advice = issue ? nudgeText[issue] : ''
  return { video, phase, reading, distance, advice, message, answer, mood, start, stop, calibrate, ask, latestReading }
}
