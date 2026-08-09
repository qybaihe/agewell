import { z } from 'zod'
import { RiskLevelSchema, ScamCategorySchema } from './common.js'

/**
 * Persisted alert entity. Only medium/high verdicts are stored, redacted to a
 * short excerpt — never a full transcript.
 */
export const AlertSchema = z.object({
  id: z.string().uuid(),
  whatsappAccountId: z.string().uuid(),
  messageIdHash: z.string().max(64),
  senderIdHash: z.string().max(64),
  senderDisplayName: z.string().max(200),
  excerpt: z.string().max(140),
  risk: RiskLevelSchema,
  category: ScamCategorySchema,
  trigger: z.string().max(240),
  plainReason: z.string().max(600),
  recommendedAction: z.string().max(400),
  evidenceJson: z.string().max(2000),
  confidence: z.number().min(0).max(1),
  messageTimestamp: z.number(),
  dismissedAt: z.string().datetime().nullable().default(null),
  falsePositive: z.boolean().nullable().default(null),
  createdAt: z.string().datetime()
})
export type Alert = z.infer<typeof AlertSchema>
