import { randomUUID } from 'node:crypto'
import type {
  Alert,
  IncomingMessage,
  Language,
  RealtimeEvent,
  ScamVerdict
} from '@kakisteps/domain'
import { ScamVerdictSchema } from '@kakisteps/domain'
import { RiskEngine, EXCERPT_LEN } from '@kakisteps/agent-core'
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
  queue: AnalysisQueue
  provider: ModelProvider
  hub: RealtimeHub
  db: DatabaseService
  config: AppConfig
  getSafeList: (accountId: string) => string[]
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
  private readonly history = new ChatHistory()
  private readonly riskEngine = new RiskEngine({
    notifyAtOrAbove: 'medium',
    falsePositiveSuppressAt: 3
  })

  constructor(private readonly opts: MessagePipelineOptions) {
    // Seed false-positive counters from the DB at startup so tuning survives
    // restarts.
    const rows = this.opts.db.raw
      .prepare('SELECT whatsapp_account_id, category, count FROM false_positive_counters')
      .all() as Array<{ whatsapp_account_id: string; category: ScamVerdict['category']; count: number }>
    const accountIds = [...new Set(rows.map((r) => r.whatsapp_account_id))]
    for (const accountId of accountIds) {
      this.riskEngine.seedFalsePositives(
        rows.filter((r) => r.whatsapp_account_id === accountId)
      )
    }
  }

  /** Called by the bridge for each new incoming message. */
  handleIncoming(ownerId: string, accountId: string, msg: IncomingMessage): void {
    const account = this.opts.db.getAccount(accountId)
    if (!account) return
    if (account.monitoring_enabled === 0) return // paused

    // 1. Record rolling context (memory only, before filters so "you said ok"
    //    earlier stays visible to the model).
    this.history.record(msg)

    // 2. Dedupe (RiskEngine tracks seen ids).
    if (this.riskEngine.isSeen(msg.id)) return

    // 3. Pre-filter (safe list, system types, length) — before any model call.
    const safeList = this.opts.getSafeList(accountId)
    const filter = filterMessage(msg, safeList, { minTextLength: this.opts.config.minTextLength })
    if (!filter.pass) {
      logger.info(
        { accountRef: accountId.slice(0, 8), reason: filter.reason, type: msg.type },
        'message filtered before analysis'
      )
      return
    }
    if (!isSupportedIncomingType(msg.type)) return

    // 4. Emit started + enqueue the bounded analysis.
    const messageRef = msg.id.slice(-12)
    this.emit(ownerId, {
      type: 'analysis.started',
      payload: { accountId, messageRef }
    })

    const enqueued = this.opts.queue.enqueue({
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

      const context = this.history.context(msg.chatId, msg.id).slice(0, 5)
      const contextLines = context.map(
        (c) => `${c.fromMe ? 'You' : c.senderName || 'Them'}: ${c.body.slice(0, 200)}`
      )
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
            err: err instanceof Error ? err.message.slice(0, 120) : '?'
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
      const surfaced = this.riskEngine.shouldSurface(msg.id, verdict.risk, verdict.category)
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
        senderDisplayName: msg.senderName.slice(0, 200),
        excerpt: msg.body.slice(0, EXCERPT_LEN),
        risk: verdict.risk,
        category: verdict.category,
        trigger: verdict.trigger,
        plainReason: verdict.plainReason,
        recommendedAction: verdict.recommendedAction,
        evidenceJson: JSON.stringify(verdict.evidence),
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
        { accountRef: accountId.slice(0, 8), err: err instanceof Error ? err.message : '?' },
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
    const count = this.riskEngine.recordDismissal(
      category as ScamVerdict['category'],
      true
    )
    this.opts.db.upsertFalsePositiveCounter(
      accountId,
      category as ScamVerdict['category'],
      count
    )
  }

  clearHistory(): void {
    this.history.clear()
  }

  private emit(ownerId: string, event: RealtimeEvent): void {
    this.opts.hub.emit(ownerId, event)
  }
}
