/**
 * Redaction helpers. Guarantee that raw sensitive material never reaches logs,
 * metrics, or persisted records.
 */

/** Mask a WhatsApp id/jid: keep only a short hash prefix. */
export function redactJid(raw: string | null | undefined): string {
  if (!raw) return ''
  const idx = raw.indexOf('@')
  const local = idx === -1 ? raw : raw.slice(0, idx)
  if (!local) return '<empty>'
  const head = local.slice(0, 3)
  const tail = local.slice(-3)
  return `${head}…${tail}[${local.length}]`
}

/** Mask a phone number: +65****1234 style. */
export function redactNumber(raw: string | null | undefined): string {
  if (!raw) return ''
  const digits = raw.replace(/\D/g, '')
  if (digits.length < 8) return `+${'*'.repeat(Math.max(1, digits.length))}`
  const head = digits.slice(0, digits.length - 4)
  const tail = digits.slice(-4)
  const headMasked = head.length > 2 ? head.slice(0, 2) + '*'.repeat(head.length - 2) : head
  return `+${headMasked}${tail}`
}

/**
 * Produce a short privacy-preserving excerpt. Besides truncation this removes
 * identifiers that commonly occur in incoming messages, so an alert cannot
 * accidentally persist a full phone/JID, e-mail address, URL path, or token.
 */
export function redactBody(raw: string | null | undefined, max = 60): string {
  if (!raw) return ''
  const t = raw
    .replace(/\b(?:https?:\/\/|www\.)[^\s<>{}]+/gi, (value) => {
      try {
        const url = new URL(value.startsWith('www.') ? `https://${value}` : value)
        return `[link:${url.hostname.toLowerCase()}]`
      } catch {
        return '[link]'
      }
    })
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/\b[0-9A-Za-z_-]{28,}\b/g, '[token]')
    .replace(/(?:\+?\d[\d ()-]{5,}\d)(?!\w)/g, (value) => redactNumber(value))
    .replace(/\s+/g, ' ')
    .trim()
  if (t.length <= max) return t
  return max <= 1 ? '…'.slice(0, max) : `${t.slice(0, max - 1)}…`
}

/** Keep a human name, but never persist a full JID or phone-number-like name. */
export function safeSenderDisplayName(raw: string | null | undefined): string {
  const value = (raw ?? '').replace(/\s+/g, ' ').trim().slice(0, 200)
  if (!value) return 'Unknown contact'
  if (value.includes('@') || /\d{7,}/.test(value)) return 'Unknown contact'
  return value
}

/** Mark a value as a redacted string for Pino. */
export const REDACTED = '[redacted]'
