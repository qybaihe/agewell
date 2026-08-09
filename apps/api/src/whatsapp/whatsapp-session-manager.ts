import { randomUUID } from 'node:crypto'
import type { RealtimeEvent } from '@kakisteps/domain'
import { WhatsAppConnectionStatusSchema } from '@kakisteps/domain'
import type { DatabaseService } from '../db/database.js'
import type { RealtimeHub } from '../realtime/realtime-hub.js'
import type { WhatsAppClient } from './whatsapp-client.js'
import type { AuthStateStore } from './auth-state-store.js'
import { BaileysWhatsAppClient } from './baileys-whatsapp-client.js'
import { FakeWhatsAppClient } from './fake-whatsapp-client.js'
import type { IncomingMessage } from '@kakisteps/domain'
import { maskNumber } from '@kakisteps/whatsapp-core'
import { logger } from '../logger.js'
import type { AppConfig } from '../config.js'

export interface AccountRuntime {
  accountId: string
  ownerId: string
  client: WhatsAppClient
  authStore: AuthStateStore
  /** Bounded analysis queue state is owned by the pipeline. */
}

/**
 * Owns one WhatsApp client per account, restores sessions on restart, and
 * routes bridge events to the realtime hub. Per-account lifecycle is guarded
 * so a duplicate socket can never be spawned for one account.
 */
export class WhatsAppSessionManager {
  private readonly runtimes = new Map<string, AccountRuntime>()
  private readonly accountLocks = new Map<string, Promise<AccountRuntime>>()

  constructor(
    private readonly config: AppConfig,
    private readonly db: DatabaseService,
    private readonly hub: RealtimeHub,
    private readonly onIncoming: (ownerId: string, accountId: string, msg: IncomingMessage) => void,
    private readonly createAuthStore: (accountId: string) => AuthStateStore
  ) {}

  /** Restore all accounts with consent + existing auth state at boot. */
  async restoreAll(): Promise<void> {
    const owners = this.db.raw.prepare('SELECT id, consent_at FROM owner_sessions').all() as Array<{
      id: string
      consent_at: string | null
    }>
    for (const owner of owners) {
      if (!owner.consent_at) continue
      const accounts = this.db.listAccountsByOwner(owner.id)
      for (const acct of accounts) {
        await this.startAccount(owner.id, acct.id, acct.label, { restore: true })
      }
    }
  }

  /** Create a client for an account and start connecting. */
  async startAccount(
    ownerId: string,
    accountId: string,
    label: string,
    opts: { restore?: boolean } = {}
  ): Promise<AccountRuntime> {
    const existing = this.runtimes.get(accountId)
    if (existing) {
      // A browser may have reconnected mid-QR: re-emit the code.
      const fake = existing.client as FakeWhatsAppClient | undefined
      fake?.reemitQr?.()
      return existing
    }

    // Per-account mutex: never spawn duplicate sockets.
    const prev = this.accountLocks.get(accountId) ?? Promise.resolve()
    const next = prev.then(async () => {
      const authStore = this.createAuthStore(accountId)
      const events = {
        onState: (s: { status: string; detail?: string | null }) =>
          this.broadcastState(ownerId, accountId, s.status, s.detail ?? null),
        onQr: (dataUrl: string) => this.broadcastQr(ownerId, accountId, dataUrl),
        onMessage: (msg: IncomingMessage) => this.onIncoming(ownerId, accountId, msg)
      }
      const client =
        this.config.whatsappMode === 'fake'
          ? new FakeWhatsAppClient(events, accountId.slice(0, 8))
          : new BaileysWhatsAppClient(authStore, events, accountId.slice(0, 8))
      const runtime: AccountRuntime = { accountId, ownerId, client, authStore }
      this.runtimes.set(accountId, runtime)
      this.db.updateAccountStatus(accountId, 'initializing', null)
      try {
        await client.start()
      } catch (err) {
        logger.error(
          { accountId: accountId.slice(0, 8), err: err instanceof Error ? err.message : '?' },
          'account start failed'
        )
        this.db.updateAccountStatus(accountId, 'disconnected', null)
      }
      return runtime
    })
    this.accountLocks.set(accountId, next)
    return next
  }

  getRuntime(accountId: string): AccountRuntime | undefined {
    return this.runtimes.get(accountId)
  }

  getClient(accountId: string): WhatsAppClient | undefined {
    return this.runtimes.get(accountId)?.client
  }

  /** Graceful service shutdown: end sockets without unlinking devices. */
  async shutdownAll(): Promise<void> {
    await Promise.all(
      [...this.runtimes.values()].map((r) => r.client.shutdown().catch(() => undefined))
    )
  }

  /** Explicit user disconnect: logout() + wipe auth state + remove runtime. */
  async disconnectAccount(accountId: string): Promise<void> {
    const runtime = this.runtimes.get(accountId)
    if (runtime) {
      await runtime.client.disconnect().catch(() => undefined)
      await runtime.authStore.wipe().catch(() => undefined)
      this.runtimes.delete(accountId)
    }
    this.db.updateAccountStatus(accountId, 'idle', null)
    this.db.purgeAlerts(accountId)
  }

  /** Remove the account record and all owned data (used by delete/erase). */
  async deleteAccount(accountId: string): Promise<void> {
    await this.disconnectAccount(accountId)
    this.db.deleteAccount(accountId)
  }

  /** Remove everything belonging to an owner. */
  async eraseOwner(ownerId: string): Promise<void> {
    const accounts = this.db.listAccountsByOwner(ownerId)
    for (const a of accounts) {
      await this.disconnectAccount(a.id).catch(() => undefined)
    }
    this.db.deleteOwnerSession(ownerId)
  }

  private broadcastState(
    ownerId: string,
    accountId: string,
    status: string,
    detail: string | null
  ): void {
    const parsed = WhatsAppConnectionStatusSchema.safeParse(status)
    if (!parsed.success) return
    const account = this.db.getAccount(accountId)
    let masked = account?.masked_phone_number ?? null
    // On ready, capture the linked number from the client and record the mask.
    if (parsed.data === 'ready') {
      const num = this.runtimes.get(accountId)?.client.getNumber() ?? null
      masked = num ? maskNumber(num) : masked
      this.db.updateAccountStatus(accountId, 'ready', num)
    } else {
      this.db.updateAccountStatus(accountId, status, null)
    }
    const event: RealtimeEvent = {
      type: 'whatsapp.state',
      payload: {
        accountId,
        status: parsed.data,
        maskedNumber: masked,
        detail,
        updatedAt: new Date().toISOString()
      }
    }
    this.hub.emit(ownerId, event)
  }

  private broadcastQr(ownerId: string, accountId: string, dataUrl: string): void {
    // QR is short-lived and owner-only; never logged, never persisted.
    const event: RealtimeEvent = {
      type: 'whatsapp.qr',
      payload: {
        accountId,
        dataUrl,
        expiresAt: new Date(Date.now() + 120_000).toISOString()
      }
    }
    this.hub.emit(ownerId, event)
  }
}

export function randomAccountId(): string {
  return randomUUID()
}
