import { useCallback, useEffect, useRef, useState } from 'react'
import { desk } from './bridge'

export function useDesktopVoice(enabled: boolean, muted: boolean, volume: number) {
  const current = useRef<{ audio: HTMLAudioElement; url: string } | null>(null)
  const version = useRef(0)
  const [speaking, setSpeaking] = useState(false)
  const [problem, setProblem] = useState('')

  const stop = useCallback(() => {
    version.current += 1
    const item = current.current
    current.current = null
    if (item) {
      item.audio.pause()
      URL.revokeObjectURL(item.url)
    }
    setSpeaking(false)
    void desk.action({ type: 'stopVoice' })
  }, [])

  useEffect(() => {
    if (!enabled || muted) stop()
  }, [enabled, muted, stop])
  useEffect(() => {
    if (current.current) current.current.audio.volume = volume / 100
  }, [volume])
  useEffect(() => stop, [stop])

  async function say(text: string) {
    if (!enabled || muted) return
    stop()
    const id = version.current
    setProblem('')
    try {
      const data = await desk.speak(text)
      if (id !== version.current) return
      if (!data) throw new Error('Voice unavailable')
      const bytes = Uint8Array.from(atob(data), (char) => char.charCodeAt(0))
      const url = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }))
      const audio = new Audio(url)
      current.current = { audio, url }
      audio.volume = volume / 100
      audio.onplaying = () => { if (version.current === id) setSpeaking(true) }
      audio.onpause = audio.onended = () => { if (version.current === id) setSpeaking(false) }
      audio.onended = () => {
        if (version.current !== id) return
        URL.revokeObjectURL(url)
        current.current = null
        setSpeaking(false)
      }
      await audio.play()
    } catch {
      if (id === version.current) {
        stop()
        setProblem('Windows speech is unavailable. Check that an English female speech voice is installed.')
      }
    }
  }

  return { speaking, say, stop, problem }
}
