// Adapted from shakehandco/WhatsGuard at
// cc2eb89ced7ab4e813417548b3760730bb5e77c1.
// Copyright 2026 ShakeHand. Modified for KakiSteps SG.
// Licensed under the Apache License, Version 2.0.

/** Extract just the digits of a WhatsApp id/number for safe-list comparison. */
export function normalizeNumber(raw: string): string {
  return raw.replace(/\D/g, '')
}

/**
 * Decide whether a number is safe-listed. Matches on trailing digits so that
 * "+1 (234) 567-8900", "12345678900", and "12345678900@c.us" all compare equal.
 */
export function isSafeListed(sender: string, safeList: string[]): boolean {
  const s = normalizeNumber(sender)
  if (!s) return false
  return safeList.some((entry) => {
    const e = normalizeNumber(entry)
    if (!e) return false
    const shorter = e.length < s.length ? e : s
    const longer = e.length < s.length ? s : e
    return longer.endsWith(shorter)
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
  const head = digits.slice(0, digits.length - 4)
  const maskedMid = head.slice(0, 3) + '*'.repeat(Math.max(0, head.length - 3))
  return `+${maskedMid}${tail}`
}

/** SHA-256 hex digest for storing message/sender identity without raw JIDs. */
export async function hashId(raw: string): Promise<string> {
  const data = new TextEncoder().encode(raw)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}
