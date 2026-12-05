import { useCallback, useEffect, useRef, useState } from 'react'

const muteKey = 'deskling-pet-muted'

export function usePetVoice() {
  const supported = typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance === 'function'
  const [muted, setMuted] = useState(() => {
    try { return localStorage.getItem(muteKey) === 'true' } catch { return false }
  })
  const [failed, setFailed] = useState(false)
  const muteRef = useRef(muted)
  const current = useRef<SpeechSynthesisUtterance | null>(null)

  const cancel = useCallback(() => {
    if (!current.current) return
    current.current = null
    window.speechSynthesis.cancel()
  }, [])

  useEffect(() => {
    window.addEventListener('pagehide', cancel)
    return () => {
      window.removeEventListener('pagehide', cancel)
      cancel()
    }
  }, [cancel])

  const speak = useCallback((text: string) => {
    if (!supported || muteRef.current) return
    cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'en'
    utterance.rate = 0.95
    utterance.onstart = () => {
      if (current.current === utterance) setFailed(false)
    }
    utterance.onend = () => {
      if (current.current === utterance) current.current = null
    }
    utterance.onerror = ({ error }) => {
      if (current.current !== utterance) return
      current.current = null
      if (error !== 'canceled' && error !== 'interrupted') setFailed(true)
    }
    current.current = utterance
    try {
      window.speechSynthesis.speak(utterance)
    } catch {
      current.current = null
      setFailed(true)
    }
  }, [cancel, supported])

  function toggle() {
    const next = !muteRef.current
    muteRef.current = next
    setMuted(next)
    try { localStorage.setItem(muteKey, String(next)) } catch { /* The choice still applies until reload. */ }
    if (next) cancel()
    else speak('Pet voice is on.')
  }

  return { supported, muted, failed, speak, cancel, toggle }
}
