import { randomUUID } from 'node:crypto'
import type { FastifyInstance, FastifyRequest } from 'fastify'

/** Minimal structural type for the ws socket handed to @fastify/websocket. */
interface WsSocket {
  readyState: number
  OPEN: number
  send(data: string): void
  on(event: string, cb: () => void): void
  close(code?: number, reason?: string): void
}
import { AnalysisQueue } from './analysis/analysis-queue.js'
import { ArtifactPipeline } from './analysis/artifact-pipeline.js'
import { MessagePipeline } from './analysis/message-pipeline.js'
import { CookieAuth } from './auth/cookie-auth.js'
import { OwnerSessionService } from './auth/owner-session-service.js'
import type { AppConfig } from './config.js'
import type { DatabaseService } from './db/database.js'
import { buildModelProvider } from './model/model-factory.js'
import { RealtimeHub } from './realtime/realtime-hub.js'
import { WhatsAppSessionManager } from './whatsapp/whatsapp-session-manager.js'
import { MultiFileAuthStateStore } from './whatsapp/auth-state-store.js'
import type { FakeWhatsAppClient } from './whatsapp/fake-whatsapp-client.js'
import { normalizeNumber } from '@kakisteps/whatsapp-core'
import { demoFixtures } from '@kakisteps/test-fixtures'
import { logger } from './logger.js'

export interface AppDeps {
  config: AppConfig
  db: DatabaseService
}

/** Compose the Fastify application with all routes and services. */
export async function buildApp(app: FastifyInstance, deps: AppDeps): Promise<{
  hub: RealtimeHub
  sessionManager: WhatsAppSessionManager
  pipelines: { message: MessagePipeline; artifact: ArtifactPipeline }
  auth: CookieAuth
}> {
  const { config, db } = deps

  // --- services -------------------------------------------------------------
  const sessions = new OwnerSessionService(
    config.sessionTokenPepper,
    config.ownerSessionTtlHours
  )
  const auth = new CookieAuth(db, sessions, config.cookieSecret, config.cookieSecure)
  const hub = new RealtimeHub(config)
  const provider = buildModelProvider(config)

  // Per-owner analysis queue (bounded).
  const queue = new AnalysisQueue(config.llm.maxConcurrency, config.maxAnalysisQueue, 'global')

  const safeListCache = new Map<string, string[]>()
  const getSafeList = (accountId: string): string[] => {
    const cached = safeListCache.get(accountId)
    if (cached) return cached
    const contacts = db.listTrustedContacts(accountId)
    const list = contacts.map((c) => c.normalised_digits)
    safeListCache.set(accountId, list)
    return list
  }
  const getLanguage = (ownerId: string): 'en' | 'zh-CN' => {
    const s = db.getOwnerSession(ownerId)
    return s?.language === 'zh-CN' ? 'zh-CN' : 'en'
  }

  const messagePipeline = new MessagePipeline({
    queue,
    provider,
    hub,
    db,
    config,
    getSafeList,
    getLanguage
  })

  const artifactPipeline = new ArtifactPipeline(provider, config)

  const sessionManager = new WhatsAppSessionManager(
    config,
    db,
    hub,
    (ownerId, accountId, msg) => messagePipeline.handleIncoming(ownerId, accountId, msg),
    (accountId) => new MultiFileAuthStateStore(config.authStateDir, accountId)
  )

  // --- health ---------------------------------------------------------------
  app.get('/health', async () => {
    const model = await provider.healthCheck().catch(() => ({
      mode: config.modelMode,
      ok: false,
      provider: 'unknown',
      detail: 'health check failed'
    }))
    const dbOk = db.health()
    const accountRows = db.raw.prepare('SELECT COUNT(*) AS n FROM whatsapp_accounts').get() as {
      n: number
    }
    return {
      ok: dbOk,
      uptime: process.uptime(),
      database: dbOk,
      dataVolume: true,
      model,
      whatsapp: accountRows.n > 0 ? 'idle' : 'idle'
    }
  })

  // --- session --------------------------------------------------------------
  app.post('/api/v1/session', async (request, reply) => {
    const existing = auth.resolveOwner(request)
    if (existing) {
      return { sessionId: existing, createdAt: new Date().toISOString() }
    }
    const { rawToken, id, createdAt, expiresAt } = sessions.create()
    db.insertOwnerSession({
      id,
      token_hash: sessions.hashToken(rawToken),
      created_at: createdAt,
      last_seen_at: createdAt,
      expires_at: expiresAt,
      consent_at: null,
      consent_version: null,
      language: 'en',
      speech_enabled: 1
    })
    auth.setSessionCookie(reply, rawToken)
    return { sessionId: id, createdAt }
  })

  app.get('/api/v1/session', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const s = db.getOwnerSession(ownerId)
    if (!s) {
      reply.code(401).send({ error: 'unauthorized' })
      return
    }
    const accounts = db.listAccountsByOwner(ownerId)
    const account =
      accounts.length > 0
        ? {
            id: accounts[0]!.id,
            label: accounts[0]!.label,
            maskedNumber: accounts[0]!.masked_phone_number,
            state: {
              accountId: accounts[0]!.id,
              status: accounts[0]!.status,
              maskedNumber: accounts[0]!.masked_phone_number,
              detail: null,
              updatedAt: accounts[0]!.updated_at
            }
          }
        : null
    return {
      sessionId: ownerId,
      consentGiven: !!s.consent_at,
      consentVersion: s.consent_version,
      consentAt: s.consent_at,
      language: s.language,
      speechEnabled: s.speech_enabled === 1,
      whatsappAccount: account
    }
  })

  app.post('/api/v1/session/consent', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const body = request.body as { version?: number } | undefined
    const version = body?.version ?? 1
    db.recordConsent(ownerId, version, new Date().toISOString())
    return { ok: true }
  })

  app.put('/api/v1/session/settings', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const body = (request.body ?? {}) as { language?: string; speechEnabled?: boolean }
    const s = db.getOwnerSession(ownerId)
    if (!s) {
      reply.code(401).send({ error: 'unauthorized' })
      return
    }
    const language = body.language === 'zh-CN' || body.language === 'en'
      ? body.language
      : (s.language as 'en' | 'zh-CN')
    const speechEnabled = typeof body.speechEnabled === 'boolean'
      ? body.speechEnabled
      : s.speech_enabled === 1
    db.updateOwnerSettings(ownerId, language, speechEnabled ? 1 : 0)
    return { ok: true }
  })

  app.delete('/api/v1/session', async (request, reply) => {
    const ownerId = auth.resolveOwner(request)
    if (ownerId) {
      await sessionManager.eraseOwner(ownerId)
    }
    auth.clearSessionCookie(reply)
    return { ok: true }
  })

  // --- manual analysis ------------------------------------------------------
  app.post('/api/v1/analyse/text', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const body = (request.body ?? {}) as { text?: string; language?: string }
    const text = (body.text ?? '').slice(0, 4000)
    const language = body.language === 'zh-CN' ? 'zh-CN' : 'en'
    return await artifactPipeline.analyseText(text, language)
  })

  app.post('/api/v1/analyse/image', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const body = (request.body ?? {}) as { imageDataUrl?: string; text?: string; language?: string }
    const imageDataUrl = (body.imageDataUrl ?? '').slice(0, 12_000_000)
    const text = (body.text ?? '').slice(0, 2000)
    const language = body.language === 'zh-CN' ? 'zh-CN' : 'en'
    if (!imageDataUrl) {
      reply.code(400).send({ error: 'imageDataUrl required' })
      return
    }
    return await artifactPipeline.analyseImage(imageDataUrl, text, language)
  })

  app.get('/api/v1/demo-fixtures', async () => {
    return demoFixtures()
  })

  // --- whatsapp accounts ----------------------------------------------------
  app.post('/api/v1/whatsapp/accounts', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const s = db.getOwnerSession(ownerId)
    if (!s) return
    // Consent required before linking or sending anything to the cloud model.
    if (!s.consent_at) {
      reply.code(403).send({ error: 'consent_required', message: 'Consent required first' })
      return
    }
    const existing = db.listAccountsByOwner(ownerId)
    if (existing.length > 0) {
      reply.code(409).send({ error: 'account_exists', message: 'One account per owner' })
      return
    }
    const body = (request.body ?? {}) as { label?: string }
    const id = randomUUID()
    const now = new Date().toISOString()
    db.insertAccount({
      id,
      owner_session_id: ownerId,
      label: (body.label ?? 'My WhatsApp').slice(0, 60),
      masked_phone_number: null,
      status: 'idle',
      monitoring_enabled: 1,
      created_at: now,
      updated_at: now
    })
    return { id, label: body.label ?? 'My WhatsApp', status: 'idle' }
  })

  app.get('/api/v1/whatsapp/accounts', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return []
    return db.listAccountsByOwner(ownerId).map((a) => ({
      id: a.id,
      label: a.label,
      maskedNumber: a.masked_phone_number,
      status: a.status,
      monitoringEnabled: a.monitoring_enabled === 1,
      createdAt: a.created_at
    }))
  })

  app.post('/api/v1/whatsapp/accounts/:id/connect', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const account = db.getAccount((request.params as { id: string }).id)
    if (!account || account.owner_session_id !== ownerId) {
      reply.code(404).send({ error: 'not_found' })
      return
    }
    await sessionManager.startAccount(ownerId, account.id, account.label)
    return { ok: true }
  })

  app.post('/api/v1/whatsapp/accounts/:id/pause', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const account = db.getAccount((request.params as { id: string }).id)
    if (!account || account.owner_session_id !== ownerId) {
      reply.code(404).send({ error: 'not_found' })
      return
    }
    db.updateAccountMonitoring(account.id, false)
    hub.emit(ownerId, {
      type: 'whatsapp.state',
      payload: {
        accountId: account.id,
        status: 'paused',
        maskedNumber: account.masked_phone_number,
        detail: 'Analysis paused',
        updatedAt: new Date().toISOString()
      }
    })
    return { ok: true }
  })

  app.post('/api/v1/whatsapp/accounts/:id/resume', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const account = db.getAccount((request.params as { id: string }).id)
    if (!account || account.owner_session_id !== ownerId) {
      reply.code(404).send({ error: 'not_found' })
      return
    }
    db.updateAccountMonitoring(account.id, true)
    hub.emit(ownerId, {
      type: 'whatsapp.state',
      payload: {
        accountId: account.id,
        status: 'ready',
        maskedNumber: account.masked_phone_number,
        detail: 'Analysis resumed',
        updatedAt: new Date().toISOString()
      }
    })
    return { ok: true }
  })

  app.delete('/api/v1/whatsapp/accounts/:id/link', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const account = db.getAccount((request.params as { id: string }).id)
    if (!account || account.owner_session_id !== ownerId) {
      reply.code(404).send({ error: 'not_found' })
      return
    }
    await sessionManager.disconnectAccount(account.id)
    return { ok: true }
  })

  app.delete('/api/v1/whatsapp/accounts/:id', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const account = db.getAccount((request.params as { id: string }).id)
    if (!account || account.owner_session_id !== ownerId) {
      reply.code(404).send({ error: 'not_found' })
      return
    }
    await sessionManager.deleteAccount(account.id)
    return { ok: true }
  })

  // --- alerts ---------------------------------------------------------------
  app.get('/api/v1/alerts', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const accounts = db.listAccountsByOwner(ownerId)
    if (accounts.length === 0) return { alerts: [], nextCursor: null }
    const accountId = accounts[0]!.id
    const q = request.query as { limit?: string; before?: string }
    const limit = Math.min(Math.max(Number.parseInt(q.limit ?? '20', 10) || 20, 1), 100)
    const rows = db.listAlerts(accountId, limit + 1, q.before)
    const hasMore = rows.length > limit
    const page = hasMore ? rows.slice(0, limit) : rows
    const nextCursor = hasMore ? page[page.length - 1]!.created_at : null
    return {
      alerts: page.map(rowToAlert),
      nextCursor
    }
  })

  app.get('/api/v1/alerts/:id', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const alert = db.getAlert((request.params as { id: string }).id)
    if (!alert) {
      reply.code(404).send({ error: 'not_found' })
      return
    }
    const account = db.getAccount(alert.whatsapp_account_id)
    if (!account || account.owner_session_id !== ownerId) {
      reply.code(404).send({ error: 'not_found' })
      return
    }
    return rowToAlert(alert)
  })

  app.post('/api/v1/alerts/:id/dismiss', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const alert = db.getAlert((request.params as { id: string }).id)
    if (!alert) {
      reply.code(404).send({ error: 'not_found' })
      return
    }
    const account = db.getAccount(alert.whatsapp_account_id)
    if (!account || account.owner_session_id !== ownerId) {
      reply.code(404).send({ error: 'not_found' })
      return
    }
    const body = (request.body ?? {}) as { falsePositive?: boolean }
    const falsePositive = body.falsePositive === true
    db.dismissAlert(alert.id, new Date().toISOString(), falsePositive)
    messagePipeline.recordFalsePositive(alert.whatsapp_account_id, alert.category, falsePositive)
    return { ok: true }
  })

  app.delete('/api/v1/alerts', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const accounts = db.listAccountsByOwner(ownerId)
    for (const a of accounts) db.purgeAlerts(a.id)
    return { ok: true }
  })

  // --- trusted contacts -----------------------------------------------------
  app.get('/api/v1/whatsapp/accounts/:id/trusted-contacts', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const account = db.getAccount((request.params as { id: string }).id)
    if (!account || account.owner_session_id !== ownerId) {
      reply.code(404).send({ error: 'not_found' })
      return
    }
    return db.listTrustedContacts(account.id).map((c) => ({
      id: c.id,
      whatsappAccountId: c.whatsapp_account_id,
      normalisedDigits: c.normalised_digits,
      label: c.label,
      createdAt: c.created_at
    }))
  })

  app.post('/api/v1/whatsapp/accounts/:id/trusted-contacts', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const account = db.getAccount((request.params as { id: string }).id)
    if (!account || account.owner_session_id !== ownerId) {
      reply.code(404).send({ error: 'not_found' })
      return
    }
    const body = (request.body ?? {}) as { number?: string; label?: string }
    const digits = normalizeNumber(body.number ?? '')
    if (!digits) {
      reply.code(400).send({ error: 'invalid_number' })
      return
    }
    const id = randomUUID()
    db.insertTrustedContact({
      id,
      whatsapp_account_id: account.id,
      normalised_digits: digits.slice(0, 20),
      label: (body.label ?? 'Family').slice(0, 60),
      created_at: new Date().toISOString()
    })
    safeListCache.delete(account.id)
    return { id }
  })

  app.delete('/api/v1/whatsapp/accounts/:id/trusted-contacts/:contactId', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const account = db.getAccount((request.params as { id: string }).id)
    if (!account || account.owner_session_id !== ownerId) {
      reply.code(404).send({ error: 'not_found' })
      return
    }
    db.deleteTrustedContact((request.params as { contactId: string }).contactId)
    safeListCache.delete(account.id)
    return { ok: true }
  })

  // --- dev/test injection (fake mode only) ----------------------------------
  app.post('/api/v1/dev/inject-message', async (request, reply) => {
    if (config.whatsappMode !== 'fake') {
      reply.code(404).send({ error: 'not_found' })
      return
    }
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const accounts = db.listAccountsByOwner(ownerId)
    if (accounts.length === 0) {
      reply.code(400).send({ error: 'no_account' })
      return
    }
    const accountId = accounts[0]!.id
    const client = sessionManager.getClient(accountId) as FakeWhatsAppClient | undefined
    if (!client) {
      reply.code(400).send({ error: 'not_connected', message: 'Connect the account first' })
      return
    }
    const body = (request.body ?? {}) as { body?: string; senderName?: string; type?: string }
    const msg = {
      id: `dev-${randomUUID()}`,
      chatId: `${accountId}-chat`,
      sender: 'dev-sender@s.whatsapp.net',
      senderPn: '6599999999',
      senderName: body.senderName ?? 'Dev Sender',
      body: (body.body ?? '').slice(0, 4000),
      type: body.type === 'image' ? 'image' : 'chat',
      timestamp: Math.floor(Date.now() / 1000),
      hasMedia: body.type === 'image',
      fromMe: false,
      mediaMimeType: null,
      imageDataUrl: null
    }
    client.injectMessage(msg)
    return { ok: true }
  })

  app.post('/api/v1/dev/simulate-scan', async (request, reply) => {
    if (config.whatsappMode !== 'fake') {
      reply.code(404).send({ error: 'not_found' })
      return
    }
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const accounts = db.listAccountsByOwner(ownerId)
    if (accounts.length === 0) {
      reply.code(400).send({ error: 'no_account' })
      return
    }
    const client = sessionManager.getClient(accounts[0]!.id) as FakeWhatsAppClient | undefined
    if (!client) {
      reply.code(400).send({ error: 'not_connected' })
      return
    }
    await client.simulateScan()
    return { ok: true }
  })

  // --- realtime websocket ---------------------------------------------------
  app.get('/api/v1/realtime', { websocket: true }, (socket, request) => {
    const ownerId = auth.resolveOwner(request as unknown as FastifyRequest)
    if (!ownerId) {
      const ws = socket as unknown as WsSocket
      ws.close(4401, 'unauthorized')
      return
    }
    const ws = socket as unknown as WsSocket
    hub.add(ws, ownerId)
    logger.debug({ owner: ownerId.slice(0, 8) }, 'realtime connected')
  })

  return { hub, sessionManager, pipelines: { message: messagePipeline, artifact: artifactPipeline }, auth }
}

function rowToAlert(row: {
  id: string
  whatsapp_account_id: string
  message_id_hash: string
  sender_id_hash: string
  sender_display_name: string
  excerpt: string
  risk: string
  category: string
  trigger: string
  plain_reason: string
  recommended_action: string
  evidence_json: string
  confidence: number
  message_timestamp: number
  dismissed_at: string | null
  false_positive: number | null
  created_at: string
}) {
  return {
    id: row.id,
    whatsappAccountId: row.whatsapp_account_id,
    messageIdHash: row.message_id_hash,
    senderIdHash: row.sender_id_hash,
    senderDisplayName: row.sender_display_name,
    excerpt: row.excerpt,
    risk: row.risk,
    category: row.category,
    trigger: row.trigger,
    plainReason: row.plain_reason,
    recommendedAction: row.recommended_action,
    evidenceJson: row.evidence_json,
    confidence: row.confidence,
    messageTimestamp: row.message_timestamp,
    dismissedAt: row.dismissed_at,
    falsePositive: row.false_positive === null ? null : row.false_positive === 1,
    createdAt: row.created_at
  }
}
