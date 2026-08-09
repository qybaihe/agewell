// Adapted from shakehandco/WhatsGuard at
// cc2eb89ced7ab4e813417548b3760730bb5e77c1.
// Copyright 2026 ShakeHand. Modified for KakiSteps SG.
// Licensed under the Apache License, Version 2.0.

import type { ChatMessage, IncomingMessage } from '@kakisteps/domain'

/** How many recent messages of context to keep per chat. */
export const HISTORY_SIZE = 5

/**
 * In-memory, transient rolling buffer of the last HISTORY_SIZE messages per
 * chat. Used purely to give the classifier conversational context so it can
 * judge a thread rather than an isolated line. Never persisted to disk.
 */
export class ChatHistory {
  private readonly buffers = new Map<string, ChatMessage[]>()

  /** Record a message into its chat buffer. */
  record(msg: IncomingMessage): void {
    const entry: ChatMessage = {
      id: msg.id,
      senderName: msg.senderName,
      body: msg.body,
      fromMe: msg.fromMe,
      timestamp: msg.timestamp
    }
    const buf = this.buffers.get(msg.chatId) ?? []
    buf.push(entry)
    if (buf.length > HISTORY_SIZE) buf.splice(0, buf.length - HISTORY_SIZE)
    this.buffers.set(msg.chatId, buf)
  }

  /**
   * Return the recent context for a chat: the last HISTORY_SIZE messages,
   * oldest first. If `excludeMessageId` is given (the message currently being
   * analysed), it is omitted so the model sees only prior turns.
   */
  context(chatId: string, excludeMessageId?: string): ChatMessage[] {
    const buf = this.buffers.get(chatId) ?? []
    if (!excludeMessageId) return [...buf]
    return buf.filter((m) => m.id !== excludeMessageId)
  }

  /** Drop a chat's buffer (or all buffers). */
  clear(chatId?: string): void {
    if (chatId) this.buffers.delete(chatId)
    else this.buffers.clear()
  }

  size(): number {
    return this.buffers.size
  }
}
