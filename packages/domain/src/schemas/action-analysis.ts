import { z } from 'zod'
import { ArtifactKindSchema, RiskLevelSchema, SafeActionSchema } from './common.js'

/**
 * Result of Manual KakiSteps analysis of a photo, screenshot, or pasted text.
 * The model output must validate against this schema.
 */
export const ActionAnalysisResultSchema = z.object({
  kind: ArtifactKindSchema,
  risk: RiskLevelSchema,
  title: z.string().min(1).max(160),
  simpleSummary: z.string().min(1).max(800),
  nextStep: z.string().min(1).max(400),
  deadline: z.string().nullable().default(null),
  location: z.string().nullable().default(null),
  evidence: z.array(z.string().max(240)).max(6).default([]),
  actions: z.array(SafeActionSchema).max(3).default([]),
  /** Only ever set server-side after the official-domain allowlist check. */
  officialUrl: z.string().url().nullable().default(null),
  confidence: z.number().min(0).max(1).default(0.5)
})
export type ActionAnalysisResult = z.infer<typeof ActionAnalysisResultSchema>

/** Input handed to the model for manual artifact analysis. */
export const ArtifactAnalysisInputSchema = z.object({
  text: z.string().max(4000).default(''),
  imageDataUrl: z.string().max(10_000_000).nullable().default(null),
  language: z.enum(['en', 'zh-CN']).default('en')
})
export type ArtifactAnalysisInput = z.infer<typeof ArtifactAnalysisInputSchema>

/**
 * Outcome of a manual analysis request. When the provider fails, the API
 * returns `status: 'not_analyzed'` and no result — it never fabricates a safe
 * verdict from a failure.
 */
export const AnalysisOutcomeSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), result: ActionAnalysisResultSchema }),
  z.object({
    status: z.literal('not_analyzed'),
    reason: z.enum(['timeout', 'provider_error', 'parse_failure', 'invalid_input'])
  })
])
export type AnalysisOutcome = z.infer<typeof AnalysisOutcomeSchema>
