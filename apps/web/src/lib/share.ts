/**
 * Build a redacted family-share summary (no session/auth data) and share it.
 * Prefers the Web Share API and requires an explicit user click. Falls back to
 * a WhatsApp wa.me deep link with prefilled text. Never auto-sends.
 */
export async function shareWithFamily(input: {
  title: string
  body: string
}): Promise<'shared' | 'wa-fallback' | 'copied' | 'unsupported'> {
  const text = `${input.title}\n\n${input.body}`

  const nav = navigator as Navigator & { share?: (data: ShareData) => Promise<void> }
  if (nav.share) {
    try {
      await nav.share({ title: input.title, text })
      return 'shared'
    } catch (err) {
      // AbortError = user cancelled; fall through to copy fallback.
      if ((err as Error).name === 'AbortError') return 'unsupported'
    }
  }
  // Fallback: copy to clipboard (explicit click already happened).
  try {
    await navigator.clipboard.writeText(text)
    return 'copied'
  } catch {
    /* continue to wa.me fallback */
  }
  const wa = `https://wa.me/?text=${encodeURIComponent(text)}`
  window.open(wa, '_blank', 'noopener,noreferrer')
  return 'wa-fallback'
}
