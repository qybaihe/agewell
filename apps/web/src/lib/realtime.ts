import { RealtimeEventSchema, type RealtimeEvent } from '@kakisteps/domain'

export type RealtimeConnection = 'idle' | 'connecting' | 'open' | 'reconnecting' | 'closed'

export interface RealtimeCallbacks {
  onConnection(status: RealtimeConnection): void
  onEvent(event: RealtimeEvent): void
}

const BACKOFF_MS = [1_000, 2_000, 4_000, 8_000, 16_000] as const

function socketUrl(): string {
  const url = new URL('/api/v1/realtime', window.location.href)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return url.toString()
}

export class RealtimeClient {
  private socket: WebSocket | null = null
  private retryTimer: number | null = null
  private attempt = 0
  private stopped = true
  private readonly callbacks: RealtimeCallbacks

  constructor(callbacks: RealtimeCallbacks) {
    this.callbacks = callbacks
  }

  start(): void {
    if (!this.stopped) return
    this.stopped = false
    window.addEventListener('online', this.handleOnline)
    window.addEventListener('offline', this.handleOffline)
    this.connect(false)
  }

  stop(): void {
    this.stopped = true
    window.removeEventListener('online', this.handleOnline)
    window.removeEventListener('offline', this.handleOffline)
    if (this.retryTimer !== null) window.clearTimeout(this.retryTimer)
    this.retryTimer = null
    if (this.socket && this.socket.readyState < WebSocket.CLOSING)
      this.socket.close(1000, 'page closed')
    this.socket = null
    this.callbacks.onConnection('closed')
  }

  private readonly handleOnline = (): void => {
    if (this.stopped || this.socket) return
    this.attempt = 0
    this.connect(true)
  }

  private readonly handleOffline = (): void => {
    if (this.retryTimer !== null) window.clearTimeout(this.retryTimer)
    this.retryTimer = null
    if (this.socket && this.socket.readyState < WebSocket.CLOSING) {
      this.socket.close(1000, 'browser offline')
    }
    this.socket = null
    this.callbacks.onConnection('closed')
  }

  reconnectNow(): void {
    if (this.stopped) return
    if (this.retryTimer !== null) window.clearTimeout(this.retryTimer)
    this.retryTimer = null
    if (this.socket && this.socket.readyState < WebSocket.CLOSING)
      this.socket.close(1000, 'manual retry')
    this.socket = null
    this.attempt = 0
    this.connect(true)
  }

  private connect(reconnecting: boolean): void {
    if (this.stopped || !navigator.onLine) {
      this.callbacks.onConnection('closed')
      return
    }
    this.callbacks.onConnection(reconnecting ? 'reconnecting' : 'connecting')
    const ws = new WebSocket(socketUrl())
    this.socket = ws
    ws.addEventListener('open', () => {
      if (this.socket !== ws) return
      this.attempt = 0
      this.callbacks.onConnection('open')
    })
    ws.addEventListener('message', (message) => {
      if (typeof message.data !== 'string') return
      try {
        const parsed = RealtimeEventSchema.safeParse(JSON.parse(message.data) as unknown)
        if (parsed.success) this.callbacks.onEvent(parsed.data)
      } catch {
        // Invalid events are deliberately dropped at the boundary.
      }
    })
    ws.addEventListener('close', (event) => {
      if (this.socket !== ws) return
      this.socket = null
      if (this.stopped || event.code === 1000) return
      this.scheduleRetry()
    })
    ws.addEventListener('error', () => {
      if (ws.readyState < WebSocket.CLOSING) ws.close()
    })
  }

  private scheduleRetry(): void {
    if (this.stopped) return
    this.callbacks.onConnection('reconnecting')
    const index = Math.min(this.attempt, BACKOFF_MS.length - 1)
    const delay = BACKOFF_MS[index]
    this.attempt += 1
    this.retryTimer = window.setTimeout(() => {
      this.retryTimer = null
      this.connect(true)
    }, delay)
  }
}
