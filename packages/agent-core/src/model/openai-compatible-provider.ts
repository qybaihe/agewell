import type {
  ActionAnalysisResult,
  ArtifactAnalysisInput,
  MessageAnalysisInput,
  ScamVerdict
} from '@kakisteps/domain'
import { ActionAnalysisResultSchema, ScamVerdictSchema } from '@kakisteps/domain'
import { z } from 'zod'
import type { ModelHealth, ModelProvider } from './model-provider.js'
import { extractFirstJsonObject } from '../output/output-repair.js'
import { buildActionSystemPrompt, buildActionUserTurn } from '../prompts/action-prompt.js'
import {
  buildVerdictSystemPrompt,
  buildVerdictUserTurn
} from '../prompts/verdict-prompt.js'

export interface OpenAiCompatibleConfig {
  baseUrl: string
  apiKey: string
  textModel: string
  visionModel: string
  timeoutMs: number
  /** Enable only when the provider documents response_format=json_schema support. */
  enableJsonSchema?: boolean
  fetchImpl?: typeof fetch
}

interface ChatMessage {
  role: 'system' | 'user'
  content: string | Array<{ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }>
}

/**
 * OpenAI-compatible chat-completions provider. Defaults to Tencent TokenHub
 * Singapore (https://tokenhub-intl.tencentmaas.com/v1) but works with any
 * OpenAI-compatible endpoint configured through environment variables.
 */
export class OpenAiCompatibleProvider implements ModelProvider {
  readonly mode = 'live' as const
  readonly providerName: string

  constructor(private readonly cfg: OpenAiCompatibleConfig) {
    this.providerName = new URL(cfg.baseUrl).host
  }

  async analyseWhatsAppMessage(input: MessageAnalysisInput): Promise<ScamVerdict> {
    const model = input.imageDataUrl ? this.cfg.visionModel : this.cfg.textModel
    if (!model) throw new Error('no model configured for this input type')
    const messages: ChatMessage[] = [
      { role: 'system', content: buildVerdictSystemPrompt(input.language) },
      {
        role: 'user',
        content: this.toContent(buildVerdictUserTurn(input), input.imageDataUrl)
      }
    ]
    const raw = await this.chatComplete(model, messages)
    const parsed = this.parseAndValidate(raw, ScamVerdictSchema)
    return parsed
  }

  async analyseArtifact(input: ArtifactAnalysisInput): Promise<ActionAnalysisResult> {
    const model = input.imageDataUrl ? this.cfg.visionModel : this.cfg.textModel
    if (!model) throw new Error('no model configured for this input type')
    const messages: ChatMessage[] = [
      { role: 'system', content: buildActionSystemPrompt(input.language) },
      {
        role: 'user',
        content: this.toContent(buildActionUserTurn(input.text, input.language), input.imageDataUrl)
      }
    ]
    const raw = await this.chatComplete(model, messages)
    return this.parseAndValidate(raw, ActionAnalysisResultSchema)
  }

  async healthCheck(): Promise<ModelHealth> {
    try {
      const ctl = new AbortController()
      const t = setTimeout(() => ctl.abort(), 5000)
      const res = await (this.cfg.fetchImpl ?? fetch)(`${this.cfg.baseUrl.replace(/\/$/, '')}/models`, {
        headers: { authorization: `Bearer ${this.cfg.apiKey}` },
        signal: ctl.signal
      })
      clearTimeout(t)
      if (!res.ok) {
        return { mode: 'live', ok: false, provider: this.providerName, detail: `models ${res.status}` }
      }
      return { mode: 'live', ok: true, provider: this.providerName, detail: null }
    } catch (err) {
      return {
        mode: 'live',
        ok: false,
        provider: this.providerName,
        detail: err instanceof Error ? err.message : 'unknown error'
      }
    }
  }

  private toContent(
    text: string,
    imageDataUrl: string | null
  ): ChatMessage['content'] {
    if (!imageDataUrl) return text
    return [
      { type: 'text', text },
      { type: 'image_url', image_url: { url: imageDataUrl } }
    ]
  }

  private async chatComplete(model: string, messages: ChatMessage[]): Promise<string> {
    const body: Record<string, unknown> = {
      model,
      messages,
      temperature: 0,
      max_tokens: 1024
    }
    if (this.cfg.enableJsonSchema) {
      body.response_format = {
        type: 'json_schema',
        json_schema: {
          name: 'kakisteps_result',
          strict: true,
          schema: { type: 'object', additionalProperties: false, properties: {}, required: [] }
        }
      }
    }
    const ctl = new AbortController()
    const t = setTimeout(() => ctl.abort(), this.cfg.timeoutMs)
    try {
      const res = await (this.cfg.fetchImpl ?? fetch)(
        `${this.cfg.baseUrl.replace(/\/$/, '')}/chat/completions`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${this.cfg.apiKey}`
          },
          body: JSON.stringify(body),
          signal: ctl.signal
        }
      )
      if (!res.ok) {
        throw new Error(`provider http ${res.status}`)
      }
      const data = (await res.json()) as {
        choices?: { message?: { content?: string | null } | null }[]
      }
      const content = data.choices?.[0]?.message?.content
      if (!content || !content.trim()) {
        throw new Error('empty model response')
      }
      return content
    } finally {
      clearTimeout(t)
    }
  }

  private parseAndValidate<T>(
    raw: string,
    schema: z.ZodType<T, z.ZodTypeDef, unknown>
  ): T {
    const obj = extractFirstJsonObject(raw)
    try {
      return schema.parse(obj)
    } catch (err) {
      const msg = err instanceof z.ZodError ? err.message : String(err)
      throw new Error(`model output failed schema: ${msg}`)
    }
  }
}
