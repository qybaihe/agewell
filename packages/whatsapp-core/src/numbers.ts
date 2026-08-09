// Adapted from shakehandco/WhatsGuard at
// cc2eb89ced7ab4e813417548b3760730bb5e77c1.
// Copyright 2026 ShakeHand. Modified for KakiSteps SG.
// Licensed under the Apache License, Version 2.0.

export const MIN_TRUSTED_NUMBER_DIGITS = 8
export const MAX_E164_DIGITS = 15

/** Extract the phone-number digits while dropping JID/device suffixes. */
export function normalizeNumber(raw: string): string {
  const local = raw.split('@', 1)[0] ?? raw
  const withoutDevice = local.split(':', 1)[0] ?? local
  return withoutDevice.replace(/\D/g, '')
}

/** Validate and canonicalise a user-entered international trusted number. */
export function normalizeTrustedNumber(raw: string): string | null {
  const trimmed = raw.trim()
  if (!/^\+?[0-9 ()-]+$/.test(trimmed)) return null
  const digits = normalizeNumber(trimmed)
  if (digits.length < MIN_TRUSTED_NUMBER_DIGITS || digits.length > MAX_E164_DIGITS) {
    return null
  }
  if (digits.startsWith('0')) return null
  // A leading + is unambiguous E.164. Singapore numbers may also be entered
  // as 65 followed by the local eight digits.
  if (!trimmed.startsWith('+') && !(digits.startsWith('65') && digits.length === 10)) {
    return null
  }
  return digits
}

/**
 * Decide whether a number is safe-listed. Only full normalised-number matches
 * are accepted; short suffixes are deliberately rejected to avoid trusting a
 * large set of unrelated senders.
 */
export function isSafeListed(sender: string, safeList: string[]): boolean {
  const s = normalizeNumber(sender)
  if (s.length < MIN_TRUSTED_NUMBER_DIGITS) return false
  return safeList.some((entry) => {
    const e = normalizeNumber(entry)
    return e.length >= MIN_TRUSTED_NUMBER_DIGITS && e === s
  })
}

/**
 * True if a message's sender is trusted. Matches the safe-list against the
 * sender id and, for LID-routed chats, the resolved phone number — a trusted
 * number must work regardless of routing.
 */
export function isSafeListedSender(
  sender: string,
  senderPn: string | null,
  safeList: string[]
): boolean {
  return (
    isSafeListed(sender, safeList) || (!!senderPn && isSafeListed(senderPn, safeList))
  )
}

/** Mask a phone number for display: keep country code + last 4 digits. */
export function maskNumber(raw: string): string {
  const digits = normalizeNumber(raw)
  if (digits.length < 8) return `+${digits.slice(-4)}`
  const tail = digits.slice(-4)
  const visiblePrefix = digits.slice(0, 2)
  return `+${visiblePrefix}${'*'.repeat(Math.max(1, digits.length - 6))}${tail}`
}

/** SHA-256 hex digest for storing message/sender identity without raw JIDs. */
export async function hashId(raw: string): Promise<string> {
  const data = new TextEncoder().encode(raw)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}
