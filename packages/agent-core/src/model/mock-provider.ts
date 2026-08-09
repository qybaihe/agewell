import type {
  ActionAnalysisResult,
  ArtifactAnalysisInput,
  MessageAnalysisInput,
  ScamVerdict
} from '@kakisteps/domain'
import { ActionAnalysisResultSchema, ScamVerdictSchema } from '@kakisteps/domain'
import type { ModelHealth, ModelProvider } from './model-provider.js'

const LOW_RISK_KEYWORDS = [
  'otp',
  'one-time password',
  'one time password',
  'verification code',
  'paynow',
  'pay now',
  'transfer',
  'bank account',
  'credit card',
  'gift card',
  'crypto',
  'bitcoin',
  'urgent',
  'immediately',
  'account suspended',
  'singpass',
  'moe',
  'mas',
  'police',
  'irs',
  'ird',
  'government',
  'verify',
  'suspension',
  'click this link'
]

const SAFE_KEYWORDS = [
  'dinner',
  'lunch',
  'see you',
  'tomorrow',
  'how are you',
  'thank you',
  'ok ok',
  'sure',
  'no problem',
  'love you',
  'good morning',
  'good night',
  'weather',
  'birthday'
]

/**
 * Deterministic mock provider. Runs the same schemas and pipeline as live mode
 * but returns checked-in results — safe for CI, demos, and tests with no key.
 */
export class MockProvider implements ModelProvider {
  readonly mode = 'mock' as const
  readonly providerName = 'mock'

  async analyseWhatsAppMessage(input: MessageAnalysisInput): Promise<ScamVerdict> {
    const verdict = classifyText(input.body)
    // The mock verdict must pass the same Zod schema the live provider uses.
    const parsed = ScamVerdictSchema.parse(verdict)
    return parsed
  }

  async analyseArtifact(input: ArtifactAnalysisInput): Promise<ActionAnalysisResult> {
    const result = classifyArtifact(input.text)
    return ActionAnalysisResultSchema.parse(result)
  }

  async healthCheck(): Promise<ModelHealth> {
    return { mode: 'mock', ok: true, provider: 'mock', detail: null }
  }
}

/** Deterministic text classifier used by mock mode and tests. */
export function classifyText(body: string): ScamVerdict {
  const lower = body.toLowerCase()
  const hit = LOW_RISK_KEYWORDS.find((k) => lower.includes(k))
  if (hit) {
    const highish =
      lower.includes('otp') ||
      lower.includes('one-time') ||
      lower.includes('verification code') ||
      (lower.includes('paynow') && lower.includes('urgent'))
    const risk = highish ? 'high' : 'medium'
    const category = lower.includes('singpass') || lower.includes('government') || lower.includes('police') || lower.includes('mas')
      ? 'fake_government_or_bank'
      : lower.includes('otp') || lower.includes('verification code') || lower.includes('one-time')
        ? 'otp_account_takeover'
        : 'urgency_money'
    return {
      risk,
      category,
      trigger: hit,
      plainReason:
        risk === 'high'
          ? 'This message asks for money, a code, or personal details urgently. That is how scammers operate — do not pay, do not share the code, and do not click any link.'
          : 'This message contains wording often used in scams. Please check with family or the official organisation before doing anything.',
      recommendedAction: 'Do not reply. Tell a trusted family member, then call ScamShield 1799.',
      evidence: [hit],
      confidence: 0.92
    }
  }
  if (SAFE_KEYWORDS.some((k) => lower.includes(k))) {
    return {
      risk: 'low',
      category: 'none',
      trigger: '',
      plainReason: 'This looks like ordinary conversation between people who know each other.',
      recommendedAction: 'No action needed.',
      evidence: [],
      confidence: 0.85
    }
  }
  return {
    risk: 'low',
    category: 'none',
    trigger: '',
    plainReason: 'Nothing in this message clearly indicates a scam.',
    recommendedAction: 'No action needed.',
    evidence: [],
    confidence: 0.7
  }
}

/** Deterministic artifact classifier used by mock mode and tests. */
export function classifyArtifact(text: string): ActionAnalysisResult {
  const lower = text.toLowerCase()
  if (lower.includes('polyclinic') || lower.includes('clinic') || lower.includes('appointment') || lower.includes('预约') || lower.includes('诊所')) {
    return {
      kind: 'appointment',
      risk: 'low',
      title: 'Medical appointment',
      simpleSummary:
        'This is a letter about a medical appointment. It shows the clinic and the date and time you need to be there.',
      nextStep: 'Keep the letter. Arrive at the clinic 15 minutes before the appointment time.',
      deadline: extractDate(text),
      location: lower.includes('polyclinic') ? 'Polyclinic' : null,
      evidence: ['appointment date and time', 'clinic name'],
      actions: ['create_reminder', 'share_family'],
      officialUrl: null,
      confidence: 0.9
    }
  }
  if (lower.includes('hdb') || lower.includes('town council') || lower.includes('notice') || lower.includes('公告') || lower.includes('组屋')) {
    return {
      kind: 'notice',
      risk: 'low',
      title: 'Community notice',
      simpleSummary: 'This is a community or government notice with information you may need to act on.',
      nextStep: 'Read the notice carefully. If it asks for payment or personal details, verify with the official agency first.',
      deadline: extractDate(text),
      location: null,
      evidence: ['community notice'],
      actions: ['share_family', 'create_reminder'],
      officialUrl: null,
      confidence: 0.82
    }
  }
  if (lower.includes('otp') || lower.includes('paynow') || lower.includes('transfer') || lower.includes('urgent') || lower.includes('验证码')) {
    return {
      kind: 'suspicious_message',
      risk: 'high',
      title: 'Possible scam message',
      simpleSummary:
        'This message uses wording typical of scams — it asks for money, a code, or urgent action.',
      nextStep: 'Stop. Do not pay, do not share any code or personal details, and do not click any link.',
      deadline: null,
      location: null,
      evidence: ['requests money or a verification code', 'urgent wording'],
      actions: ['call_1799', 'share_family'],
      officialUrl: null,
      confidence: 0.93
    }
  }
  if (lower.includes('paracetamol') || lower.includes('medication') || lower.includes('dose') || lower.includes('药物') || lower.includes('剂量')) {
    return {
      kind: 'medication_label',
      risk: 'low',
      title: 'Medication label',
      simpleSummary:
        'This appears to be a medication label. Follow the printed dosage instructions exactly.',
      nextStep: 'Follow the dose and frequency printed on the label. If unsure, ask your doctor or pharmacist.',
      deadline: null,
      location: null,
      evidence: ['medication label with dosage instructions'],
      actions: ['share_family', 'create_reminder'],
      officialUrl: null,
      confidence: 0.85
    }
  }
  return {
    kind: 'unknown',
    risk: 'low',
    title: 'Unclear input',
    simpleSummary:
      'We could not clearly identify what this is. It does not appear dangerous, but please check with family if unsure.',
    nextStep: 'If this involves money, codes, or personal information, verify with a trusted person first.',
    deadline: null,
    location: null,
    evidence: [],
    actions: ['share_family'],
    officialUrl: null,
    confidence: 0.6
  }
}

function extractDate(text: string): string | null {
  const m = text.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/)
  if (m) {
    const y = m[1] ?? ''
    const month = m[2] ?? ''
    const d = m[3] ?? ''
    return `${y}-${month.padStart(2, '0')}-${d.padStart(2, '0')}T10:00:00+08:00`
  }
  return null
}
