import { useEffect, useRef, useState } from 'react'
import { Camera, ImagePlus, LoaderCircle, Sparkles } from 'lucide-react'
import options from '../shared/options.json'
import { postureLabels } from './posture'
import type { Reading } from './posture'

type Advice = { kind: 'adjustment' | 'more_context'; message: string }
const types = ['image/jpeg', 'image/png', 'image/webp']

export function DeskAdvice({ latestReading }: { latestReading: () => Reading }) {
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [constraints, setConstraints] = useState<string[]>([])
  const [sharePosture, setSharePosture] = useState(false)
  const [advice, setAdvice] = useState<Advice | null>(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const controller = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!file) {
      setPreview('')
      return
    }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  useEffect(() => () => controller.current?.abort(), [])

  function choose(selected: File | undefined) {
    setAdvice(null)
    setError('')
    setFile(null)
    if (!selected) return
    if (!types.includes(selected.type)) return setError('Choose a JPEG, PNG, or WebP photo.')
    if (selected.size > options.maxImageBytes) return setError('Choose a photo up to 5 MB.')
    if (selected.size === 0) return setError('This photo is empty. Choose another file.')
    setFile(selected)
  }

  async function analyze(event: React.FormEvent) {
    event.preventDefault()
    if (controller.current) return
    if (!file) return setError('Choose a desk photo first.')
    const request = new AbortController()
    controller.current = request
    setPending(true)
    setAdvice(null)
    setError('')
    const data = new FormData()
    data.set('photo', file)
    data.set('constraints', JSON.stringify(constraints))
    const reading = latestReading()
    if (sharePosture && reading !== 'unclear') {
      data.set('posture', postureLabels[reading])
    }
    try {
      const response = await fetch('/api/desk-advice', { method: 'POST', body: data, signal: request.signal })
      const result = await response.json().catch(() => null)
      if (!response.ok || !result?.message) {
        setError(result?.error || 'Desk photo advice is temporarily unavailable. Try again in a moment.')
        return
      }
      setAdvice(result)
    } catch {
      if (!request.signal.aborted) setError('Couldn’t reach the advice service. Check your connection and try again.')
    } finally {
      if (controller.current === request) {
        controller.current = null
        if (!request.signal.aborted) setPending(false)
      }
    }
  }

  return <section className="panel advice" id="desk-advice" aria-labelledby="advice-title">
    <div className="panel-heading">
      <span className="icon-tile peach"><Sparkles aria-hidden="true" /></span>
      <div>
        <h2 id="advice-title">Help me adjust my desk</h2>
        <p>Share a photo of your setup and get one practical adjustment from Gemini.</p>
      </div>
    </div>
    <form onSubmit={analyze}>
      <div className="advice-grid">
        <div className="upload">
          {preview && <img src={preview} alt="Your selected desk photo" onError={() => {
            setFile(null)
            setError('This photo couldn’t be previewed. Try another file.')
          }} />}
          <label className="upload-target">
            <input type="file" accept={types.join(',')} disabled={pending}
              onChange={(event) => {
                choose(event.target.files?.[0])
                event.target.value = ''
              }} />
            {preview ? <Camera aria-hidden="true" /> : <ImagePlus aria-hidden="true" />}
            <strong>{preview ? 'Change photo' : 'Choose a desk photo'}</strong>
            <small>JPEG, PNG, or WebP · up to 5 MB</small>
          </label>
        </div>
        <fieldset disabled={pending}>
          <legend>What should we work around?</legend>
          <div className="constraints">
            {options.constraints.map((constraint) => <label key={constraint} className="chip">
              <input type="checkbox" checked={constraints.includes(constraint)} onChange={(event) => {
                setConstraints(event.target.checked ? [...constraints, constraint] : constraints.filter((item) => item !== constraint))
                setAdvice(null)
              }} />
              <span>{constraint}</span>
            </label>)}
          </div>
          <label className="share">
            <input type="checkbox" checked={sharePosture} onChange={(event) => {
              setSharePosture(event.target.checked)
              setAdvice(null)
            }} />
            Include my posture reading if available
          </label>
        </fieldset>
      </div>
      <div className="advice-actions">
        <button className="button primary" disabled={pending} type="submit">
          {pending ? <LoaderCircle className="spinner" aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
          {pending ? 'Analyzing photo…' : 'Analyze photo'}
        </button>
        <small>Analyze sends your selected photo and options to Gemini. Deskling doesn’t save the photo.</small>
      </div>
      {pending && <p className="sr-only" role="status">Analyzing your desk photo.</p>}
      {error && <p className="feedback error" role="alert">{error}</p>}
      {advice && <div className="feedback" role="status">
        <strong>{advice.kind === 'more_context' ? 'A little more context' : 'One thing to try'}</strong>
        <p>{advice.message}</p>
      </div>}
    </form>
  </section>
}
