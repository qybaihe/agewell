import type { IncomingMessage } from '@kakisteps/domain'

export type BridgeStatus =
  | 'idle'
  | 'initializing'
  | 'qr'
  | 'connecting'
  | 'ready'
  | 'reconnecting'
  | 'disconnected'
  | 'auth_failure'

export interface BridgeState {
  status: BridgeStatus
  /** Short-lived QR data URL. Only present in the 'qr' state; never persisted. */
  qr?: string
  detail?: string | null
}

export interface BridgeEvents {
  onState: (state: BridgeState) => void
  onQr: (dataUrl: string) => void
  onMessage: (msg: IncomingMessage) => void
}

/**
 * Strictly passive WhatsApp client contract.
 *
 * INVARIANT — this interface deliberately exposes NO method that sends,
 * replies, reacts, marks-as-read, or broadcasts presence. The product's safety
 * depends on never originating any WhatsApp action. Implementations must keep
 * markOnlineOnConnect=false and syncFullHistory=false.
 */
export interface WhatsAppClient {
  /** Start the socket: shows QR or restores an existing session. */
  start(): Promise<void>
  getState(): BridgeState
  /** The linked phone number in +E.164 form, or null until linked. */
  getNumber(): string | null
  /** Stop the socket WITHOUT unlinking (service shutdown). */
  shutdown(): Promise<void>
  /** Permanently unlink: logout() + end socket (user-initiated disconnect). */
  disconnect(): Promise<void>
  /** A short opaque identifier for logs (never a full JID). */
  readonly accountRef: string
}
