// Adapted from shakehandco/WhatsGuard at
// cc2eb89ced7ab4e813417548b3760730bb5e77c1.
// Copyright 2026 ShakeHand. Modified for KakiSteps SG.
// Licensed under the Apache License, Version 2.0.

import { describe, expect, it } from 'vitest'
import { ChatHistory, HISTORY_SIZE } from '../src/chat-history.js'
import type { IncomingMessage } from '@kakisteps/domain'

function msg(id: string, chatId: string, body: string): IncomingMessage {
  return {
    id,
    chatId,
    sender: `s${id}@c.us`,
    senderPn: null,
    senderName: `S${id}`,
    body,
    type: 'chat',
    timestamp: 0,
    hasMedia: false,
    fromMe: false,
    mediaMimeType: null,
    imageDataUrl: null
  }
}

describe('ChatHistory', () => {
  it('keeps at most HISTORY_SIZE messages per chat', () => {
    const h = new ChatHistory()
    for (let i = 0; i < 10; i++) h.record(msg(`m${i}`, 'chat-a', `body ${i}`))
    const ctx = h.context('chat-a')
    expect(ctx.length).toBe(HISTORY_SIZE)
    expect(ctx[0]?.body).toBe('body 5')
    expect(ctx[ctx.length - 1]?.body).toBe('body 9')
  })

  it('isolates buffers per chat', () => {
    const h = new ChatHistory()
    h.record(msg('a1', 'chat-a', 'aaa'))
    h.record(msg('b1', 'chat-b', 'bbb'))
    expect(h.context('chat-a').length).toBe(1)
    expect(h.context('chat-b').length).toBe(1)
    expect(h.context('chat-c').length).toBe(0)
  })

  it('excludes the analysed message from context', () => {
    const h = new ChatHistory()
    h.record(msg('a1', 'chat-a', 'hello'))
    h.record(msg('a2', 'chat-a', 'how are you'))
    const ctx = h.context('chat-a', 'a2')
    expect(ctx.length).toBe(1)
    expect(ctx[0]?.id).toBe('a1')
  })

  it('clears all buffers or one chat', () => {
    const h = new ChatHistory()
    h.record(msg('a1', 'chat-a', 'x'))
    h.record(msg('b1', 'chat-b', 'y'))
    h.clear('chat-a')
    expect(h.context('chat-a').length).toBe(0)
    expect(h.context('chat-b').length).toBe(1)
    h.clear()
    expect(h.size()).toBe(0)
  })
})
