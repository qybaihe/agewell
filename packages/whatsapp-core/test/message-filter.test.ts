// Adapted from shakehandco/WhatsGuard at
// cc2eb89ced7ab4e813417548b3760730bb5e77c1.
// Copyright 2026 ShakeHand. Modified for KakiSteps SG.
// Licensed under the Apache License, Version 2.0.

import { describe, expect, it } from 'vitest'
import { filterMessage } from '../src/message-filter.js'
import { isMediaType, isSystemType, isSupportedIncomingType } from '../src/message-type.js'
import type { IncomingMessage } from '@kakisteps/domain'

function msg(overrides: Partial<IncomingMessage> = {}): IncomingMessage {
  return {
    id: 'm1',
    chatId: 'c@s.whatsapp.net',
    sender: 's@s.whatsapp.net',
    senderPn: null,
    senderName: 'S',
    body: 'hello there this is a message',
    type: 'chat',
    timestamp: 0,
    hasMedia: false,
    fromMe: false,
    mediaMimeType: null,
    imageDataUrl: null,
    ...overrides
  }
}

describe('filterMessage', () => {
  it('drops own outgoing messages', () => {
    const r = filterMessage(msg({ fromMe: true }), [])
    expect(r.pass).toBe(false)
    expect(r.reason).toBe('from_me')
  })

  it('drops safe-listed senders', () => {
    const r = filterMessage(msg({ sender: '6591234567@s.whatsapp.net' }), ['6591234567'])
    expect(r.pass).toBe(false)
    expect(r.reason).toBe('safe_listed_sender')
  })

  it('drops system notifications', () => {
    const r = filterMessage(msg({ type: 'protocol' }), [])
    expect(r.pass).toBe(false)
    expect(r.reason).toBe('system_notification')
  })

  it('drops status broadcasts even when represented as chat text', () => {
    const r = filterMessage(msg({ chatId: 'status@broadcast', type: 'chat' }), [])
    expect(r.pass).toBe(false)
    expect(r.reason).toBe('system_notification')
  })

  it('drops short text', () => {
    const r = filterMessage(msg({ body: 'ok' }), [])
    expect(r.pass).toBe(false)
    expect(r.reason).toBe('too_short')
  })

  it('passes media regardless of caption length', () => {
    const r = filterMessage(msg({ type: 'image', hasMedia: true, body: 'x' }), [])
    expect(r.pass).toBe(true)
  })

  it('passes a normal message', () => {
    const r = filterMessage(msg(), [])
    expect(r.pass).toBe(true)
  })
})

describe('message types', () => {
  it('classifies media types', () => {
    expect(isMediaType('image')).toBe(true)
    expect(isMediaType('video')).toBe(true)
    expect(isMediaType('chat')).toBe(false)
  })

  it('classifies system types', () => {
    expect(isSystemType('protocol')).toBe(true)
    expect(isSystemType('reaction')).toBe(true)
    expect(isSystemType('call_log')).toBe(true)
    expect(isSystemType('chat')).toBe(false)
  })

  it('supports only chat and image for v1', () => {
    expect(isSupportedIncomingType('chat')).toBe(true)
    expect(isSupportedIncomingType('image')).toBe(true)
    expect(isSupportedIncomingType('video')).toBe(false)
    expect(isSupportedIncomingType('document')).toBe(false)
  })
})
