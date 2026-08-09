import { describe, expect, it } from 'vitest'
import {
  ActionAnalysisResultSchema,
  ScamVerdictSchema
} from '@kakisteps/domain'
import { extractFirstJsonObject } from '../src/output/output-repair.js'
import { MockProvider, classifyText } from '../src/model/mock-provider.js'
import { OfficialAllowlist, applyOfficialAllowlist } from '../src/safety/official-allowlist.js'

describe('extractFirstJsonObject', () => {
  it('extracts JSON from markdown fences', () => {
    const raw = '```json\n{"risk": "high"}\n```'
    expect(extractFirstJsonObject(raw)).toEqual({ risk: 'high' })
  })

  it('extracts JSON from surrounding prose', () => {
    const raw = 'Here is the verdict: {"risk":"low","category":"none"} thank you'
    expect(extractFirstJsonObject(raw)).toEqual({ risk: 'low', category: 'none' })
  })

  it('handles nested braces inside strings', () => {
    const raw = '{"evidence": ["a {b} c"], "risk": "medium"}'
    expect(extractFirstJsonObject(raw)).toEqual({ evidence: ['a {b} c'], risk: 'medium' })
  })

  it('throws when no JSON is present', () => {
    expect(() => extractFirstJsonObject('no json here')).toThrow()
  })
})

describe('MockProvider', () => {
  it('classifies an OTP request as high risk', async () => {
    const verdict = await new MockProvider().analyseWhatsAppMessage({
      body: 'Send me your OTP immediately or your account will be suspended',
      senderName: 'Bank',
      context: [],
      imageDataUrl: null,
      language: 'en'
    })
    expect(verdict.risk).toBe('high')
    expect(verdict.category).toBe('otp_account_takeover')
    expect(ScamVerdictSchema.safeParse(verdict).success).toBe(true)
  })

  it('classifies ordinary family chat as low', async () => {
    const verdict = await new MockProvider().analyseWhatsAppMessage({
      body: 'See you for dinner tomorrow at 7pm',
      senderName: 'Ah Ma',
      context: [],
      imageDataUrl: null,
      language: 'en'
    })
    expect(verdict.risk).toBe('low')
    expect(verdict.category).toBe('none')
  })

  it('returns a valid ActionAnalysisResult for an appointment letter', async () => {
    const result = await new MockProvider().analyseArtifact({
      text: 'Polyclinic appointment on 2026-09-01 at 10:00 AM at Ang Mo Kio',
      imageDataUrl: null,
      language: 'zh-CN'
    })
    expect(result.kind).toBe('appointment')
    expect(result.risk).toBe('low')
    expect(ActionAnalysisResultSchema.safeParse(result).success).toBe(true)
    expect(result.actions).toContain('create_reminder')
  })

  it('classifyText is deterministic', () => {
    expect(classifyText('URGENT PayNow $500')).toEqual(classifyText('URGENT PayNow $500'))
  })
})

describe('OfficialAllowlist', () => {
  const allowlist = new OfficialAllowlist()

  it('accepts an allowlisted origin', () => {
    const entry = allowlist.resolve('https://www.scamshield.gov.sg/report')
    expect(entry).not.toBeNull()
    expect(entry?.phone).toBe('1799')
  })

  it('rejects arbitrary links', () => {
    expect(allowlist.resolve('http://bank-verify-now.com')).toBeNull()
    expect(allowlist.resolve('https://evil.example.com')).toBeNull()
  })

  it('rejects non-https and malformed urls', () => {
    expect(allowlist.resolve('http://www.police.gov.sg')).toBeNull()
    expect(allowlist.resolve('not a url')).toBeNull()
  })

  it('never turns a model URL into an action unless allowlisted', () => {
    const bad = applyOfficialAllowlist({ officialUrl: 'https://fake-bank.com' }, allowlist)
    expect(bad.officialUrl).toBeNull()
    const good = applyOfficialAllowlist({ officialUrl: 'https://www.mas.gov.sg' }, allowlist)
    expect(good.officialUrl).toBe('https://www.mas.gov.sg')
  })
})
