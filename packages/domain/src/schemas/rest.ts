import { z } from 'zod'
import { LanguageSchema } from './common.js'
import { ActionAnalysisResultSchema, AnalysisOutcomeSchema } from './action-analysis.js'
import { WhatsAppStateSchema } from './whatsapp.js'
import { AlertSchema } from './alert.js'

// ---------------------------------------------------------------------------
// REST request/response contracts (all under /api/v1)
// ---------------------------------------------------------------------------

/** Consistent error body used by every REST 4xx/5xx response. */
export const ApiErrorSchema = z.object({
  error: z.string().min(1).max(80),
  message: z.string().min(1).max(300),
  issues: z
    .array(
      z.object({
        path: z.string().max(160),
        message: z.string().max(240)
      })
    )
    .max(20)
    .optional()
})
export type ApiError = z.infer<typeof ApiErrorSchema>

export const OkResponseSchema = z.object({ ok: z.literal(true) })
export type OkResponse = z.infer<typeof OkResponseSchema>

export const IdParamsSchema = z.object({ id: z.string().uuid() })
export const AccountContactParamsSchema = z.object({
  id: z.string().uuid(),
  contactId: z.string().uuid()
})

/** Create/restore the anonymous owner session. */
export const SessionCreateResponseSchema = z.object({
  sessionId: z.string().uuid(),
  createdAt: z.string().datetime()
})
export type SessionCreateResponse = z.infer<typeof SessionCreateResponseSchema>

/** Email/password account contracts. Email values are normalised server-side. */
export const EmailAddressSchema = z
  .string()
  .trim()
  .min(3)
  .max(254)
  .email('Enter a valid email address')

export const AccountPasswordSchema = z.string().min(10, 'Use at least 10 characters').max(128)

export const RegisterRequestSchema = z.object({
  email: EmailAddressSchema,
  password: AccountPasswordSchema
})
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>

export const LoginRequestSchema = RegisterRequestSchema
export type LoginRequest = z.infer<typeof LoginRequestSchema>

export const ChildEmailUpdateSchema = z.object({
  childEmail: EmailAddressSchema.nullable()
})
export type ChildEmailUpdate = z.infer<typeof ChildEmailUpdateSchema>

export const UserAccountSummarySchema = z.object({
  email: EmailAddressSchema,
  childEmail: EmailAddressSchema.nullable().default(null),
  createdAt: z.string().datetime()
})
export type UserAccountSummary = z.infer<typeof UserAccountSummarySchema>

/** Session summary returned to the browser. */
export const SessionSummarySchema = z.object({
  sessionId: z.string().uuid(),
  consentGiven: z.boolean(),
  consentVersion: z.number().nullable().default(null),
  consentAt: z.string().datetime().nullable().default(null),
  language: LanguageSchema,
  speechEnabled: z.boolean(),
  userAccount: UserAccountSummarySchema.nullable().default(null),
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

export const EmailDeliveryResponseSchema = z.object({
  ok: z.literal(true),
  provider: z.enum(['mock', 'resend']),
  deliveryId: z.string().min(1).max(200),
  recipientMasked: z.string().min(3).max(254)
})
export type EmailDeliveryResponse = z.infer<typeof EmailDeliveryResponseSchema>

export const SendAnalysisEmailRequestSchema = z.object({
  result: ActionAnalysisResultSchema,
  language: LanguageSchema.default('en')
})
export type SendAnalysisEmailRequest = z.infer<typeof SendAnalysisEmailRequestSchema>

export const SendAlertEmailRequestSchema = z.object({
  language: LanguageSchema.default('en')
})
export type SendAlertEmailRequest = z.infer<typeof SendAlertEmailRequestSchema>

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
export const DemoFixtureListSchema = z.array(DemoFixtureSchema)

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
export const AccountSummaryListSchema = z.array(AccountSummarySchema)

/** Trusted contacts. */
export const AddTrustedContactRequestSchema = z.object({
  number: z
    .string()
    .min(8)
    .max(40)
    .regex(/^\+?[0-9 ()-]+$/, 'Use an international phone number with country code')
    .refine((value) => {
      const trimmed = value.trim()
      const digits = trimmed.replace(/\D/g, '')
      if (digits.length < 8 || digits.length > 15 || digits.startsWith('0')) return false
      return trimmed.startsWith('+') || (digits.startsWith('65') && digits.length === 10)
    }, 'Use an international phone number with country code'),
  label: z.string().min(1).max(60)
})
export type AddTrustedContactRequest = z.infer<typeof AddTrustedContactRequestSchema>

export const TrustedContactSchema = z.object({
  id: z.string().uuid(),
  whatsappAccountId: z.string().uuid(),
  maskedNumber: z.string().max(24),
  label: z.string().max(60),
  createdAt: z.string().datetime()
})
export type TrustedContact = z.infer<typeof TrustedContactSchema>
export const TrustedContactListSchema = z.array(TrustedContactSchema)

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

export const AlertListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  before: z.string().datetime().optional(),
  risk: z.enum(['medium', 'high']).optional(),
  status: z.enum(['all', 'open', 'dismissed']).default('all')
})
export type AlertListQuery = z.infer<typeof AlertListQuerySchema>

/** Fake-mode controls used by the local demo and automated E2E suite only. */
export const DevInjectMessageRequestSchema = z.object({
  fixture: z.enum(['safe', 'scam_text', 'scam_image']).optional(),
  body: z.string().max(4000).optional(),
  senderName: z.string().min(1).max(200).optional(),
  type: z.enum(['chat', 'image']).default('chat')
})
export type DevInjectMessageRequest = z.infer<typeof DevInjectMessageRequestSchema>

/** Model health surfaced on /health. */
export const ModelHealthSchema = z.object({
  mode: z.enum(['mock', 'live']),
  ok: z.boolean(),
  provider: z.string(),
  detail: z.string().nullable().default(null)
})
export type ModelHealth = z.infer<typeof ModelHealthSchema>

export const EmailHealthSchema = z.object({
  mode: z.enum(['disabled', 'mock', 'resend']),
  configured: z.boolean()
})
export type EmailHealth = z.infer<typeof EmailHealthSchema>

export const HealthResponseSchema = z.object({
  ok: z.boolean(),
  uptime: z.number(),
  database: z.boolean(),
  dataVolume: z.boolean(),
  model: ModelHealthSchema,
  email: EmailHealthSchema.default({ mode: 'mock', configured: true }),
  whatsapp: WhatsAppStateSchema.shape.status,
  demoControls: z.boolean()
})
export type HealthResponse = z.infer<typeof HealthResponseSchema>
