import type { RealtimeEvent } from '@kakisteps/domain'
import { RealtimeEventSchema } from '@kakisteps/domain'
import type { AppConfig } from '../config.js'
import { logger } from '../logger.js'

/** Minimal structural subset of ws used by the hub (avoids @types/ws dep). */
interface WsLike {
  readyState: number
  send(data: string): void
  on(event: string, cb: () => void): void
  close(code?: number, reason?: string): void
}

/** ws WebSocket.OPEN === 1 (instance has readyState but not OPEN). */
const WS_OPEN = 1

interface Subscription {
  socket: WsLike
  ownerId: string
}

/**
 * Owner-scoped realtime hub. Every event is routed only to subscribers of the
 * same owner session. Raw Baileys objects, credentials, and full JIDs are never
 * sent; the payloads are already validated domain shapes.
 */
export class RealtimeHub {
  private readonly subs = new Set<Subscription>()

  constructor(private readonly config: AppConfig) {}

  add(socket: WsLike, ownerId: string): () => void {
    const sub: Subscription = { socket, ownerId }
    this.subs.add(sub)
    socket.on('close', () => this.subs.delete(sub))
    return () => this.subs.delete(sub)
  }

  /** Broadcast a validated event to one owner's sockets. */
  emit(ownerId: string, event: RealtimeEvent): void {
    const parsed = RealtimeEventSchema.safeParse(event)
    if (!parsed.success) {
      logger.warn({ issueCount: parsed.error.issues.length }, 'realtime: dropped invalid event')
      return
    }
    const raw = JSON.stringify(parsed.data)
    for (const sub of this.subs) {
      if (sub.ownerId !== ownerId) continue
      if (sub.socket.readyState === WS_OPEN) {
        sub.socket.send(raw)
      }
    }
  }

  get subscriberCount(): number {
    return this.subs.size
  }
}
