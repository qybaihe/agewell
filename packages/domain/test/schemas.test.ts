import { describe, expect, it } from 'vitest'
import {
  ActionAnalysisResultSchema,
  AlertSchema,
  RealtimeEventSchema,
  ScamVerdictSchema,
  WhatsAppStateSchema
} from '../src/index.js'

describe('shared domain schemas', () => {
  it('validates a ScamVerdict', () => {
    const v = {
      risk: 'high',
      category: 'otp_account_takeover',
      trigger: 'send OTP',
      plainReason: 'A bank will never ask for your OTP.',
      recommendedAction: 'Do not share it.',
      evidence: ['send me your OTP'],
      confidence: 0.95
    }
    expect(ScamVerdictSchema.safeParse(v).success).toBe(true)
  })

  it('rejects an invalid ScamVerdict', () => {
    const bad = { risk: 'critical', category: 'otp_account_takeover' }
    expect(ScamVerdictSchema.safeParse(bad).success).toBe(false)
  })

  it('validates an ActionAnalysisResult', () => {
    const r = {
      kind: 'appointment',
      risk: 'low',
      title: 'Polyclinic appointment',
      simpleSummary: 'You have an appointment.',
      nextStep: 'Arrive 15 minutes early.',
      deadline: '2026-09-01T10:00:00+08:00',
      location: 'Ang Mo Kio Polyclinic',
      evidence: ['2026-09-01 10:00 AM'],
      actions: ['create_reminder'],
      officialUrl: null,
      confidence: 0.9
    }
    expect(ActionAnalysisResultSchema.safeParse(r).success).toBe(true)
  })

  it('validates a WhatsApp state event', () => {
    const s = {
      accountId: '00000000-0000-0000-0000-000000000000',
      status: 'ready',
      maskedNumber: '+65****1234',
      detail: null,
      updatedAt: new Date().toISOString()
    }
    expect(WhatsAppStateSchema.safeParse(s).success).toBe(true)
  })

  it('validates a realtime alert event', () => {
    const ev = {
      type: 'alert.created',
      payload: {
        id: '00000000-0000-0000-0000-000000000000',
        whatsappAccountId: '00000000-0000-0000-0000-000000000000',
        messageIdHash: 'abc123',
        senderIdHash: 'def456',
        senderDisplayName: 'Bank',
        excerpt: 'Send OTP now',
        risk: 'high',
        category: 'otp_account_takeover',
        trigger: 'OTP',
        plainReason: 'Banks never ask for OTPs.',
        recommendedAction: 'Do not share.',
        evidenceJson: '["otp"]',
        confidence: 0.9,
        messageTimestamp: 0,
        dismissedAt: null,
        falsePositive: null,
        createdAt: new Date().toISOString()
      }
    }
    expect(RealtimeEventSchema.safeParse(ev).success).toBe(true)
  })

  it('validates an Alert entity', () => {
    const a = {
      id: '00000000-0000-0000-0000-000000000000',
      whatsappAccountId: '00000000-0000-0000-0000-000000000000',
      messageIdHash: 'x',
      senderIdHash: 'y',
      senderDisplayName: 'z',
      excerpt: 'short excerpt',
      risk: 'medium',
      category: 'phishing_link',
      trigger: 'link',
      plainReason: 'reason',
      recommendedAction: 'action',
      evidenceJson: '[]',
      confidence: 0.7,
      messageTimestamp: 0,
      dismissedAt: null,
      falsePositive: null,
      createdAt: new Date().toISOString()
    }
    expect(AlertSchema.safeParse(a).success).toBe(true)
  })
})
