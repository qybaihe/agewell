import type {
  ActionAnalysisResult,
  AnalysisOutcome,
  Language
} from '@kakisteps/domain'
import { ActionAnalysisResultSchema } from '@kakisteps/domain'
import {
  applyOfficialAllowlist,
  OfficialAllowlist
} from '@kakisteps/agent-core'
import type { ModelProvider } from '@kakisteps/agent-core'
import { normaliseImage } from './image-normaliser.js'
import { logger } from '../logger.js'
import type { AppConfig } from '../config.js'

/**
 * Manual KakiSteps analysis: photo / screenshot / pasted text -> one clear
 * next step. The model output is Zod-validated with at most one repair; any
 * failure yields not_analyzed, never a fabricated safe result.
 */
export class ArtifactPipeline {
  private readonly allowlist = new OfficialAllowlist()

  constructor(
    private readonly provider: ModelProvider,
    private readonly config: AppConfig
  ) {}

  async analyseText(text: string, language: Language): Promise<AnalysisOutcome> {
    if (!text.trim()) {
      return { status: 'not_analyzed', reason: 'invalid_input' }
    }
    return this.run({ text, imageDataUrl: null, language })
  }

  async analyseImage(
    imageDataUrl: string,
    text: string,
    language: Language
  ): Promise<AnalysisOutcome> {
    const b64 = imageDataUrl.includes('base64,')
      ? imageDataUrl.split('base64,')[1] ?? ''
      : imageDataUrl
    const norm = await normaliseImage(b64, this.config.maxImageBytes)
    if (!norm) {
      return { status: 'not_analyzed', reason: 'invalid_input' }
    }
    return this.run({ text, imageDataUrl: norm.dataUrl, language })
  }

  private async run(input: {
    text: string
    imageDataUrl: string | null
    language: Language
  }): Promise<AnalysisOutcome> {
    try {
      let result = await this.provider.analyseArtifact(input)
      result = ActionAnalysisResultSchema.parse(result)

      // officialUrl is NEVER taken from the model verbatim. A validated model
      // candidate may survive the allowlist, or the server may deterministically
      // map a recognised Singapore institution to its own canonical entry.
      const checked = applyOfficialAllowlist(result, this.allowlist)
      const candidate =
        checked.officialUrl ??
        this.allowlist.resolveCandidateFromText(`${input.text}\n${result.title}`)?.url ??
        null
      const actions: ActionAnalysisResult['actions'] = result.actions.filter(
        (action) => action !== 'open_official_link'
      )
      if (candidate && actions.length < 3) actions.push('open_official_link')
      result = { ...result, actions, officialUrl: candidate }

      return { status: 'ok', result }
    } catch (err) {
      const reason = err instanceof Error && /timeout|abort/i.test(err.message)
        ? 'timeout'
        : err instanceof Error && /schema|parse|json/i.test(err.message)
          ? 'parse_failure'
          : 'provider_error'
      logger.warn({ reason }, 'manual analysis failed')
      return { status: 'not_analyzed', reason }
    }
  }
}
