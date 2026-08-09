import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Language } from '@kakisteps/domain'

export type SpeechState = 'idle' | 'playing' | 'paused' | 'unavailable'

export function useSpeech(text: string, language: Language) {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window
  const [state, setState] = useState<SpeechState>(supported ? 'idle' : 'unavailable')
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null)

  const stop = useCallback(() => {
    if (!supported) return
    window.speechSynthesis.cancel()
    utteranceRef.current = null
    setState('idle')
  }, [supported])

  const speak = useCallback(() => {
    if (!supported || !text.trim()) {
      setState('unavailable')
      return
    }
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = language === 'zh-CN' ? 'zh-CN' : 'en-SG'
    const prefix = language === 'zh-CN' ? 'zh' : 'en'
    const voice = window.speechSynthesis
      .getVoices()
      .find((item) => item.lang.toLowerCase().startsWith(prefix))
    if (voice) utterance.voice = voice
    utterance.onend = () => {
      if (utteranceRef.current === utterance) {
        utteranceRef.current = null
        setState('idle')
      }
    }
    utterance.onerror = () => {
      if (utteranceRef.current === utterance) {
        utteranceRef.current = null
        setState('idle')
      }
    }
    utteranceRef.current = utterance
    window.speechSynthesis.speak(utterance)
    setState('playing')
  }, [language, supported, text])

  const toggle = useCallback(() => {
    if (!supported) return
    if (state === 'playing') {
      window.speechSynthesis.pause()
      setState('paused')
    } else if (state === 'paused') {
      window.speechSynthesis.resume()
      setState('playing')
    } else {
      speak()
    }
  }, [speak, state, supported])

  useEffect(() => stop, [stop])

  return useMemo(
    () => ({ state, speak, toggle, stop, supported }),
    [state, speak, toggle, stop, supported]
  )
}
