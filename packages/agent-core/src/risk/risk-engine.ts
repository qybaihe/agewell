import type { RiskLevel, ScamCategory } from '@kakisteps/domain'
import { meetsThreshold } from '@kakisteps/domain'

export { meetsThreshold }

export interface RiskConfig {
  /** Default threshold: verdicts at or above this level surface as alerts. */
  notifyAtOrAbove: RiskLevel
  /** After this many false-positive dismissals a category only alerts at high. */
  falsePositiveSuppressAt: number
}

export const DEFAULT_RISK_CONFIG: RiskConfig = {
  notifyAtOrAbove: 'medium',
  falsePositiveSuppressAt: 3
}

export const EXCERPT_LEN = 140

/**
 * Decides whether a verdict should surface as an alert. Guards against alarm
 * fatigue: de-dupes per message, honours the config threshold, and raises the
 * bar for categories the user has repeatedly marked as false alarms.
 *
 * Adapted from WhatsGuard's RiskEngine at
 * cc2eb89ced7ab4e813417548b3760730bb5e77c1.
 */
export class RiskEngine {
  private readonly seen = new Set<string>()
  /** category -> false-positive dismissal count (persisted by the caller). */
  private readonly falsePositives = new Map<ScamCategory, number>()

  constructor(private readonly config: RiskConfig = DEFAULT_RISK_CONFIG) {}

  /** Effective threshold for a category, raised after repeated false positives. */
  private effectiveThreshold(category: ScamCategory): RiskLevel {
    const fp = this.falsePositives.get(category) ?? 0
    if (fp >= this.config.falsePositiveSuppressAt) return 'high'
    return this.config.notifyAtOrAbove
  }

  markSeen(messageId: string): void {
    this.trimSeen()
    this.seen.add(messageId)
  }

  isSeen(messageId: string): boolean {
    return this.seen.has(messageId)
  }

  /**
   * Decide whether a verdict surfaces. Returns the effective decision without
   * persisting anything; the caller persists the redacted alert.
   */
  shouldSurface(messageId: string, risk: RiskLevel, category: ScamCategory): boolean {
    if (this.seen.has(messageId)) return false
    this.trimSeen()
    this.seen.add(messageId)
    if (category === 'none') return false
    return meetsThreshold(risk, this.effectiveThreshold(category))
  }

  /** Load persisted false-positive counters (e.g. from SQLite at startup). */
  seedFalsePositives(counters: Array<{ category: ScamCategory; count: number }>): void {
    for (const { category, count } of counters) {
      if (count > 0) this.falsePositives.set(category, count)
    }
  }

  /** Feed back a dismissal so repeat false alarms in a category get quieter. */
  recordDismissal(category: ScamCategory, wasFalsePositive: boolean): number {
    if (!wasFalsePositive) return this.falsePositives.get(category) ?? 0
    const next = (this.falsePositives.get(category) ?? 0) + 1
    this.falsePositives.set(category, next)
    return next
  }

  getFalsePositiveCount(category: ScamCategory): number {
    return this.falsePositives.get(category) ?? 0
  }

  private trimSeen(): void {
    if (this.seen.size < 5_000) return
    const oldest = this.seen.values().next().value as string | undefined
    if (oldest) this.seen.delete(oldest)
  }
}
