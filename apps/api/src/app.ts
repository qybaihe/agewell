import { constants, accessSync } from 'node:fs'
import { createHash, randomUUID } from 'node:crypto'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import {
  AccountContactParamsSchema,
  AccountSummaryListSchema,
  AccountSummarySchema,
  AddTrustedContactRequestSchema,
  AlertListQuerySchema,
  AlertPageSchema,
  AlertSchema,
  AnalyseImageRequestSchema,
  AnalyseImageResponseSchema,
  AnalyseTextRequestSchema,
  AnalyseTextResponseSchema,
  ChildEmailUpdateSchema,
  ConsentRequestSchema,
  CreateAccountRequestSchema,
  DemoFixtureListSchema,
  DevInjectMessageRequestSchema,
  DismissAlertRequestSchema,
  EmailDeliveryResponseSchema,
  HealthResponseSchema,
  IdParamsSchema,
  OkResponseSchema,
  LoginRequestSchema,
  RegisterRequestSchema,
  SendAlertEmailRequestSchema,
  SendAnalysisEmailRequestSchema,
  SessionCreateResponseSchema,
  SessionSummarySchema,
  SettingsUpdateSchema,
  TrustedContactListSchema,
  TrustedContactSchema,
  type Alert,
  type EmailDeliveryResponse,
  type HealthResponse,
  type WhatsAppConnectionStatus
} from '@kakisteps/domain'
import type { ModelProvider } from '@kakisteps/agent-core'
import { redactBody, safeSenderDisplayName } from '@kakisteps/agent-core'
import { maskNumber, normalizeNumber, normalizeTrustedNumber } from '@kakisteps/whatsapp-core'
import {
  SAFE_FAMILY_MESSAGE,
  SCAM_IMAGE_MESSAGE,
  SCAM_PAYNOW_MESSAGE,
  demoFixtures,
  toIncoming
} from '@kakisteps/test-fixtures'
import { AnalysisQueue } from './analysis/analysis-queue.js'
import { ArtifactPipeline } from './analysis/artifact-pipeline.js'
import { MessagePipeline } from './analysis/message-pipeline.js'
import { CookieAuth } from './auth/cookie-auth.js'
import { OwnerSessionService } from './auth/owner-session-service.js'
import { UserAccountService } from './auth/user-account-service.js'
import type { AppConfig } from './config.js'
import type { AlertRow, DatabaseService, UserRow, WhatsappAccountRow } from './db/database.js'
import { buildAlertEmail, buildAnalysisEmail, type RenderedEmail } from './email/email-content.js'
import {
  buildEmailProvider,
  EmailProviderUnavailableError,
  type EmailProvider
} from './email/email-provider.js'
import { parseHttp, sendError, validated } from './http/zod.js'
import { logger } from './logger.js'
import { buildModelProvider } from './model/model-factory.js'
import { RealtimeHub } from './realtime/realtime-hub.js'
import type { AuthStateStore } from './whatsapp/auth-state-store.js'
import { MultiFileAuthStateStore } from './whatsapp/auth-state-store.js'
import type { FakeWhatsAppClient } from './whatsapp/fake-whatsapp-client.js'
import { WhatsAppSessionManager } from './whatsapp/whatsapp-session-manager.js'

interface WsSocket {
  readyState: number
  send(data: string): void
  on(event: string, cb: () => void): void
  close(code?: number, reason?: string): void
}

export interface AppDeps {
  config: AppConfig
  db: DatabaseService
  provider?: ModelProvider
  authStoreFactory?: (accountId: string) => AuthStateStore
  emailProvider?: EmailProvider
}

export interface AppServices {
  hub: RealtimeHub
  sessionManager: WhatsAppSessionManager
  pipelines: { message: MessagePipeline; artifact: ArtifactPipeline }
  auth: CookieAuth
  provider: ModelProvider
  emailProvider: EmailProvider
}

/** Compose the Fastify application with validated HTTP and realtime boundaries. */
export async function buildApp(app: FastifyInstance, deps: AppDeps): Promise<AppServices> {
  const { config, db } = deps
  const sessions = new OwnerSessionService(config.sessionTokenPepper, config.ownerSessionTtlHours)
  const userAccounts = new UserAccountService(config)
  const auth = new CookieAuth(db, sessions, userAccounts, config.cookieSecret, config.cookieSecure)
  const hub = new RealtimeHub(config)
  const provider = deps.provider ?? buildModelProvider(config)
  const emailProvider = deps.emailProvider ?? buildEmailProvider(config)

  app.addHook('onSend', async (_request, reply, payload) => {
    reply.header('x-content-type-options', 'nosniff')
    reply.header('x-frame-options', 'DENY')
    reply.header('referrer-policy', 'no-referrer')
    reply.header('permissions-policy', 'camera=(self), microphone=(), geolocation=()')
    reply.header(
      'content-security-policy',
      "default-src 'self'; img-src 'self' data: blob:; connect-src 'self' ws: wss:; style-src 'self' 'unsafe-inline'; script-src 'self'; base-uri 'self'; frame-ancestors 'none'"
    )
    return payload
  })

  app.setErrorHandler((error, _request, reply) => {
    if (reply.sent) return
    const info =
      error && typeof error === 'object' ? (error as { statusCode?: number; code?: string }) : {}
    const status = Math.max(400, Math.min(info.statusCode ?? 500, 599))
    logger.warn({ status, code: info.code ?? 'internal_error' }, 'request failed')
    sendError(reply, status, {
      error: status === 429 ? 'rate_limited' : status >= 500 ? 'internal_error' : 'request_error',
      message:
        status === 429
          ? 'Too many requests. Please wait and try again.'
          : status >= 500
            ? 'The service could not complete this request.'
            : 'The request could not be completed.'
    })
  })

  const queues = new Map<string, AnalysisQueue>()
  const getQueue = (accountId: string): AnalysisQueue => {
    const existing = queues.get(accountId)
    if (existing) return existing
    const created = new AnalysisQueue(
      config.llm.maxConcurrency,
      config.maxAnalysisQueue,
      accountId.slice(0, 8)
    )
    queues.set(accountId, created)
    return created
  }

  const safeListCache = new Map<string, Set<string>>()
  const getSafeList = (accountId: string): Set<string> => {
    const cached = safeListCache.get(accountId)
    if (cached) return cached
    const list = new Set(db.listTrustedContacts(accountId).map((contact) => contact.number_hash))
    safeListCache.set(accountId, list)
    return list
  }
  const isTrustedSender = (accountId: string, sender: string, senderPn: string | null): boolean => {
    const hashes = getSafeList(accountId)
    return [sender, senderPn]
      .filter((candidate): candidate is string => Boolean(candidate))
      .map(normalizeNumber)
      .filter((digits) => digits.length >= 8)
      .some((digits) => hashes.has(db.hashTrustedNumber(digits)))
  }
  const getLanguage = (ownerId: string): 'en' | 'zh-CN' =>
    db.getOwnerSession(ownerId)?.language === 'zh-CN' ? 'zh-CN' : 'en'

  const messagePipeline = new MessagePipeline({
    getQueue,
    provider,
    hub,
    db,
    config,
    isTrustedSender,
    getLanguage
  })
  const artifactPipeline = new ArtifactPipeline(provider, config)
  const authStoreFactory =
    deps.authStoreFactory ??
    ((accountId: string) =>
      new MultiFileAuthStateStore(config.authStateDir, accountId, config.whatsappMode === 'fake'))
  const sessionManager = new WhatsAppSessionManager(
    config,
    db,
    hub,
    (ownerId, accountId, message) => messagePipeline.handleIncoming(ownerId, accountId, message),
    authStoreFactory,
    (accountId) => {
      messagePipeline.clearHistory(accountId)
      queues.delete(accountId)
    }
  )

  // --- health -------------------------------------------------------------
  app.get('/health', async () => {
    const model = await provider.healthCheck().catch(() => ({
      mode: config.modelMode,
      ok: false,
      provider: 'unknown',
      detail: 'health check failed'
    }))
    const database = db.health()
    const dataVolume = isDataVolumeWritable(config.dataDir)
    const rows = db.raw.prepare('SELECT status FROM whatsapp_accounts').all() as Array<{
      status: string
    }>
    const value: HealthResponse = {
      ok: database && dataVolume,
      uptime: process.uptime(),
      database,
      dataVolume,
      model,
      email: { mode: emailProvider.mode, configured: emailProvider.configured },
      whatsapp: aggregateWhatsAppStatus(rows.map((row) => row.status)),
      demoControls: config.enableDemoControls
    }
    return validated(HealthResponseSchema, value)
  })

  // --- session ------------------------------------------------------------
  app.post('/api/v1/session', async (request, reply) => {
    const existingId = auth.resolveOwner(request)
    if (existingId) {
      const existing = db.getOwnerSession(existingId)
      return validated(SessionCreateResponseSchema, {
        sessionId: existingId,
        createdAt: existing?.created_at ?? new Date().toISOString()
      })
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
    return validated(SessionCreateResponseSchema, { sessionId: id, createdAt })
  })

  app.get('/api/v1/session', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const session = db.getOwnerSession(ownerId)
    if (!session) return sendError(reply, 401, unauthorizedError())
    const account = db.listAccountsByOwner(ownerId)[0]
    const user = db.getUserByOwnerId(ownerId)
    return validated(SessionSummarySchema, {
      sessionId: ownerId,
      consentGiven: session.consent_at !== null,
      consentVersion: session.consent_version,
      consentAt: session.consent_at,
      language: session.language,
      speechEnabled: session.speech_enabled === 1,
      userAccount: user ? userToSummary(user, userAccounts) : null,
      whatsappAccount: account
        ? {
            id: account.id,
            label: account.label,
            maskedNumber: account.masked_phone_number,
            state: publicState(account)
          }
        : null
    })
  })

  app.post('/api/v1/session/consent', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const body = parseHttp(ConsentRequestSchema, request.body ?? {}, reply)
    if (!body) return
    db.recordConsent(ownerId, body.version, new Date().toISOString())
    return validated(OkResponseSchema, { ok: true })
  })

  app.put('/api/v1/session/settings', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const body = parseHttp(SettingsUpdateSchema, request.body ?? {}, reply)
    if (!body) return
    const session = db.getOwnerSession(ownerId)
    if (!session) return sendError(reply, 401, unauthorizedError())
    db.updateOwnerSettings(
      ownerId,
      body.language ?? session.language,
      (body.speechEnabled ?? session.speech_enabled === 1) ? 1 : 0
    )
    return validated(OkResponseSchema, { ok: true })
  })

  app.delete('/api/v1/session', async (request, reply) => {
    const ownerId = auth.resolveOwner(request)
    if (ownerId) await sessionManager.eraseOwner(ownerId)
    auth.clearSessionCookie(reply)
    return validated(OkResponseSchema, { ok: true })
  })

  // --- registered account ------------------------------------------------
  app.post(
    '/api/v1/auth/register',
    { config: { rateLimit: { max: 5, timeWindow: '1 hour' } } },
    async (request, reply) => {
      const context = auth.resolveContext(request)
      if (!context) return sendError(reply, 401, unauthorizedError())
      if (context.userId) {
        return sendError(reply, 409, {
          error: 'already_authenticated',
          message: 'Log out before creating another account.'
        })
      }
      const body = parseHttp(RegisterRequestSchema, request.body, reply)
      if (!body) return
      const email = userAccounts.normalizeEmail(body.email)
      if (db.getUserByEmailHash(userAccounts.hashEmail(email))) {
        return sendError(reply, 409, {
          error: 'email_exists',
          message: 'An account already uses this email address.'
        })
      }
      const password = await userAccounts.hashPassword(body.password)
      const now = new Date().toISOString()
      const userId = randomUUID()
      try {
        db.registerUser(
          {
            id: userId,
            owner_session_id: context.ownerId,
            email_hash: userAccounts.hashEmail(email),
            email_ciphertext: userAccounts.encryptEmail(email),
            password_salt: password.salt,
            password_hash: password.hash,
            child_email_ciphertext: null,
            created_at: now,
            updated_at: now
          },
          `registered:${userId}:${randomUUID()}`,
          userAccounts.persistentOwnerExpiry()
        )
      } catch (error) {
        if (error instanceof Error && /unique|constraint/i.test(error.message)) {
          return sendError(reply, 409, {
            error: 'email_exists',
            message: 'An account already uses this email address.'
          })
        }
        throw error
      }
      issueLoginCookie(db, sessions, userAccounts, auth, reply, userId)
      return validated(OkResponseSchema, { ok: true })
    }
  )

  app.post(
    '/api/v1/auth/login',
    { config: { rateLimit: { max: 8, timeWindow: '15 minutes' } } },
    async (request, reply) => {
      const body = parseHttp(LoginRequestSchema, request.body, reply)
      if (!body) return
      const context = auth.resolveContext(request)
      if (context?.userId) {
        return sendError(reply, 409, {
          error: 'already_authenticated',
          message: 'This browser is already logged in.'
        })
      }
      const user = db.getUserByEmailHash(userAccounts.hashEmail(body.email))
      const matches = user
        ? await userAccounts.passwordMatches(body.password, user.password_salt, user.password_hash)
        : (await userAccounts.consumeDummyPasswordCheck(body.password), false)
      if (!user || !matches) {
        return sendError(reply, 401, {
          error: 'invalid_credentials',
          message: 'The email or password is incorrect.'
        })
      }
      if (
        context?.credential === 'anonymous' &&
        context.ownerId !== user.owner_session_id &&
        db.ownerHasWhatsAppAccount(context.ownerId)
      ) {
        return sendError(reply, 409, {
          error: 'local_data_conflict',
          message:
            'This browser has a local WhatsApp Guard. Register it or erase it before logging in.'
        })
      }
      issueLoginCookie(db, sessions, userAccounts, auth, reply, user.id)
      if (
        context?.credential === 'anonymous' &&
        context.ownerId !== user.owner_session_id &&
        !db.getUserByOwnerId(context.ownerId)
      ) {
        db.deleteOwnerSession(context.ownerId)
      }
      return validated(OkResponseSchema, { ok: true })
    }
  )

  app.post('/api/v1/auth/logout', async (request, reply) => {
    const context = auth.resolveContext(request)
    if (context?.credential === 'login') {
      db.deleteLoginSessionByTokenHash(context.tokenHash)
    }
    auth.clearSessionCookie(reply)
    return validated(OkResponseSchema, { ok: true })
  })

  app.put('/api/v1/auth/child-email', async (request, reply) => {
    const context = auth.resolveContext(request)
    if (!context?.userId) return sendError(reply, 401, accountRequiredError())
    const body = parseHttp(ChildEmailUpdateSchema, request.body, reply)
    if (!body) return
    db.updateChildEmail(
      context.userId,
      body.childEmail ? userAccounts.encryptEmail(body.childEmail) : null,
      new Date().toISOString()
    )
    return validated(OkResponseSchema, { ok: true })
  })

  // --- manual analysis ----------------------------------------------------
  app.post('/api/v1/analyse/text', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    if (!requireConsent(ownerId, db, reply)) return
    const body = parseHttp(AnalyseTextRequestSchema, request.body, reply)
    if (!body) return
    const outcome = await artifactPipeline.analyseText(body.text, body.language)
    return validated(AnalyseTextResponseSchema, outcome)
  })

  app.post('/api/v1/analyse/image', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    if (!requireConsent(ownerId, db, reply)) return
    const body = parseHttp(AnalyseImageRequestSchema, request.body, reply)
    if (!body) return
    const outcome = await artifactPipeline.analyseImage(body.imageDataUrl, body.text, body.language)
    return validated(AnalyseImageResponseSchema, outcome)
  })

  app.post(
    '/api/v1/email/analysis',
    { config: { rateLimit: { max: 10, timeWindow: '1 hour' } } },
    async (request, reply) => {
      const context = auth.resolveContext(request)
      if (!context?.userId) return sendError(reply, 401, accountRequiredError())
      const body = parseHttp(SendAnalysisEmailRequestSchema, request.body, reply)
      if (!body) return
      try {
        const delivery = await deliverToChild({
          db,
          userAccounts,
          emailProvider,
          userId: context.userId,
          kind: 'analysis',
          contentKey: JSON.stringify(body.result),
          rendered: buildAnalysisEmail(body.result, body.language)
        })
        return validated(EmailDeliveryResponseSchema, delivery)
      } catch (error) {
        return sendEmailError(reply, error)
      }
    }
  )

  app.get('/api/v1/demo-fixtures', async (_request, reply) => {
    if (!config.enableDemoControls) return sendError(reply, 404, notFoundError())
    return validated(DemoFixtureListSchema, demoFixtures())
  })

  // --- WhatsApp accounts --------------------------------------------------
  app.post('/api/v1/whatsapp/accounts', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    if (!requireConsent(ownerId, db, reply)) return
    if (db.listAccountsByOwner(ownerId).length > 0) {
      return sendError(reply, 409, {
        error: 'account_exists',
        message: 'This session already has a WhatsApp account.'
      })
    }
    const body = parseHttp(CreateAccountRequestSchema, request.body ?? {}, reply)
    if (!body) return
    const id = randomUUID()
    const now = new Date().toISOString()
    const label = safeUserLabel(body.label, 'My WhatsApp')
    db.insertAccount({
      id,
      owner_session_id: ownerId,
      label,
      masked_phone_number: null,
      status: 'idle',
      monitoring_enabled: 1,
      created_at: now,
      updated_at: now
    })
    return validated(AccountSummarySchema, {
      id,
      label,
      maskedNumber: null,
      status: 'idle',
      monitoringEnabled: true,
      createdAt: now
    })
  })

  app.get('/api/v1/whatsapp/accounts', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    return validated(
      AccountSummaryListSchema,
      db.listAccountsByOwner(ownerId).map(accountToSummary)
    )
  })

  app.post('/api/v1/whatsapp/accounts/:id/connect', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    if (!requireConsent(ownerId, db, reply)) return
    const params = parseHttp(IdParamsSchema, request.params, reply)
    if (!params) return
    const account = ownedAccount(db, ownerId, params.id)
    if (!account) return sendError(reply, 404, notFoundError())
    await sessionManager.startAccount(ownerId, account.id, account.label)
    return validated(OkResponseSchema, { ok: true })
  })

  app.post('/api/v1/whatsapp/accounts/:id/pause', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const params = parseHttp(IdParamsSchema, request.params, reply)
    if (!params) return
    if (!ownedAccount(db, ownerId, params.id)) {
      return sendError(reply, 404, notFoundError())
    }
    await sessionManager.pauseAccount(ownerId, params.id)
    return validated(OkResponseSchema, { ok: true })
  })

  app.post('/api/v1/whatsapp/accounts/:id/resume', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const params = parseHttp(IdParamsSchema, request.params, reply)
    if (!params) return
    if (!ownedAccount(db, ownerId, params.id)) {
      return sendError(reply, 404, notFoundError())
    }
    await sessionManager.resumeAccount(ownerId, params.id)
    return validated(OkResponseSchema, { ok: true })
  })

  app.delete('/api/v1/whatsapp/accounts/:id/link', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const params = parseHttp(IdParamsSchema, request.params, reply)
    if (!params) return
    if (!ownedAccount(db, ownerId, params.id)) {
      return sendError(reply, 404, notFoundError())
    }
    await sessionManager.disconnectAccount(params.id)
    return validated(OkResponseSchema, { ok: true })
  })

  app.delete('/api/v1/whatsapp/accounts/:id', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const params = parseHttp(IdParamsSchema, request.params, reply)
    if (!params) return
    if (!ownedAccount(db, ownerId, params.id)) {
      return sendError(reply, 404, notFoundError())
    }
    await sessionManager.deleteAccount(params.id)
    return validated(OkResponseSchema, { ok: true })
  })

  // --- alerts -------------------------------------------------------------
  app.get('/api/v1/alerts', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const query = parseHttp(AlertListQuerySchema, request.query ?? {}, reply)
    if (!query) return
    const account = db.listAccountsByOwner(ownerId)[0]
    if (!account) return validated(AlertPageSchema, { alerts: [], nextCursor: null })
    const rows = db.listAlerts(account.id, query.limit + 1, query.before, query.risk, query.status)
    const hasMore = rows.length > query.limit
    const page = hasMore ? rows.slice(0, query.limit) : rows
    return validated(AlertPageSchema, {
      alerts: page.map(rowToAlert),
      nextCursor: hasMore ? (page.at(-1)?.created_at ?? null) : null
    })
  })

  app.get('/api/v1/alerts/:id', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const params = parseHttp(IdParamsSchema, request.params, reply)
    if (!params) return
    const alert = db.getAlert(params.id)
    if (!alert || !ownedAccount(db, ownerId, alert.whatsapp_account_id)) {
      return sendError(reply, 404, notFoundError())
    }
    return validated(AlertSchema, rowToAlert(alert))
  })

  app.post(
    '/api/v1/alerts/:id/email',
    { config: { rateLimit: { max: 10, timeWindow: '1 hour' } } },
    async (request, reply) => {
      const context = auth.resolveContext(request)
      if (!context?.userId) return sendError(reply, 401, accountRequiredError())
      const params = parseHttp(IdParamsSchema, request.params, reply)
      if (!params) return
      const body = parseHttp(SendAlertEmailRequestSchema, request.body ?? {}, reply)
      if (!body) return
      const row = db.getAlert(params.id)
      if (!row || !ownedAccount(db, context.ownerId, row.whatsapp_account_id)) {
        return sendError(reply, 404, notFoundError())
      }
      const alert = rowToAlert(row)
      try {
        const delivery = await deliverToChild({
          db,
          userAccounts,
          emailProvider,
          userId: context.userId,
          kind: 'alert',
          contentKey: alert.id,
          rendered: buildAlertEmail(alert, body.language)
        })
        return validated(EmailDeliveryResponseSchema, delivery)
      } catch (error) {
        return sendEmailError(reply, error)
      }
    }
  )

  app.post('/api/v1/alerts/:id/dismiss', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const params = parseHttp(IdParamsSchema, request.params, reply)
    if (!params) return
    const body = parseHttp(DismissAlertRequestSchema, request.body ?? {}, reply)
    if (!body) return
    const alert = db.getAlert(params.id)
    if (!alert || !ownedAccount(db, ownerId, alert.whatsapp_account_id)) {
      return sendError(reply, 404, notFoundError())
    }
    db.dismissAlert(alert.id, new Date().toISOString(), body.falsePositive)
    messagePipeline.recordFalsePositive(
      alert.whatsapp_account_id,
      alert.category,
      body.falsePositive
    )
    return validated(OkResponseSchema, { ok: true })
  })

  app.delete('/api/v1/alerts', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    for (const account of db.listAccountsByOwner(ownerId)) db.purgeAlerts(account.id)
    return validated(OkResponseSchema, { ok: true })
  })

  // --- trusted contacts ---------------------------------------------------
  app.get('/api/v1/whatsapp/accounts/:id/trusted-contacts', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const params = parseHttp(IdParamsSchema, request.params, reply)
    if (!params) return
    const account = ownedAccount(db, ownerId, params.id)
    if (!account) return sendError(reply, 404, notFoundError())
    return validated(
      TrustedContactListSchema,
      db.listTrustedContacts(account.id).map((contact) => ({
        id: contact.id,
        whatsappAccountId: contact.whatsapp_account_id,
        maskedNumber: contact.masked_number,
        label: contact.label,
        createdAt: contact.created_at
      }))
    )
  })

  app.post('/api/v1/whatsapp/accounts/:id/trusted-contacts', async (request, reply) => {
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const params = parseHttp(IdParamsSchema, request.params, reply)
    if (!params) return
    const body = parseHttp(AddTrustedContactRequestSchema, request.body, reply)
    if (!body) return
    const account = ownedAccount(db, ownerId, params.id)
    if (!account) return sendError(reply, 404, notFoundError())
    const digits = normalizeTrustedNumber(body.number)
    if (!digits) {
      return sendError(reply, 400, {
        error: 'invalid_number',
        message: 'Use an international number with country code, such as +65 9123 4567.'
      })
    }
    const id = randomUUID()
    const createdAt = new Date().toISOString()
    const label = safeUserLabel(body.label, 'Trusted contact')
    try {
      db.insertTrustedContact({
        id,
        whatsapp_account_id: account.id,
        number_hash: db.hashTrustedNumber(digits),
        masked_number: maskNumber(digits),
        label,
        created_at: createdAt
      })
    } catch (error) {
      if (error instanceof Error && /unique|constraint/i.test(error.message)) {
        return sendError(reply, 409, {
          error: 'contact_exists',
          message: 'This trusted number is already saved.'
        })
      }
      throw error
    }
    safeListCache.delete(account.id)
    return validated(TrustedContactSchema, {
      id,
      whatsappAccountId: account.id,
      maskedNumber: maskNumber(digits),
      label,
      createdAt
    })
  })

  app.delete(
    '/api/v1/whatsapp/accounts/:id/trusted-contacts/:contactId',
    async (request, reply) => {
      const ownerId = auth.requireOwner(request, reply)
      if (!ownerId) return
      const params = parseHttp(AccountContactParamsSchema, request.params, reply)
      if (!params) return
      const account = ownedAccount(db, ownerId, params.id)
      const contact = db.getTrustedContact(params.contactId)
      if (!account || !contact || contact.whatsapp_account_id !== account.id) {
        return sendError(reply, 404, notFoundError())
      }
      db.deleteTrustedContact(contact.id)
      safeListCache.delete(account.id)
      return validated(OkResponseSchema, { ok: true })
    }
  )

  // --- local fake-mode demo controls -------------------------------------
  app.post('/api/v1/dev/inject-message', async (request, reply) => {
    if (!config.enableDemoControls) return sendError(reply, 404, notFoundError())
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const body = parseHttp(DevInjectMessageRequestSchema, request.body ?? {}, reply)
    if (!body) return
    const account = db.listAccountsByOwner(ownerId)[0]
    if (!account) {
      return sendError(reply, 400, {
        error: 'no_account',
        message: 'Create a WhatsApp Guard account first.'
      })
    }
    const client = sessionManager.getClient(account.id) as FakeWhatsAppClient | undefined
    if (!client) {
      return sendError(reply, 400, {
        error: 'not_connected',
        message: 'Connect the fake WhatsApp account first.'
      })
    }
    const fixture =
      body.fixture === 'scam_image'
        ? SCAM_IMAGE_MESSAGE
        : body.fixture === 'scam_text'
          ? SCAM_PAYNOW_MESSAGE
          : SAFE_FAMILY_MESSAGE
    const incoming = toIncoming({
      ...fixture,
      id: `dev-${randomUUID()}`,
      chatId: `${account.id}-demo-chat`,
      body: body.body ?? fixture.body,
      senderName: body.senderName ?? fixture.senderName,
      type: body.fixture === 'scam_image' || body.type === 'image' ? 'image' : 'chat',
      hasMedia: body.fixture === 'scam_image' || body.type === 'image',
      imageDataUrl:
        body.fixture === 'scam_image' || body.type === 'image'
          ? SCAM_IMAGE_MESSAGE.imageDataUrl
          : null,
      timestamp: Math.floor(Date.now() / 1000)
    })
    client.injectMessage(incoming)
    return validated(OkResponseSchema, { ok: true })
  })

  app.post('/api/v1/dev/simulate-scan', async (request, reply) => {
    if (!config.enableDemoControls) return sendError(reply, 404, notFoundError())
    const ownerId = auth.requireOwner(request, reply)
    if (!ownerId) return
    const account = db.listAccountsByOwner(ownerId)[0]
    const client = account
      ? (sessionManager.getClient(account.id) as FakeWhatsAppClient | undefined)
      : undefined
    if (!account || !client) {
      return sendError(reply, 400, {
        error: 'not_connected',
        message: 'Start a fake WhatsApp connection first.'
      })
    }
    await client.simulateScan()
    return validated(OkResponseSchema, { ok: true })
  })

  // --- realtime -----------------------------------------------------------
  app.get('/api/v1/realtime', { websocket: true }, (socket, request) => {
    const ownerId = auth.resolveOwner(request as unknown as FastifyRequest)
    const ws = socket as unknown as WsSocket
    if (!ownerId) {
      ws.close(4401, 'unauthorized')
      return
    }
    hub.add(ws, ownerId)
    logger.debug({ ownerRef: ownerId.slice(0, 8) }, 'realtime connected')
  })

  return {
    hub,
    sessionManager,
    pipelines: { message: messagePipeline, artifact: artifactPipeline },
    auth,
    provider,
    emailProvider
  }
}

function accountToSummary(account: WhatsappAccountRow) {
  return {
    id: account.id,
    label: account.label,
    maskedNumber: account.masked_phone_number,
    status: account.status,
    monitoringEnabled: account.monitoring_enabled === 1,
    createdAt: account.created_at
  }
}

function publicState(account: WhatsappAccountRow) {
  return {
    accountId: account.id,
    status: account.status,
    maskedNumber: account.masked_phone_number,
    detail: null,
    updatedAt: account.updated_at
  }
}

function rowToAlert(row: AlertRow): Alert {
  return AlertSchema.parse({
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
  })
}

function ownedAccount(
  db: DatabaseService,
  ownerId: string,
  accountId: string
): WhatsappAccountRow | null {
  const account = db.getAccount(accountId)
  return account?.owner_session_id === ownerId ? account : null
}

function requireConsent(
  ownerId: string,
  db: DatabaseService,
  reply: Parameters<typeof sendError>[0]
): boolean {
  if (db.getOwnerSession(ownerId)?.consent_at) return true
  sendError(reply, 403, {
    error: 'consent_required',
    message: 'Please agree to cloud data processing before analysis or WhatsApp linking.'
  })
  return false
}

function unauthorizedError() {
  return { error: 'unauthorized', message: 'A valid owner session is required.' }
}

function notFoundError() {
  return { error: 'not_found', message: 'The requested item was not found.' }
}

function isDataVolumeWritable(dataDir: string): boolean {
  try {
    accessSync(dataDir, constants.R_OK | constants.W_OK)
    return true
  } catch {
    return false
  }
}

function aggregateWhatsAppStatus(statuses: string[]): WhatsAppConnectionStatus {
  const valid = statuses.filter((status): status is WhatsAppConnectionStatus =>
    [
      'idle',
      'initializing',
      'qr',
      'connecting',
      'ready',
      'reconnecting',
      'disconnected',
      'auth_failure',
      'paused'
    ].includes(status)
  )
  const priority: WhatsAppConnectionStatus[] = [
    'auth_failure',
    'reconnecting',
    'connecting',
    'qr',
    'ready',
    'paused',
    'disconnected',
    'initializing',
    'idle'
  ]
  return priority.find((status) => valid.includes(status)) ?? 'idle'
}

function safeUserLabel(raw: string, fallback: string): string {
  const safe = safeSenderDisplayName(raw)
  return safe === 'Unknown contact' ? fallback : redactBody(safe, 60)
}

function userToSummary(user: UserRow, accounts: UserAccountService) {
  return {
    email: accounts.decryptEmail(user.email_ciphertext),
    childEmail: user.child_email_ciphertext
      ? accounts.decryptEmail(user.child_email_ciphertext)
      : null,
    createdAt: user.created_at
  }
}

function issueLoginCookie(
  db: DatabaseService,
  sessions: OwnerSessionService,
  accounts: UserAccountService,
  auth: CookieAuth,
  reply: FastifyReply,
  userId: string
): void {
  const login = accounts.createLogin()
  db.insertLoginSession({
    id: login.id,
    user_id: userId,
    token_hash: sessions.hashToken(login.rawToken),
    created_at: login.createdAt,
    last_seen_at: login.createdAt,
    expires_at: login.expiresAt
  })
  auth.setLoginCookie(reply, login.rawToken)
}

class MissingChildEmailError extends Error {}

async function deliverToChild(input: {
  db: DatabaseService
  userAccounts: UserAccountService
  emailProvider: EmailProvider
  userId: string
  kind: 'analysis' | 'alert'
  contentKey: string
  rendered: RenderedEmail
}): Promise<EmailDeliveryResponse> {
  const user = input.db.getUserById(input.userId)
  if (!user?.child_email_ciphertext) throw new MissingChildEmailError()
  const recipient = input.userAccounts.decryptEmail(user.child_email_ciphertext)
  const bucket = Math.floor(Date.now() / (5 * 60_000))
  const digest = createHash('sha256')
    .update(`${input.userId}:${input.kind}:${input.contentKey}:${bucket}`)
    .digest('hex')
  const result = await input.emailProvider.send({
    to: recipient,
    subject: input.rendered.subject,
    text: input.rendered.text,
    html: input.rendered.html,
    idempotencyKey: `kakisteps-${input.kind}-${digest}`
  })
  input.db.insertEmailDelivery({
    id: randomUUID(),
    user_id: input.userId,
    kind: input.kind,
    provider: result.provider,
    provider_message_id: result.id,
    created_at: new Date().toISOString()
  })
  return {
    ok: true,
    provider: result.provider,
    deliveryId: result.id,
    recipientMasked: input.userAccounts.maskEmail(recipient)
  }
}

function sendEmailError(reply: FastifyReply, error: unknown) {
  if (error instanceof MissingChildEmailError) {
    return sendError(reply, 409, {
      error: 'child_email_required',
      message: 'Add a child email address in Account settings first.'
    })
  }
  if (error instanceof EmailProviderUnavailableError) {
    return sendError(reply, 503, {
      error: 'email_unavailable',
      message: 'Family email is not configured on this deployment.'
    })
  }
  logger.error(
    { errorCode: error instanceof Error ? error.name : 'unknown' },
    'email delivery failed'
  )
  return sendError(reply, 503, {
    error: 'email_delivery_failed',
    message: 'The email could not be sent. Please try again.'
  })
}

function accountRequiredError() {
  return {
    error: 'account_required',
    message: 'Log in or create an account to use family email.'
  }
}
