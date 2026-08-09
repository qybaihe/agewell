import type {
  ArtifactAnalysisInput,
  ActionAnalysisResult,
  MessageAnalysisInput,
  ScamVerdict
} from '@kakisteps/domain'

/** Health of the model adapter. */
export interface ModelHealth {
  mode: 'mock' | 'live'
  ok: boolean
  provider: string
  detail: string | null
}

/** Failure classification for analysis outcomes (never faked as safe). */
export type AnalysisFailureReason = 'timeout' | 'provider_error' | 'parse_failure'

export interface ProviderResult<T> {
  ok: true
  value: T
}

/**
 * Provider-neutral model interface. The API depends only on this; mock and
 * OpenAI-compatible providers implement it.
 *
 * IMPORTANT: providers must never return a fabricated low/safe result on
 * failure — they throw, and the caller maps the failure to `not_analyzed`.
 */
export interface ModelProvider {
  readonly mode: 'mock' | 'live'
  readonly providerName: string
  analyseWhatsAppMessage(input: MessageAnalysisInput): Promise<ScamVerdict>
  analyseArtifact(input: ArtifactAnalysisInput): Promise<ActionAnalysisResult>
  healthCheck(): Promise<ModelHealth>
}

/** Result type carrying either a validated verdict or a failure reason. */
export type VerdictOutcome =
  | { status: 'ok'; verdict: ScamVerdict }
  | { status: 'not_analyzed'; reason: AnalysisFailureReason }
