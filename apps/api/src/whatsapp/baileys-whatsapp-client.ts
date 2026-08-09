// Adapted from shakehandco/WhatsGuard at
// cc2eb89ced7ab4e813417548b3760730bb5e77c1.
// Copyright 2026 ShakeHand. Modified for KakiSteps SG.
// Licensed under the Apache License, Version 2.0.

import QRCode from 'qrcode'
import { HttpsProxyAgent } from 'https-proxy-agent'
import type { IncomingMessage } from '@kakisteps/domain'
import type { BridgeEvents, BridgeState, WhatsAppClient } from './whatsapp-client.js'
import type { AuthStateStore } from './auth-state-store.js'
import { logger } from '../logger.js'

// Baileys is ESM-only; load it lazily at runtime so the module graph stays
// simple and bundling works with tsup.
type BaileysModule = typeof import('baileys')

/** Bound reconnect attempts so a persistent failure can't loop forever. */
const MAX_RECONNECT_ATTEMPTS = 5
/** Shown in WhatsApp → Linked Devices. */
const BROWSER: [string, string, string] = ['KakiSteps SG', 'Chrome', '1.0.0']

/** Minimal no-op logger satisfying Baileys' ILogger (keeps protocol noise out). */
const silentLogger = {
  level: 'silent',
  child() {
    return silentLogger
  },
  trace() {},
  debug() {},
  info() {},
  warn() {},
  error() {},
  fatal() {}
} as unknown as NonNullable<Parameters<BaileysModule['default']>[0]['logger']>

/**
 * WhatsApp link via Baileys' WebSocket multi-device protocol — no Chromium, no
 * Puppeteer, no DOM injection. Messages and media arrive as native events.
 *
 * INVARIANT — strictly passive. This class exposes no method that sends,
 * replies, reacts, or marks-as-read. markOnlineOnConnect=false avoids
 * broadcasting presence.
 */
export class BaileysWhatsAppClient implements WhatsAppClient {
  readonly accountRef: string
  private baileys?: BaileysModule
  private sock?: ReturnType<BaileysModule['default']>
  private saveCreds?: () => Promise<void>
  private state: BridgeState = { status: 'initializing' }
  private reconnectAttempts = 0
  private closing = false
  private linkedNumber: string | null = null

  constructor(
    private readonly authStore: AuthStateStore,
    private readonly events: BridgeEvents,
    accountRef: string,
    private readonly maxImageBytes = 5 * 1024 * 1024,
    private readonly proxyUrl = ''
  ) {
    this.accountRef = accountRef
  }

  getState(): BridgeState {
    return this.state
  }

  getNumber(): string | null {
    return this.linkedNumber
  }

  private setState(status: BridgeState['status'], extra: Partial<BridgeState> = {}): void {
    this.state = { status, ...extra }
    this.events.onState(this.state)
  }

  async start(): Promise<void> {
    if (this.closing) return
    this.setState('initializing')
    const baileys = await loadBaileys()
    this.baileys = baileys
    const { useMultiFileAuthState } = baileys
    const { state, saveCreds } = await useMultiFileAuthState(this.authStore.directory())
    this.saveCreds = saveCreds
    this.spawnSocket(state as Parameters<BaileysModule['default']>[0]['auth'])
  }

  private spawnSocket(authState: Parameters<BaileysModule['default']>[0]['auth']): void {
    if (this.closing || !this.baileys) return
    const proxyAgent = this.proxyUrl ? new HttpsProxyAgent(this.proxyUrl) : undefined
    const sock = this.baileys.default({
      auth: authState,
      logger: silentLogger,
      browser: BROWSER,
      markOnlineOnConnect: false, // stay passive — don't broadcast presence
      syncFullHistory: false,
      ...(proxyAgent ? { agent: proxyAgent, fetchAgent: proxyAgent } : {})
    })
    this.sock = sock
    if (this.saveCreds) sock.ev.on('creds.update', this.saveCreds)
    sock.ev.on('connection.update', (u) => void this.onConnectionUpdate(u, authState))
    sock.ev.on('messages.upsert', (u) => void this.onMessagesUpsert(u))
  }

  private async onConnectionUpdate(
    update: Parameters<BaileysModule['default']> extends never ? never : {
      connection?: string
      lastDisconnect?: { error?: unknown }
      qr?: string
    },
    authState: Parameters<BaileysModule['default']>[0]['auth']
  ): Promise<void> {
    const { connection, lastDisconnect, qr } = update
    const { DisconnectReason } = this.baileys!

    if (qr) {
      try {
        const dataUrl = await QRCode.toDataURL(qr, { margin: 2, width: 320 })
        this.setState('qr')
        this.events.onQr(dataUrl)
      } catch {
        this.setState('qr')
        this.events.onQr(qr)
      }
    }

    if (connection === 'connecting') {
      this.setState(this.state.status === 'qr' ? 'connecting' : 'initializing')
    }

    if (connection === 'open') {
      this.reconnectAttempts = 0
      // sock.user is populated once the socket opens — capture the linked number
      // (id looks like "447700900123:12@s.whatsapp.net"; we want the digits).
      const rawId = (this.sock?.user as { id?: string } | undefined)?.id
      if (rawId) {
        const digits = rawId.split(':')[0]?.split('@')[0]?.replace(/\D/g, '')
        this.linkedNumber = digits ? `+${digits}` : null
      }
      this.setState('ready')
    }

    if (connection === 'close') {
      const statusCode = (lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)
        ?.output?.statusCode
      const loggedOut = statusCode === DisconnectReason.loggedOut

      if (this.closing) return
      if (loggedOut) {
        // The phone unlinked us — credentials are dead; a re-scan is required.
        this.setState('auth_failure', { detail: 'WhatsApp was unlinked. Please re-scan the code.' })
        return
      }
      if (this.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
        this.setState('disconnected', {
          detail: 'Could not reconnect. Please check your connection.'
        })
        return
      }
      this.reconnectAttempts += 1
      this.setState('reconnecting', { detail: `Reconnecting (attempt ${this.reconnectAttempts})…` })
      setTimeout(() => {
        if (!this.closing) this.spawnSocket(authState)
      }, 2000 * this.reconnectAttempts)
    }
  }

  private async onMessagesUpsert(upsert: { messages: unknown[]; type: string }): Promise<void> {
    if (upsert.type !== 'notify') return // only brand-new incoming messages
    for (const msg of upsert.messages) {
      await this.handleMessage(msg)
    }
  }

  private async handleMessage(msg: unknown): Promise<void> {
    const { getContentType, normalizeMessageContent } = this.baileys!
    const m = msg as {
      key: { remoteJid?: string; fromMe?: boolean; participant?: string; id?: string }
      message?: unknown
      pushName?: string
      messageTimestamp?: number | { low?: number; high?: number } | null
    }
    const remoteJid = m.key.remoteJid ?? ''

    // Ignore our own outgoing and status broadcasts.
    if (m.key.fromMe) return
    if (remoteJid === 'status@broadcast') return

    // Unwrap ephemeral / view-once / edited envelopes to reach the real content.
    const content = normalizeMessageContent(m.message as never)
    if (!content) return

    const contentType = getContentType(content) as string | undefined
    const incoming = this.toIncoming(
      m,
      remoteJid,
      contentType,
      content as unknown as Record<string, unknown>
    )

    // WhatsApp routes many 1:1 chats by an opaque LID; resolve the real number
    // for safe-list matching.
    incoming.senderPn = await this.resolveSenderPn(incoming.sender)

    // Decode images so the multimodal model can read scam screenshots/photos.
    if (contentType === 'imageMessage') {
      await this.attachImage(m as never, incoming)
    }
    this.events.onMessage(incoming)
  }

  /** Map a "…@lid" sender back to its phone-number jid via Baileys' LID store. */
  private async resolveSenderPn(sender: string): Promise<string | null> {
    if (!sender.endsWith('@lid')) return null
    try {
      const pn = await this.sock?.signalRepository?.lidMapping?.getPNForLID(sender)
      return pn ?? null
    } catch {
      return null
    }
  }

  private toIncoming(
    msg: {
      key: { remoteJid?: string; participant?: string; id?: string }
      pushName?: string
      messageTimestamp?: number | { low?: number; high?: number } | null
    },
    remoteJid: string,
    contentType: string | undefined,
    content: Record<string, unknown>
  ): IncomingMessage {
    const c = content as unknown as {
      conversation?: string
      extendedTextMessage?: { text?: string }
      imageMessage?: { caption?: string; mimetype?: string }
    }
    const body =
      c.conversation ??
      c.extendedTextMessage?.text ??
      c.imageMessage?.caption ??
      ''
    const sender = msg.key.participant || remoteJid
    return {
      id: msg.key.id ?? `${remoteJid}-${timestampOf(msg.messageTimestamp)}`,
      chatId: remoteJid,
      sender,
      senderPn: null,
      senderName: msg.pushName || sender,
      body: body ?? '',
      type: mapType(contentType, content),
      timestamp: timestampOf(msg.messageTimestamp),
      hasMedia: isMediaContent(contentType),
      fromMe: false,
      mediaMimeType: contentType === 'imageMessage'
        ? c.imageMessage?.mimetype ?? 'image/jpeg'
        : null,
      imageDataUrl: null
    }
  }

  private async attachImage(msg: unknown, incoming: IncomingMessage): Promise<void> {
    try {
      const buffer = (await this.baileys!.downloadMediaMessage(msg as never, 'buffer', {}, {
        logger: silentLogger,
        reuploadRequest: this.sock!.updateMediaMessage
      })) as Buffer
      const m = msg as { message?: { imageMessage?: { mimetype?: string } } }
      const mimetype = m.message?.imageMessage?.mimetype || 'image/jpeg'
      if (mimetype.startsWith('image/') && buffer.byteLength <= this.maxImageBytes) {
        incoming.mediaMimeType = mimetype
        incoming.imageDataUrl = `data:${mimetype};base64,${buffer.toString('base64')}`
      }
    } catch {
      // Media download can fail transiently; analyse text/metadata instead.
      logger.debug({ accountRef: this.accountRef }, 'media download failed')
    }
  }

  async shutdown(): Promise<void> {
    this.closing = true
    try {
      // logout() would unlink the device; we only want to drop the socket.
      this.sock?.end(undefined)
    } catch {
      /* ignore */
    }
    this.sock = undefined
  }

  /**
   * Unlink the WhatsApp number entirely: logout() removes this device from the
   * phone's Linked Devices. Best-effort: if logout fails we still drop the
   * socket so the local teardown can proceed.
   */
  async disconnect(): Promise<void> {
    this.closing = true
    try {
      await this.sock?.logout()
    } catch {
      try {
        this.sock?.end(undefined)
      } catch {
        /* ignore */
      }
    }
    this.sock = undefined
    this.linkedNumber = null
  }
}

function timestampOf(
  ts: number | { low?: number; high?: number } | null | undefined
): number {
  if (typeof ts === 'number') return ts
  if (ts && typeof ts === 'object' && 'low' in ts) return (ts.low ?? 0)
  return 0
}

/** Map a Baileys content-type key to our filter's `type` vocabulary. */
function mapType(contentType: string | undefined, content: Record<string, unknown>): string {
  switch (contentType) {
    case 'conversation':
    case 'extendedTextMessage':
      return 'chat'
    case 'imageMessage':
      return 'image'
    case 'videoMessage':
      return 'video'
    case 'audioMessage':
      return (content.audioMessage as { ptt?: boolean } | undefined)?.ptt ? 'ptt' : 'audio'
    case 'documentMessage':
      return 'document'
    case 'stickerMessage':
      return 'sticker'
    default:
      // protocolMessage, reactionMessage, senderKeyDistributionMessage, etc.
      return 'protocol' // dropped by the message filter as a system notification
  }
}

function isMediaContent(contentType: string | undefined): boolean {
  return (
    contentType === 'imageMessage' ||
    contentType === 'videoMessage' ||
    contentType === 'audioMessage'
  )
}

async function loadBaileys(): Promise<BaileysModule> {
  return await import('baileys')
}
