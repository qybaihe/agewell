// Adapted from shakehandco/WhatsGuard at
// cc2eb89ced7ab4e813417548b3760730bb5e77c1.
// Copyright 2026 ShakeHand. Modified for KakiSteps SG.
// Licensed under the Apache License, Version 2.0.

/**
 * Normalised message-type vocabulary (adapted from WhatsGuard's mapType).
 * Baileys content-type keys are mapped to this vocabulary by the bridge.
 */

/** Message types that carry analysable media (bypass the text length check). */
const MEDIA_TYPES = new Set(['image', 'video', 'ptt', 'audio'])

/**
 * System/protocol notifications, never real conversation. Always dropped —
 * group joins/leaves, the E2E-encryption banner, missed calls, security-code
 * changes, protocol/reaction frames, etc.
 */
const SYSTEM_TYPES = new Set([
  'e2e_notification',
  'notification',
  'notification_template',
  'gp2',
  'call_log',
  'ciphertext',
  'protocol',
  'revoked',
  'debug',
  'security',
  'broadcast_notification',
  'reaction'
])

export function isMediaType(type: string): boolean {
  return MEDIA_TYPES.has(type)
}

export function isSystemType(type: string): boolean {
  return SYSTEM_TYPES.has(type)
}

/** First-version supported incoming content: text and image messages. */
export function isSupportedIncomingType(type: string): boolean {
  return type === 'chat' || type === 'image'
}
