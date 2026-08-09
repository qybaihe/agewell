import { randomUUID } from 'node:crypto'
import type { IncomingMessage, RealtimeEvent, WhatsAppConnectionStatus } from '@kakisteps/domain'
import { WhatsAppConnectionStatusSchema } from '@kakisteps/domain'
import { maskNumber } from '@kakisteps/whatsapp-core'
import type { AppConfig } from '../config.js'
import type { DatabaseService } from '../db/database.js'
import { logger } from '../logger.js'
import type { RealtimeHub } from '../realtime/realtime-hub.js'
import type { AuthStateStore } from './auth-state-store.js'
import { BaileysWhatsAppClient } from './baileys-whatsapp-client.js'
import { FakeWhatsAppClient } from './fake-whatsapp-client.js'
import type { WhatsAppClient } from './whatsapp-client.js'

export interface AccountRuntime {
  accountId: string
  ownerId: string
  client: WhatsAppClient
  authStore: AuthStateStore
}

interface StartOptions {
  restore?: boolean
  authStore?: AuthStateStore
}

/**
 * Owns exactly one passive WhatsApp client per account and routes its events to
 * the owner-only realtime channel. Lifecycle creation is serialised per
 * account, and service shutdown never logs out a linked device.
 */
export class WhatsAppSessionManager {
  private readonly runtimes = new Map<string, AccountRuntime>()
  private readonly accountLocks = new Map<string, Promise<AccountRuntime>>()
  private readonly stateUpdates = new Map<string, Promise<void>>()

  constructor(
    private readonly config: AppConfig,
    private readonly db: DatabaseService,
    private readonly hub: RealtimeHub,
    private readonly onIncoming: (ownerId: string, accountId: string, msg: IncomingMessage) => void,
    private readonly createAuthStore: (accountId: string) => AuthStateStore,
    private readonly onClearAccount: (accountId: string) => void = () => undefined
  ) {}

  /** Restore only accounts that have consent and demonstrably usable auth state. */
  async restoreAll(): Promise<void> {
    const owners = this.db.raw
      .prepare('SELECT id, consent_at, expires_at FROM owner_sessions')
      .all() as Array<{
      id: string
      consent_at: string | null
      expires_at: string
    }>
    for (const owner of owners) {
      if (
        new Date(owner.expires_at).getTime() <= Date.now() &&
        !this.db.getUserByOwnerId(owner.id)
      ) {
        await this.eraseOwner(owner.id)
        continue
      }
      if (!owner.consent_at) continue
      for (const account of this.db.listAccountsByOwner(owner.id)) {
        const authStore = this.createAuthStore(account.id)
        if (await authStore.hasState()) {
          await this.startAccount(owner.id, account.id, account.label, {
            restore: true,
            authStore
          })
        } else {
          const status = account.masked_phone_number ? 'auth_failure' : 'idle'
          this.db.updateAccountStatus(account.id, status, account.masked_phone_number)
        }
      }
    }
  }

  /** Create a client for an account and start connecting, without duplicates. */
  async startAccount(
    ownerId: string,
    accountId: string,
    _label: string,
    options: StartOptions = {}
  ): Promise<AccountRuntime> {
    const pending = this.accountLocks.get(accountId)
    if (pending) return await pending

    const promise = (async () => {
      const existing = this.runtimes.get(accountId)
      if (existing) {
        const state = existing.client.getState().status
        if (state === 'qr') {
          const reemit = (existing.client as FakeWhatsAppClient).reemitQr
          if (typeof reemit === 'function') {
            reemit.call(existing.client)
            return existing
          }
          // QR material is intentionally never retained by the manager. For a
          // real adapter, replace the unlinked socket so Baileys issues a fresh
          // short-lived code on an explicit refresh request.
          await this.flushState(accountId)
          await existing.client.shutdown().catch(() => undefined)
          this.runtimes.delete(accountId)
          options = { ...options, authStore: options.authStore ?? existing.authStore }
        } else if (
          state === 'initializing' ||
          state === 'connecting' ||
          state === 'ready' ||
          state === 'reconnecting'
        ) {
          return existing
        }

        // A terminal client instance cannot be restarted safely: replace it.
        // Auth failure means the local credentials are unusable and a fresh QR
        // is required. A plain disconnect may still have valid persisted state.
        if (state !== 'qr') {
          await this.flushState(accountId)
          await existing.client.shutdown().catch(() => undefined)
          this.runtimes.delete(accountId)
          if (state === 'auth_failure') {
            await existing.authStore.wipe().catch(() => undefined)
            this.db.updateAccountStatus(accountId, 'initializing', null)
          }
          options = {
            ...options,
            authStore: options.authStore ?? existing.authStore,
            restore:
              options.restore ?? (state !== 'auth_failure' && (await existing.authStore.hasState()))
          }
        }
      }

      const authStore = options.authStore ?? this.createAuthStore(accountId)
      const events = {
        onState: (state: { status: string; detail?: string | null }) => {
          this.enqueueState(ownerId, accountId, state.status, state.detail ?? null)
        },
        onQr: (dataUrl: string) => this.broadcastQr(ownerId, accountId, dataUrl),
        onMessage: (message: IncomingMessage) => this.onIncoming(ownerId, accountId, message)
      }
      const client: WhatsAppClient =
        this.config.whatsappMode === 'fake'
          ? new FakeWhatsAppClient(events, accountId.slice(0, 8), options.restore === true)
          : new BaileysWhatsAppClient(
              authStore,
              events,
              accountId.slice(0, 8),
              this.config.maxImageBytes,
              this.config.whatsappProxyUrl
            )
      const runtime: AccountRuntime = { accountId, ownerId, client, authStore }
      this.runtimes.set(accountId, runtime)
      this.db.updateAccountStatus(accountId, 'initializing')
      try {
        await client.start()
      } catch (error) {
        logger.error(
          {
            accountRef: accountId.slice(0, 8),
            errorCode: error instanceof Error ? error.name : 'unknown'
          },
          'account start failed'
        )
        this.runtimes.delete(accountId)
        this.db.updateAccountStatus(accountId, 'disconnected')
      }
      return runtime
    })()

    this.accountLocks.set(accountId, promise)
    try {
      return await promise
    } finally {
      if (this.accountLocks.get(accountId) === promise) this.accountLocks.delete(accountId)
    }
  }

  getRuntime(accountId: string): AccountRuntime | undefined {
    return this.runtimes.get(accountId)
  }

  getClient(accountId: string): WhatsAppClient | undefined {
    return this.runtimes.get(accountId)?.client
  }

  async pauseAccount(ownerId: string, accountId: string): Promise<void> {
    await this.flushState(accountId)
    const account = this.db.getAccount(accountId)
    if (!account) return
    this.db.updateAccountMonitoring(accountId, false)
    this.db.updateAccountStatus(accountId, 'paused')
    this.emitState(ownerId, accountId, 'paused', account.masked_phone_number, 'Analysis paused')
  }

  async resumeAccount(ownerId: string, accountId: string): Promise<void> {
    await this.flushState(accountId)
    const account = this.db.getAccount(accountId)
    if (!account) return
    this.db.updateAccountMonitoring(accountId, true)
    const runtimeStatus = this.runtimes.get(accountId)?.client.getState().status
    const status: WhatsAppConnectionStatus =
      runtimeStatus ?? (account.masked_phone_number ? 'disconnected' : 'idle')
    this.db.updateAccountStatus(accountId, status)
    this.emitState(
      ownerId,
      accountId,
      status,
      account.masked_phone_number,
      status === 'ready' ? 'Analysis resumed' : 'Monitoring will resume when WhatsApp reconnects'
    )
  }

  /** Graceful service shutdown: end sockets without unlinking or changing DB state. */
  async shutdownAll(): Promise<void> {
    await Promise.all([...this.stateUpdates.keys()].map((accountId) => this.flushState(accountId)))
    await Promise.all(
      [...this.runtimes.values()].map((runtime) => runtime.client.shutdown().catch(() => undefined))
    )
    this.runtimes.clear()
  }

  /** Explicit unlink: logout, wipe auth, clear transient state and masked number. */
  async disconnectAccount(accountId: string, purgeAlerts = false): Promise<void> {
    const runtime = this.runtimes.get(accountId)
    const authStore = runtime?.authStore ?? this.createAuthStore(accountId)
    if (runtime) await runtime.client.disconnect().catch(() => undefined)
    await this.flushState(accountId)
    await authStore.wipe().catch(() => undefined)
    this.runtimes.delete(accountId)
    this.onClearAccount(accountId)
    this.db.updateAccountStatus(accountId, 'idle', null)
    if (purgeAlerts) this.db.purgeAlerts(accountId)
  }

  async deleteAccount(accountId: string): Promise<void> {
    await this.disconnectAccount(accountId)
    this.db.deleteAccount(accountId)
  }

  async eraseOwner(ownerId: string): Promise<void> {
    for (const account of this.db.listAccountsByOwner(ownerId)) {
      await this.disconnectAccount(account.id).catch(() => undefined)
    }
    this.db.deleteOwnerSession(ownerId)
  }

  /** Wipe expired owner records, sockets, and linked-device credentials. */
  async expireOwners(now = new Date()): Promise<number> {
    this.db.deleteExpiredLoginSessions(now.toISOString())
    const rows = this.db.raw
      .prepare(
        `SELECT id FROM owner_sessions
         WHERE expires_at <= ?
           AND NOT EXISTS (
             SELECT 1 FROM users WHERE users.owner_session_id = owner_sessions.id
           )`
      )
      .all(now.toISOString()) as Array<{ id: string }>
    for (const row of rows) await this.eraseOwner(row.id)
    return rows.length
  }

  private async broadcastState(
    ownerId: string,
    accountId: string,
    rawStatus: string,
    detail: string | null
  ): Promise<void> {
    const parsed = WhatsAppConnectionStatusSchema.safeParse(rawStatus)
    if (!parsed.success || parsed.data === 'paused') return
    const account = this.db.getAccount(accountId)
    if (!account) return

    let masked = account.masked_phone_number
    let status: WhatsAppConnectionStatus = parsed.data
    if (status === 'ready') {
      const number = this.runtimes.get(accountId)?.client.getNumber() ?? null
      masked = number ? maskNumber(number) : masked
      if (this.config.whatsappMode === 'fake') {
        await this.runtimes.get(accountId)?.authStore.markLinked?.()
      }
    }

    // While analysis is paused, a healthy transport stays represented as
    // paused. Terminal connection failures still surface immediately.
    if (
      account.monitoring_enabled === 0 &&
      status !== 'auth_failure' &&
      status !== 'disconnected'
    ) {
      status = 'paused'
    }

    this.db.updateAccountStatus(accountId, status, masked)
    this.emitState(ownerId, accountId, status, masked, detail)
  }

  /** Preserve adapter event order even when a transition performs async I/O. */
  private enqueueState(
    ownerId: string,
    accountId: string,
    status: string,
    detail: string | null
  ): void {
    const previous = this.stateUpdates.get(accountId) ?? Promise.resolve()
    const next = previous
      .catch(() => undefined)
      .then(() => this.broadcastState(ownerId, accountId, status, detail))
      .catch(() => undefined)
    this.stateUpdates.set(accountId, next)
    void next.finally(() => {
      if (this.stateUpdates.get(accountId) === next) this.stateUpdates.delete(accountId)
    })
  }

  private async flushState(accountId: string): Promise<void> {
    await this.stateUpdates.get(accountId)?.catch(() => undefined)
  }

  private emitState(
    ownerId: string,
    accountId: string,
    status: WhatsAppConnectionStatus,
    maskedNumber: string | null,
    detail: string | null
  ): void {
    const event: RealtimeEvent = {
      type: 'whatsapp.state',
      payload: {
        accountId,
        status,
        maskedNumber,
        detail,
        updatedAt: new Date().toISOString()
      }
    }
    this.hub.emit(ownerId, event)
  }

  private broadcastQr(ownerId: string, accountId: string, dataUrl: string): void {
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
