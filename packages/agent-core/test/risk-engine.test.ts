import { describe, expect, it } from 'vitest'
import { meetsThreshold } from '@kakisteps/domain'
import { RiskEngine } from '../src/risk/risk-engine.js'

describe('RiskEngine (adapted from WhatsGuard)', () => {
  it('meetsThreshold orders risk levels', () => {
    expect(meetsThreshold('low', 'medium')).toBe(false)
    expect(meetsThreshold('medium', 'medium')).toBe(true)
    expect(meetsThreshold('high', 'medium')).toBe(true)
    expect(meetsThreshold('high', 'high')).toBe(true)
  })

  it('dedupes by message id', () => {
    const engine = new RiskEngine()
    expect(engine.shouldSurface('m1', 'high', 'otp_account_takeover')).toBe(true)
    expect(engine.shouldSurface('m1', 'high', 'otp_account_takeover')).toBe(false)
  })

  it('does not surface category none', () => {
    const engine = new RiskEngine()
    expect(engine.shouldSurface('m2', 'high', 'none')).toBe(false)
  })

  it('does not surface below threshold', () => {
    const engine = new RiskEngine({ notifyAtOrAbove: 'medium', falsePositiveSuppressAt: 3 })
    expect(engine.shouldSurface('m3', 'low', 'phishing_link')).toBe(false)
  })

  it('raises the threshold after repeated false positives', () => {
    const engine = new RiskEngine({ notifyAtOrAbove: 'medium', falsePositiveSuppressAt: 3 })
    // First two medium verdicts surface…
    expect(engine.shouldSurface('a1', 'medium', 'parcel_delivery')).toBe(true)
    expect(engine.shouldSurface('a2', 'medium', 'parcel_delivery')).toBe(true)
    // …after 3 dismissals the category only alerts at high.
    engine.recordDismissal('parcel_delivery', true)
    engine.recordDismissal('parcel_delivery', true)
    engine.recordDismissal('parcel_delivery', true)
    expect(engine.shouldSurface('a3', 'medium', 'parcel_delivery')).toBe(false)
    expect(engine.shouldSurface('a4', 'high', 'parcel_delivery')).toBe(true)
  })

  it('seeds persisted false-positive counters', () => {
    const engine = new RiskEngine()
    engine.seedFalsePositives([{ category: 'investment', count: 3 }])
    expect(engine.shouldSurface('b1', 'medium', 'investment')).toBe(false)
    expect(engine.shouldSurface('b2', 'high', 'investment')).toBe(true)
  })

  it('records dismissal counts', () => {
    const engine = new RiskEngine()
    expect(engine.recordDismissal('romance', true)).toBe(1)
    expect(engine.recordDismissal('romance', false)).toBe(1)
    expect(engine.getFalsePositiveCount('romance')).toBe(1)
  })
})
