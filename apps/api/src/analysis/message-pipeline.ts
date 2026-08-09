import { randomUUID } from 'node:crypto'
import type {
  Alert,
  IncomingMessage,
  Language,
  RealtimeEvent,
  ScamVerdict
} from '@kakisteps/domain'
import { ScamVerdictSchema } from '@kakisteps/domain'
import {
  RiskEngine,
  EXCERPT_LEN,
  redactBody,
  safeSenderDisplayName
} from '@kakisteps/agent-core'
import {
  ChatHistory,
  filterMessage,
  hashId,
  isSupportedIncomingType
} from '@kakisteps/whatsapp-core'
import type { AnalysisQueue } from './analysis-queue.js'
import type { DatabaseService } from '../db/database.js'
import type { RealtimeHub } from '../realtime/realtime-hub.js'
import type { ModelProvider } from '@kakisteps/agent-core'
import { normaliseImage } from './image-normaliser.js'
import { logger } from '../logger.js'
import type { AppConfig } from '../config.js'
import type { FakeWhatsAppClient } from '../whatsapp/fake-whatsapp-client.js'

export interface MessagePipelineOptions {
  getQueue: (accountId: string) => AnalysisQueue
  provider: ModelProvider
  hub: RealtimeHub
  db: DatabaseService
  config: AppConfig
  isTrustedSender: (accountId: string, sender: string, senderPn: string | null) => boolean
  getLanguage: (ownerId: string) => Language
  /** Optional fake client for test-driven sim scanning. */
  fakeClient?: (accountId: string) => FakeWhatsAppClient | undefined
}

/**
 * Incoming-message analysis pipeline:
 *   dedupe -> filter -> context -> (image normalise) -> enqueue -> model ->
 *   Zod validate/repair -> risk engine -> persist redacted alert -> realtime.
 *
 * Failure is recorded as not_analyzed; never a fabricated safe result.
 */
export class MessagePipeline {
  private readonly histories = new Map<string, ChatHistory>()
  private readonly riskEngines = new Map<string, RiskEngine>()
  private readonly seenMessages = new Map<string, Set<string>>()

  constructor(private readonly opts: MessagePipelineOptions) {}

  /** Called by the bridge for each new incoming message. */
  handleIncoming(ownerId: string, accountId: string, msg: IncomingMessage): void {
    const account = this.opts.db.getAccount(accountId)
    if (!account) return
    if (account.monitoring_enabled === 0) return // paused
    const owner = this.opts.db.getOwnerSession(ownerId)
    if (!owner?.consent_at || new Date(owner.expires_at).getTime() <= Date.now()) return

    const history = this.history(accountId)
    const riskEngine = this.riskEngine(accountId)

    // 1. Record rolling context (memory only, before filters so "you said ok"
    //    earlier stays visible to the model).
    history.record(msg)

    // 2. Account-scoped de-duplication happens before filtering and enqueueing.
    const seen = this.seenMessages.get(accountId) ?? new Set<string>()
    this.seenMessages.set(accountId, seen)
    if (seen.has(msg.id) || riskEngine.isSeen(msg.id)) return
    if (seen.size >= 5_000) {
      const oldest = seen.values().next().value as string | undefined
      if (oldest) seen.delete(oldest)
    }
    seen.add(msg.id)

    // 3. Pre-filter (safe list, system types, length) — before any model call.
    if (this.opts.isTrustedSender(accountId, msg.sender, msg.senderPn)) {
      logger.info(
        { accountRef: accountId.slice(0, 8), reason: 'safe_listed_sender', type: msg.type },
        'message filtered before analysis'
      )
      return
    }
    const filter = filterMessage(msg, [], { minTextLength: this.opts.config.minTextLength })
    if (!filter.pass) {
      logger.info(
        { accountRef: accountId.slice(0, 8), reason: filter.reason, type: msg.type },
        'message filtered before analysis'
      )
      return
    }
    if (!isSupportedIncomingType(msg.type)) return

    // 4. Emit started + enqueue the bounded analysis.
    const messageRef = randomUUID().replaceAll('-', '').slice(0, 12)
    this.emit(ownerId, {
      type: 'analysis.started',
      payload: { accountId, messageRef }
    })

    const enqueued = this.opts.getQueue(accountId).enqueue({
      id: msg.id,
      run: () => this.analyse(ownerId, accountId, msg, messageRef)
    })
    if (!enqueued) {
      this.emit(ownerId, {
        type: 'analysis.failed',
        payload: { accountId, messageRef, retryable: true }
      })
    }
  }

  private async analyse(
    ownerId: string,
    accountId: string,
    msg: IncomingMessage,
    messageRef: string
  ): Promise<void> {
    try {
      // Normalise the image in memory if present.
      let imageDataUrl: string | null = null
      if (msg.type === 'image' && msg.imageDataUrl) {
        const b64 = msg.imageDataUrl.includes('base64,')
          ? msg.imageDataUrl.split('base64,')[1] ?? ''
          : msg.imageDataUrl
        const norm = await normaliseImage(b64, this.opts.config.maxImageBytes)
        imageDataUrl = norm?.dataUrl ?? null
      }

      const owner = this.opts.db.getOwnerSession(ownerId)
      if (!owner?.consent_at || new Date(owner.expires_at).getTime() <= Date.now()) {
        this.emit(ownerId, {
          type: 'analysis.failed',
          payload: { accountId, messageRef, retryable: false }
        })
        return
      }

      if (msg.type === 'image' && !imageDataUrl && !msg.body.trim()) {
        this.emit(ownerId, {
          type: 'analysis.failed',
          payload: { accountId, messageRef, retryable: true }
        })
        return
      }

      const context = this.history(accountId).context(msg.chatId, msg.id).slice(-5)
      const language = this.opts.getLanguage(ownerId)

      const input = {
        body: msg.body.slice(0, 4000),
        senderName: msg.senderName,
        context: context.map((c) => ({
          fromMe: c.fromMe,
          senderName: c.senderName,
          body: c.body.slice(0, 2000)
        })),
        imageDataUrl,
        language
      }

      let verdict: ScamVerdict
      try {
        verdict = await this.opts.provider.analyseWhatsAppMessage(input)
        verdict = ScamVerdictSchema.parse(verdict)
      } catch (err) {
        // Provider failure / timeout / parse failure -> not_analyzed, never safe.
        logger.warn(
          {
            accountRef: accountId.slice(0, 8),
            errorCode: classifyProviderError(err)
          },
          'model analysis failed'
        )
        this.emit(ownerId, {
          type: 'analysis.failed',
          payload: { accountId, messageRef, retryable: true }
        })
        return
      }

      // Risk engine: threshold + dedupe + false-positive tuning.
      const surfaced = this.riskEngine(accountId).shouldSurface(
        msg.id,
        verdict.risk,
        verdict.category
      )
      this.emit(ownerId, {
        type: 'analysis.completed',
        payload: { accountId, messageRef, surfaced }
      })

      if (!surfaced) return

      // Persist a redacted alert (excerpt <= 140 chars, hashed identities).
      const [messageHash, senderHash] = await Promise.all([
        hashId(msg.id),
        hashId(msg.sender)
      ])
      const alert: Alert = {
        id: randomUUID(),
        whatsappAccountId: accountId,
        messageIdHash: messageHash,
        senderIdHash: senderHash,
        senderDisplayName: safeSenderDisplayName(msg.senderName),
        excerpt: redactBody(msg.body, EXCERPT_LEN),
        risk: verdict.risk,
        category: verdict.category,
        trigger: redactBody(verdict.trigger, 160),
        plainReason: redactBody(verdict.plainReason, 400),
        recommendedAction: redactBody(verdict.recommendedAction, 300),
        evidenceJson: JSON.stringify(
          verdict.evidence.slice(0, 4).map((item) => redactBody(item, 160))
        ),
        confidence: verdict.confidence,
        messageTimestamp: msg.timestamp,
        dismissedAt: null,
        falsePositive: null,
        createdAt: new Date().toISOString()
      }
      this.opts.db.insertAlert(alert)

      // Realtime alert.
      this.emit(ownerId, { type: 'alert.created', payload: alert })
      logger.info(
        {
          accountRef: accountId.slice(0, 8),
          risk: verdict.risk,
          category: verdict.category
        },
        'alert surfaced'
      )
    } catch (err) {
      logger.error(
        { accountRef: accountId.slice(0, 8), errorCode: classifyProviderError(err) },
        'pipeline error'
      )
      this.emit(ownerId, {
        type: 'analysis.failed',
        payload: { accountId, messageRef, retryable: false }
      })
    }
  }

  /** Record a false-positive dismissal and update the category counter. */
  recordFalsePositive(accountId: string, category: string, wasFalsePositive: boolean): void {
    if (!wasFalsePositive) return
    const count = this.riskEngine(accountId).recordDismissal(
      category as ScamVerdict['category'],
      true
    )
    this.opts.db.upsertFalsePositiveCounter(
      accountId,
      category as ScamVerdict['category'],
      count
    )
  }

  clearHistory(accountId?: string): void {
    if (accountId) {
      this.histories.delete(accountId)
      this.riskEngines.delete(accountId)
      this.seenMessages.delete(accountId)
      return
    }
    this.histories.clear()
    this.riskEngines.clear()
    this.seenMessages.clear()
  }

  private history(accountId: string): ChatHistory {
    const existing = this.histories.get(accountId)
    if (existing) return existing
    const created = new ChatHistory()
    this.histories.set(accountId, created)
    return created
  }

  private riskEngine(accountId: string): RiskEngine {
    const existing = this.riskEngines.get(accountId)
    if (existing) return existing
    const created = new RiskEngine({
      notifyAtOrAbove: 'medium',
      falsePositiveSuppressAt: 3
    })
    created.seedFalsePositives(this.opts.db.listFalsePositiveCounters(accountId))
    this.riskEngines.set(accountId, created)
    return created
  }

  private emit(ownerId: string, event: RealtimeEvent): void {
    this.opts.hub.emit(ownerId, event)
  }
}

function classifyProviderError(error: unknown): string {
  if (!(error instanceof Error)) return 'unknown'
  if (error.name === 'AbortError' || /timeout|abort/i.test(error.message)) return 'timeout'
  if (/parse|json|schema/i.test(error.message)) return 'parse_failure'
  if (/empty/i.test(error.message)) return 'empty_response'
  if (/http/i.test(error.message)) return 'provider_http_error'
  return 'provider_error'
}
