import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Camera, MessageCircle, Mic, MicOff, Send, VideoOff, Volume2, VolumeX } from 'lucide-react'
import { createLiveAudio } from './liveAudio'
import { openLiveMicrophone } from './liveMicrophone'

const socketUrl = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained'

type State = 'idle' | 'connecting' | 'ready'
type CameraState = 'off' | 'starting' | 'sharing'
type MicState = 'off' | 'starting' | 'on'
type Message = { role: 'user' | 'pet'; text: string }
type Session = {
  request: AbortController
  socket?: WebSocket
  audio?: ReturnType<typeof createLiveAudio>
  timer?: number
  expiry?: number
  camera?: MediaStream
  frames?: number
  cameraRequest?: object
  microphone?: AbortController
  sentMicAudio?: boolean
  replyStarted?: boolean
}
type LiveMessage = {
  setupComplete?: object
  error?: object
  serverContent?: {
    interrupted?: boolean
    turnComplete?: boolean
    outputTranscription?: { text?: string }
    modelTurn?: { parts?: Array<{ text?: string; thought?: boolean; inlineData?: { data?: string; mimeType?: string } }> }
  }
}

function unshare(session: Session, preview: HTMLVideoElement | null) {
  session.cameraRequest = undefined
  window.clearInterval(session.frames)
  session.frames = undefined
  session.camera?.getTracks().forEach((track) => track.stop())
  session.camera = undefined
  if (preview) preview.srcObject = null
}

function release(session: Session, preview: HTMLVideoElement | null) {
  session.request.abort()
  session.microphone?.abort()
  window.clearTimeout(session.timer)
  window.clearTimeout(session.expiry)
  unshare(session, preview)
  session.audio?.close()
  session.socket?.close()
}

export function LiveDesk({ petName, muted, toggleVoice }: {
  petName: string
  muted: boolean
  toggleVoice: () => void
}) {
  const active = useRef<Session | null>(null)
  const preview = useRef<HTMLVideoElement>(null)
  const mutedRef = useRef(muted)
  const transcript = useRef<HTMLOListElement>(null)
  const [state, setState] = useState<State>('idle')
  const [cameraState, setCameraState] = useState<CameraState>('off')
  const [micState, setMicState] = useState<MicState>('off')
  const [chat, setChat] = useState<Message[]>([])
  const [question, setQuestion] = useState('')
  const [waiting, setWaiting] = useState(false)
  const [error, setError] = useState('')
  const [cameraError, setCameraError] = useState('')
  const [micError, setMicError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    mutedRef.current = muted
    if (muted) active.current?.audio?.clear()
  }, [muted])

  useEffect(() => {
    function close() {
      const session = active.current
      active.current = null
      if (session) release(session, preview.current)
    }
    function pageHidden() {
      close()
      setState('idle')
      setCameraState('off')
      setMicState('off')
      setWaiting(false)
    }
    window.addEventListener('pagehide', pageHidden)
    return () => {
      window.removeEventListener('pagehide', pageHidden)
      close()
    }
  }, [])

  useEffect(() => {
    const list = transcript.current
    if (list) list.scrollTop = list.scrollHeight
  }, [chat])

  function end(message = '', failure = '') {
    const session = active.current
    active.current = null
    if (session) release(session, preview.current)
    setState('idle')
    setCameraState('off')
    setMicState('off')
    setCameraError('')
    setMicError('')
    setWaiting(false)
    setNotice(message)
    setError(failure)
  }

  function receive(session: Session, event: MessageEvent<string | ArrayBuffer>) {
    if (active.current !== session) return
    let message: LiveMessage
    try { message = JSON.parse(typeof event.data === 'string' ? event.data : new TextDecoder().decode(event.data)) }
    catch { return }
    if (message.error) return end('', 'Gemini Live returned an error. Start a new chat to try again.')
    if (message.setupComplete) {
      window.clearTimeout(session.timer)
      setState('ready')
      return
    }
    const content = message.serverContent
    if (!content) return
    if (content.interrupted) session.audio?.clear()
    const parts = content.modelTurn?.parts ?? []
    const text = content.outputTranscription?.text ?? parts.filter((part) => !part.thought).map((part) => part.text ?? '').join('')
    if (text) {
      const continuesReply = session.replyStarted
      session.replyStarted = true
      setChat((previous) => {
        const last = previous.at(-1)
        return continuesReply && last?.role === 'pet'
          ? [...previous.slice(0, -1), { role: 'pet', text: last.text + text }]
          : [...previous.slice(-18), { role: 'pet', text }]
      })
    }
    if (!mutedRef.current && !content.interrupted) {
      for (const part of parts) {
        const { data, mimeType } = part.inlineData ?? {}
        if (data && mimeType?.startsWith('audio/pcm')) session.audio?.play(data, mimeType)
      }
    }
    if (content.turnComplete || content.interrupted) {
      session.replyStarted = false
      window.clearTimeout(session.timer)
      setWaiting(false)
    }
  }

  async function start() {
    if (active.current) return
    const session: Session = { request: new AbortController() }
    active.current = session
    try { session.audio = createLiveAudio() } catch { /* The transcript works without audio playback. */ }
    setState('connecting')
    setChat([])
    setError('')
    setNotice('')
    session.timer = window.setTimeout(() => end('', 'Gemini Live took too long to connect. Please try again.'), 15_000)
    try {
      const response = await fetch('/api/live/token', {
        method: 'POST', headers: { 'X-Deskling-Intent': 'live-session' }, signal: session.request.signal,
      })
      const data = await response.json()
      if (active.current !== session) return
      if (!response.ok) return end('', data.error || 'Gemini Live is unavailable. Please try again.')
      if (!data.token || !data.model || !Number.isFinite(data.expiresAt)) throw new Error('Invalid Live session')
      const url = new URL(socketUrl)
      url.searchParams.set('access_token', data.token)
      const socket = new WebSocket(url)
      session.socket = socket
      socket.binaryType = 'arraybuffer'
      socket.onopen = () => {
        if (active.current !== session) return
        socket.send(JSON.stringify({
          setup: {
            model: data.model.startsWith('models/') ? data.model : `models/${data.model}`,
            generationConfig: { responseModalities: ['AUDIO'] },
            outputAudioTranscription: {},
          },
        }))
      }
      socket.onmessage = (event) => receive(session, event)
      socket.onerror = () => {
        if (active.current === session) end('', 'Gemini Live lost its connection. Start a new chat to try again.')
      }
      socket.onclose = (event) => {
        if (active.current !== session) return
        if (event.wasClean) end('The Live session ended. Start a new chat to continue.')
        else end('', 'Gemini Live disconnected. Check your connection or the configured Live model.')
      }
      session.expiry = window.setTimeout(() => {
        end('The five-minute Live session ended. Start a new chat to continue.')
      }, Math.max(0, data.expiresAt - Date.now()))
    } catch {
      if (active.current === session) end('', 'Couldn’t connect to Gemini Live. Check your connection and try again.')
    }
  }

  async function shareCamera() {
    const session = active.current
    if (!session || session.cameraRequest || session.camera) return
    const video = preview.current
    if (!video || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera sharing requires HTTPS or localhost.')
      return
    }
    const marker = {}
    session.cameraRequest = marker
    setCameraState('starting')
    setCameraError('')
    const stillRequested = () => active.current === session && session.cameraRequest === marker
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 } }, audio: false,
      })
      if (!stillRequested()) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      session.camera = stream
      video.srcObject = stream
      setCameraState('sharing')
      await video.play()
      if (!stillRequested()) return
      const canvas = document.createElement('canvas')
      const drawing = canvas.getContext('2d')
      if (!drawing) throw new Error('Camera frames unavailable')
      const track = stream.getVideoTracks()[0]
      track?.addEventListener('ended', () => {
        if (!stillRequested()) return
        unshare(session, video)
        setCameraState('off')
        setCameraError('The shared camera disconnected.')
      }, { once: true })
      session.frames = window.setInterval(() => {
        const socket = session.socket
        if (!stillRequested() || !socket || socket.readyState !== WebSocket.OPEN || socket.bufferedAmount > 256_000 ||
            video.readyState < 2 || !video.videoWidth || !video.videoHeight) return
        canvas.width = Math.min(480, video.videoWidth)
        canvas.height = Math.max(1, Math.round(canvas.width * video.videoHeight / video.videoWidth))
        drawing.drawImage(video, 0, 0, canvas.width, canvas.height)
        const data = canvas.toDataURL('image/jpeg', 0.65).split(',')[1]
        if (data) socket.send(JSON.stringify({ realtimeInput: { video: { data, mimeType: 'image/jpeg' } } }))
      }, 1000)
    } catch (reason) {
      if (!stillRequested()) return
      unshare(session, video)
      setCameraState('off')
      setCameraError(reason instanceof Error && reason.name === 'NotAllowedError'
        ? 'Camera permission was blocked. You can keep chatting by text.'
        : 'Couldn’t share this camera. You can keep chatting by text.')
    }
  }

  function stopMicrophone(session: Session) {
    const request = session.microphone
    if (!request) return
    session.microphone = undefined
    request.abort()
    setMicState('off')
    if (session.sentMicAudio && session.socket?.readyState === WebSocket.OPEN) {
      session.sentMicAudio = false
      try { session.socket.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } })) }
      catch { end('', 'Gemini Live disconnected. Start a new chat to try again.') }
    }
  }

  async function startMicrophone() {
    const session = active.current
    if (!session || session.microphone || session.socket?.readyState !== WebSocket.OPEN) return
    setMicError('')
    if (!navigator.mediaDevices?.getUserMedia || typeof AudioWorkletNode === 'undefined') {
      setMicError('This browser can’t share the mic here. Try HTTPS or localhost, or type your question.')
      return
    }
    const request = new AbortController()
    session.microphone = request
    session.sentMicAudio = false
    setMicState('starting')
    const stillRequested = () => active.current === session && session.microphone === request
    try {
      await openLiveMicrophone(request.signal, (audio) => {
        const socket = session.socket
        if (!stillRequested() || !socket || socket.readyState !== WebSocket.OPEN || socket.bufferedAmount > 256_000) return
        try {
          socket.send(JSON.stringify({ realtimeInput: { audio } }))
          session.sentMicAudio = true
        } catch {
          end('', 'Gemini Live disconnected. Start a new chat to try again.')
        }
      }, () => {
        if (!stillRequested()) return
        stopMicrophone(session)
        setMicError('The microphone stopped. Turn it on again or type your question.')
      })
      if (stillRequested()) setMicState('on')
    } catch (reason) {
      if (!stillRequested()) return
      stopMicrophone(session)
      setMicError(reason instanceof Error && (reason.name === 'NotAllowedError' || reason.name === 'SecurityError')
        ? 'Microphone permission was blocked. Allow it in your browser or type your question.'
        : 'Couldn’t start the microphone. Try again or type your question.')
    }
  }

  function send(event: FormEvent) {
    event.preventDefault()
    const session = active.current
    const text = question.trim()
    if (!session?.socket || state !== 'ready' || session.microphone || waiting || !text) return
    session.replyStarted = false
    setChat((previous) => [...previous.slice(-18), { role: 'user', text }])
    setQuestion('')
    setWaiting(true)
    session.audio?.clear()
    session.timer = window.setTimeout(() => end('', 'Gemini Live took too long to reply. Start a new chat to try again.'), 35_000)
    try { session.socket.send(JSON.stringify({ realtimeInput: { text } })) }
    catch { end('', 'Gemini Live disconnected. Start a new chat to try again.') }
  }

  return <section className="panel live-desk" aria-labelledby="live-title">
    <div className="panel-heading">
      <span className="icon-tile sage"><MessageCircle aria-hidden="true" /></span>
      <div>
        <h2 id="live-title">Ask {petName} about your desk</h2>
        <p>Type or ask out loud and hear a reply from Gemini Live. The mic and camera start off. Posture tracking stays on your device.</p>
      </div>
    </div>
    <div className="live-actions">
      {state === 'idle'
        ? <button type="button" className="button primary" onClick={start}>Start Gemini Live</button>
        : <button type="button" className="button secondary" onClick={() => end('Live chat ended.')}>End Live chat</button>}
      {state === 'ready' && (micState === 'off'
        ? <button type="button" className="button secondary" disabled={waiting} onClick={startMicrophone}><Mic aria-hidden="true" /> Turn mic on</button>
        : <button type="button" className={`button ${micState === 'on' ? 'mic-active' : 'secondary'}`} onClick={() => {
          if (active.current) stopMicrophone(active.current)
        }}><MicOff aria-hidden="true" /> {micState === 'starting' ? 'Cancel mic request' : 'Turn mic off'}</button>)}
      {state === 'ready' && (cameraState === 'off'
        ? <button type="button" className="button secondary" onClick={shareCamera}><Camera aria-hidden="true" /> Share camera with Gemini</button>
        : <button type="button" className="button secondary" onClick={() => {
          if (active.current) unshare(active.current, preview.current)
          setCameraState('off')
        }}><VideoOff aria-hidden="true" /> {cameraState === 'starting' ? 'Cancel camera request' : 'Stop sharing camera'}</button>)}
      {state !== 'idle' && <button type="button" className="button secondary" onClick={toggleVoice}>
        {muted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
        {muted ? 'Unmute pet' : 'Mute pet'}
      </button>}
    </div>
    <p className="live-status" role="status">
      {state === 'connecting' ? 'Connecting to Gemini Live…' : state === 'ready'
        ? cameraState === 'sharing' ? 'Live · Camera sharing is on' : 'Live · Camera sharing is off'
        : notice}
    </p>
    {error && <p className="feedback error" role="alert">{error}</p>}
    {cameraError && <p className="feedback error" role="alert">{cameraError}</p>}
    {micError && <p className="feedback error" role="alert">{micError}</p>}
    {state === 'ready' && <p className="live-status" role="status">
      {micState === 'on' ? 'Mic on · Gemini is listening' : micState === 'starting' ? 'Waiting for microphone access…' : 'Mic off'}
    </p>}
    <video className="live-preview" ref={preview} hidden={cameraState !== 'sharing'} playsInline muted
      aria-label="Preview of the camera shared with Gemini" />
    {chat.length > 0 && <ol className="live-transcript" ref={transcript} aria-label="Live desk conversation">
      {chat.map((message, index) => <li key={index} data-role={message.role}>
        <strong>{message.role === 'user' ? 'You' : petName}</strong>
        <p>{message.text}</p>
      </li>)}
    </ol>}
    {state === 'ready' && <form className="live-question" onSubmit={send}>
      <label htmlFor="live-question">Your desk question</label>
      <input id="live-question" value={question} maxLength={500} onChange={(event) => setQuestion(event.target.value)}
        placeholder="How should I position my laptop?" />
      <button className="button primary" type="submit" disabled={!question.trim() || waiting || micState !== 'off'}><Send aria-hidden="true" /> Ask {petName}</button>
    </form>}
    {waiting && <p role="status" className="live-status">{petName} is replying…</p>}
  </section>
}
