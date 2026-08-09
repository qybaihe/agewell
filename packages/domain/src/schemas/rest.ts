import { z } from 'zod'
import { LanguageSchema } from './common.js'
import { AnalysisOutcomeSchema } from './action-analysis.js'
import { WhatsAppStateSchema } from './whatsapp.js'
import { AlertSchema } from './alert.js'

// ---------------------------------------------------------------------------
// REST request/response contracts (all under /api/v1)
// ---------------------------------------------------------------------------

/** Create/restore the anonymous owner session. */
export const SessionCreateResponseSchema = z.object({
  sessionId: z.string().uuid(),
  createdAt: z.string().datetime()
})
export type SessionCreateResponse = z.infer<typeof SessionCreateResponseSchema>

/** Session summary returned to the browser. */
export const SessionSummarySchema = z.object({
  sessionId: z.string().uuid(),
  consentGiven: z.boolean(),
  consentVersion: z.number().nullable().default(null),
  consentAt: z.string().datetime().nullable().default(null),
  language: LanguageSchema,
  speechEnabled: z.boolean(),
  whatsappAccount: z
    .object({
      id: z.string().uuid(),
      label: z.string(),
      maskedNumber: z.string().nullable(),
      state: WhatsAppStateSchema
    })
    .nullable()
    .default(null)
})
export type SessionSummary = z.infer<typeof SessionSummarySchema>

export const ConsentRequestSchema = z.object({
  version: z.number().int().min(1).default(1)
})
export type ConsentRequest = z.infer<typeof ConsentRequestSchema>

export const SettingsUpdateSchema = z.object({
  language: LanguageSchema.optional(),
  speechEnabled: z.boolean().optional()
})
export type SettingsUpdate = z.infer<typeof SettingsUpdateSchema>

/** Manual analysis request bodies. */
export const AnalyseTextRequestSchema = z.object({
  text: z.string().min(1).max(4000),
  language: LanguageSchema.default('en')
})
export type AnalyseTextRequest = z.infer<typeof AnalyseTextRequestSchema>

export const AnalyseTextResponseSchema = AnalysisOutcomeSchema
export type AnalyseTextResponse = z.infer<typeof AnalyseTextResponseSchema>

export const AnalyseImageRequestSchema = z.object({
  /** Raw image bytes in a data URL (client resizes/strips metadata already). */
  imageDataUrl: z.string().min(1).max(12_000_000),
  text: z.string().max(2000).default(''),
  language: LanguageSchema.default('en')
})
export type AnalyseImageRequest = z.infer<typeof AnalyseImageRequestSchema>

export const AnalyseImageResponseSchema = AnalysisOutcomeSchema
export type AnalyseImageResponse = z.infer<typeof AnalyseImageResponseSchema>

/** Built-in demo fixtures (used by mock mode and the demo UI). */
export const DemoFixtureSchema = z.object({
  id: z.string(),
  kind: z.string(),
  language: LanguageSchema,
  label: z.string(),
  description: z.string(),
  text: z.string().nullable().default(null),
  imageDataUrl: z.string().nullable().default(null)
})
export type DemoFixture = z.infer<typeof DemoFixtureSchema>

/** WhatsApp account operations. */
export const CreateAccountRequestSchema = z.object({
  label: z.string().min(1).max(60).default('My WhatsApp')
})
export type CreateAccountRequest = z.infer<typeof CreateAccountRequestSchema>

export const AccountSummarySchema = z.object({
  id: z.string().uuid(),
  label: z.string(),
  maskedNumber: z.string().nullable(),
  status: WhatsAppStateSchema.shape.status,
  monitoringEnabled: z.boolean(),
  createdAt: z.string().datetime()
})
export type AccountSummary = z.infer<typeof AccountSummarySchema>

/** Trusted contacts. */
export const AddTrustedContactRequestSchema = z.object({
  number: z.string().min(3).max(40),
  label: z.string().min(1).max(60)
})
export type AddTrustedContactRequest = z.infer<typeof AddTrustedContactRequestSchema>

export const TrustedContactSchema = z.object({
  id: z.string().uuid(),
  whatsappAccountId: z.string().uuid(),
  normalisedDigits: z.string().max(20),
  label: z.string().max(60),
  createdAt: z.string().datetime()
})
export type TrustedContact = z.infer<typeof TrustedContactSchema>

/** Alert operations. */
export const DismissAlertRequestSchema = z.object({
  falsePositive: z.boolean().default(false)
})
export type DismissAlertRequest = z.infer<typeof DismissAlertRequestSchema>

export const AlertPageSchema = z.object({
  alerts: z.array(AlertSchema),
  nextCursor: z.string().nullable().default(null)
})
export type AlertPage = z.infer<typeof AlertPageSchema>

/** Model health surfaced on /health. */
export const ModelHealthSchema = z.object({
  mode: z.enum(['mock', 'live']),
  ok: z.boolean(),
  provider: z.string(),
  detail: z.string().nullable().default(null)
})
export type ModelHealth = z.infer<typeof ModelHealthSchema>

export const HealthResponseSchema = z.object({
  ok: z.boolean(),
  uptime: z.number(),
  database: z.boolean(),
  dataVolume: z.boolean(),
  model: ModelHealthSchema,
  whatsapp: WhatsAppStateSchema.shape.status
})
export type HealthResponse = z.infer<typeof HealthResponseSchema>
