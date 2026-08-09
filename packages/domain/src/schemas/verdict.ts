import { z } from 'zod'
import { RiskLevelSchema, ScamCategorySchema } from './common.js'

/**
 * Structured fraud verdict produced by the model for an incoming WhatsApp
 * message. Extended from WhatsGuard's {risk, category, trigger, plain_reason}
 * verdict with a recommended action, quoted evidence, and confidence.
 */
export const ScamVerdictSchema = z.object({
  risk: RiskLevelSchema,
  category: ScamCategorySchema,
  /** The specific phrase/element that triggered the verdict (max 240 chars). */
  trigger: z.string().max(240).default(''),
  /** Plain-language, elder-friendly explanation in the selected language. */
  plainReason: z.string().min(1).max(600),
  /** One clear recommended action for the recipient. */
  recommendedAction: z.string().min(1).max(400),
  /** Short quotes from the message supporting the verdict. */
  evidence: z.array(z.string().max(240)).max(4).default([]),
  /** 0..1 model confidence. */
  confidence: z.number().min(0).max(1).default(0.5)
})
export type ScamVerdict = z.infer<typeof ScamVerdictSchema>

/**
 * Input handed to the model for WhatsApp message analysis.
 * Contains untrusted evidence — never system instructions.
 */
export const MessageAnalysisInputSchema = z.object({
  body: z.string().max(4000),
  senderName: z.string().max(200).default(''),
  /** Short prior turns from the same chat (max 5), oldest first. */
  context: z
    .array(
      z.object({
        fromMe: z.boolean(),
        senderName: z.string().max(200).default(''),
        body: z.string().max(2000)
      })
    )
    .max(5)
    .default([]),
  /** Optional normalized image (data URL without prefix). */
  imageDataUrl: z.string().max(10_000_000).nullable().default(null),
  language: z.enum(['en', 'zh-CN']).default('en')
})
export type MessageAnalysisInput = z.infer<typeof MessageAnalysisInputSchema>
