import type { Language } from '@kakisteps/domain'

/** Browser speech synthesis read-aloud. Returns a stop function. */
export function speak(text: string, language: Language, onEnd?: () => void): (() => void) | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null
  const synth = window.speechSynthesis
  synth.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = language === 'zh-CN' ? 'zh-CN' : 'en-SG'
  utterance.rate = 0.92
  if (onEnd) {
    utterance.onend = onEnd
    utterance.onerror = onEnd
  }
  synth.speak(utterance)
  return () => {
    try {
      synth.cancel()
    } catch {
      /* noop */
    }
  }
}

export function stopSpeaking(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  try {
    window.speechSynthesis.cancel()
  } catch {
    /* noop */
  }
}

export function speechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}
