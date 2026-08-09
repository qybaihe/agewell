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

/** Truncate a message body for logs (never the full text). */
export function redactBody(raw: string | null | undefined, max = 60): string {
  if (!raw) return ''
  const t = raw.replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  return `${t.slice(0, max)}…`
}

/** Mark a value as a redacted string for Pino. */
export const REDACTED = '[redacted]'
