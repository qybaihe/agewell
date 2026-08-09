import type { IncomingMessage } from '@kakisteps/domain'
import type { BridgeState, WhatsAppClient } from './whatsapp-client.js'
import { logger } from '../logger.js'

/**
 * Deterministic fake Baileys client used by tests, CI, and WHATSAPP_MODE=fake.
 * It simulates the QR → ready lifecycle and accepts injected incoming messages
 * through a test-only hook, keeping the full pipeline testable with no real
 * WhatsApp account.
 */
export class FakeWhatsAppClient implements WhatsAppClient {
  readonly accountRef: string
  private state: BridgeState = { status: 'idle' }
  private linkedNumber: string | null = null
  private timer: ReturnType<typeof setTimeout> | null = null

  constructor(
    private readonly events: {
      onState: (s: BridgeState) => void
      onQr: (d: string) => void
      onMessage: (m: IncomingMessage) => void
    },
    accountRef: string,
    private readonly restoring = false
  ) {
    this.accountRef = accountRef
  }

  getState(): BridgeState {
    return this.state
  }

  getNumber(): string | null {
    return this.linkedNumber
  }

  /** Inject an incoming message as if it arrived over the socket. */
  injectMessage(msg: IncomingMessage): void {
    this.events.onMessage(msg)
  }

  /** Simulate the phone unlink. */
  simulateAuthFailure(): void {
    this.setState('auth_failure', { detail: 'simulated unlink' })
  }

  /** Re-emit the current QR (used when a browser reconnects mid-QR). */
  reemitQr(): void {
    if (this.state.status === 'qr') {
      this.events.onQr(
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
      )
    }
  }

  /** Simulate a network drop + successful reconnect. */
  simulateReconnect(): void {
    this.setState('reconnecting', { detail: 'simulated reconnect' })
    this.setState('ready')
  }

  /** Simulate exhaustion of reconnect attempts (test-only fake control). */
  simulateDisconnected(): void {
    this.setState('disconnected', { detail: 'simulated network failure' })
  }

  async start(): Promise<void> {
    this.setState('initializing')
    if (this.restoring) {
      this.linkedNumber = '+6591234567'
      this.setState('ready', { detail: 'Restored fake linked session' })
      return
    }
    // Emit a deterministic QR, then wait for "user" to connect it.
    const fakeQr = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
    this.setState('qr')
    this.events.onQr(fakeQr)
  }

  /** Simulate the user scanning the QR and the socket opening. */
  async simulateScan(): Promise<void> {
    this.setState('connecting')
    this.linkedNumber = '+6591234567'
    await new Promise((r) => setTimeout(r, 50))
    this.setState('ready')
  }

  async shutdown(): Promise<void> {
    if (this.timer) clearTimeout(this.timer)
    // A process shutdown ends transport only. It must not persist an unlink or
    // disconnected state because valid auth state is restored on next boot.
  }

  async disconnect(): Promise<void> {
    if (this.timer) clearTimeout(this.timer)
    this.linkedNumber = null
    this.setState('idle')
  }

  private setState(status: BridgeState['status'], extra: Partial<BridgeState> = {}): void {
    this.state = { status, ...extra }
    logger.debug({ accountRef: this.accountRef, status }, 'fake client state')
    this.events.onState(this.state)
  }
}
