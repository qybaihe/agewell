import { z } from 'zod'

/** Supported product languages. */
export const LanguageSchema = z.enum(['en', 'zh-CN'])
export type Language = z.infer<typeof LanguageSchema>

/** Fraud/risk levels used across manual analysis and WhatsApp alerts. */
export const RiskLevelSchema = z.enum(['low', 'medium', 'high'])
export type RiskLevel = z.infer<typeof RiskLevelSchema>

/** Fraud taxonomy (extended from WhatsGuard's category list for Singapore context). */
export const ScamCategorySchema = z.enum([
  'none',
  'urgency_money',
  'gift_card_crypto_wire',
  'fake_friend_new_number',
  'fake_government_or_bank',
  'otp_account_takeover',
  'phishing_link',
  'parcel_delivery',
  'investment',
  'romance',
  'other'
])
export type ScamCategory = z.infer<typeof ScamCategorySchema>

/** Kind of document/artifact identified by Manual KakiSteps. */
export const ArtifactKindSchema = z.enum([
  'appointment',
  'notice',
  'suspicious_message',
  'medication_label',
  'unknown'
])
export type ArtifactKind = z.infer<typeof ArtifactKindSchema>

/** Safe actions the product may offer. Only allowlisted destinations are used. */
export const SafeActionSchema = z.enum([
  'create_reminder',
  'share_family',
  'call_1799',
  'open_official_link'
])
export type SafeAction = z.infer<typeof SafeActionSchema>

/** Rank map for risk comparisons. */
export const RISK_RANK: Record<RiskLevel, number> = { low: 0, medium: 1, high: 2 }

export function meetsThreshold(risk: RiskLevel, threshold: RiskLevel): boolean {
  return RISK_RANK[risk] >= RISK_RANK[threshold]
}
