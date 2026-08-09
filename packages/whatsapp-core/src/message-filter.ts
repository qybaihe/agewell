// Adapted from shakehandco/WhatsGuard at
// cc2eb89ced7ab4e813417548b3760730bb5e77c1.
// Copyright 2026 ShakeHand. Modified for KakiSteps SG.
// Licensed under the Apache License, Version 2.0.

import type { IncomingMessage } from '@kakisteps/domain'
import { isSafeListedSender, normalizeNumber } from './numbers.js'
import { isMediaType, isSystemType } from './message-type.js'

/** Minimum text length (characters) for a non-media message to be analysed. */
export const MIN_TEXT_LENGTH = 6

/** Why the pre-filter dropped a message (for logging / metrics only). */
export type FilterDropReason =
  | 'too_short'
  | 'system_notification'
  | 'safe_listed_sender'
  | 'from_me'
  | 'duplicate'

export interface FilterResult {
  pass: boolean
  reason?: FilterDropReason
}

/**
 * Pure pre-filter. Runs before any LLM call. Drops:
 *   (a) the elder's own outgoing messages,
 *   (b) safe-listed senders (trusted family/contacts),
 *   (c) system/protocol notifications,
 *   (d) text messages shorter than MIN_TEXT_LENGTH (media bypasses this).
 * Only messages that survive all four are sent for analysis.
 */
export function filterMessage(
  msg: IncomingMessage,
  safeList: string[],
  opts: { minTextLength?: number } = {}
): FilterResult {
  if (msg.fromMe) {
    return { pass: false, reason: 'from_me' }
  }
  if (msg.chatId === 'status@broadcast' || msg.sender === 'status@broadcast') {
    return { pass: false, reason: 'system_notification' }
  }
  if (isSafeListedSender(msg.sender, msg.senderPn, safeList)) {
    return { pass: false, reason: 'safe_listed_sender' }
  }
  if (isSystemType(msg.type)) {
    return { pass: false, reason: 'system_notification' }
  }
  if (!msg.hasMedia && !isMediaType(msg.type)) {
    if (msg.body.trim().length < (opts.minTextLength ?? MIN_TEXT_LENGTH)) {
      return { pass: false, reason: 'too_short' }
    }
  }
  return { pass: true }
}

/** Format a normalized number for display in the UI. */
export function displayNumber(raw: string): string {
  const digits = normalizeNumber(raw)
  if (!digits) return raw
  return `+${digits}`
}
