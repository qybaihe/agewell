import type {
  ActionAnalysisResult,
  ArtifactAnalysisInput,
  MessageAnalysisInput,
  ScamVerdict
} from '@kakisteps/domain'
import { ActionAnalysisResultSchema, ScamVerdictSchema } from '@kakisteps/domain'
import { z } from 'zod'
import type { ModelHealth, ModelProvider } from './model-provider.js'
import { parseWithRepair } from '../output/output-repair.js'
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
  role: 'system' | 'user' | 'assistant'
  content: string | Array<{ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }>
}

type JsonSchema = Record<string, unknown>

const VERDICT_JSON_SCHEMA: JsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: [
    'risk',
    'category',
    'trigger',
    'plainReason',
    'recommendedAction',
    'evidence',
    'confidence'
  ],
  properties: {
    risk: { type: 'string', enum: ['low', 'medium', 'high'] },
    category: {
      type: 'string',
      enum: [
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
      ]
    },
    trigger: { type: 'string', maxLength: 240 },
    plainReason: { type: 'string', minLength: 1, maxLength: 600 },
    recommendedAction: { type: 'string', minLength: 1, maxLength: 400 },
    evidence: { type: 'array', maxItems: 4, items: { type: 'string', maxLength: 240 } },
    confidence: { type: 'number', minimum: 0, maximum: 1 }
  }
}

const ACTION_JSON_SCHEMA: JsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: [
    'kind',
    'risk',
    'title',
    'simpleSummary',
    'nextStep',
    'deadline',
    'location',
    'evidence',
    'actions',
    'officialUrl',
    'confidence'
  ],
  properties: {
    kind: {
      type: 'string',
      enum: ['appointment', 'notice', 'suspicious_message', 'medication_label', 'unknown']
    },
    risk: { type: 'string', enum: ['low', 'medium', 'high'] },
    title: { type: 'string', minLength: 1, maxLength: 160 },
    simpleSummary: { type: 'string', minLength: 1, maxLength: 800 },
    nextStep: { type: 'string', minLength: 1, maxLength: 400 },
    deadline: { anyOf: [{ type: 'string' }, { type: 'null' }] },
    location: { anyOf: [{ type: 'string' }, { type: 'null' }] },
    evidence: { type: 'array', maxItems: 6, items: { type: 'string', maxLength: 240 } },
    actions: {
      type: 'array',
      maxItems: 3,
      items: {
        type: 'string',
        enum: ['create_reminder', 'share_family', 'call_1799', 'open_official_link']
      }
    },
    officialUrl: { anyOf: [{ type: 'string', format: 'uri' }, { type: 'null' }] },
    confidence: { type: 'number', minimum: 0, maximum: 1 }
  }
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
    return await this.completeValidated(model, messages, ScamVerdictSchema, VERDICT_JSON_SCHEMA)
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
    return await this.completeValidated(model, messages, ActionAnalysisResultSchema, ACTION_JSON_SCHEMA)
  }

  async healthCheck(): Promise<ModelHealth> {
    const ctl = new AbortController()
    const t = setTimeout(() => ctl.abort(), 5000)
    try {
      const res = await (this.cfg.fetchImpl ?? fetch)(`${this.cfg.baseUrl.replace(/\/$/, '')}/models`, {
        headers: { authorization: `Bearer ${this.cfg.apiKey}` },
        signal: ctl.signal
      })
      if (!res.ok) {
        return { mode: 'live', ok: false, provider: this.providerName, detail: `models ${res.status}` }
      }
      return { mode: 'live', ok: true, provider: this.providerName, detail: null }
    } catch (err) {
      return {
        mode: 'live',
        ok: false,
        provider: this.providerName,
        detail: err instanceof Error && err.name === 'AbortError' ? 'timeout' : 'provider unavailable'
      }
    } finally {
      clearTimeout(t)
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

  private async chatComplete(
    model: string,
    messages: ChatMessage[],
    jsonSchema: JsonSchema
  ): Promise<string> {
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
          schema: jsonSchema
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

  private async completeValidated<T>(
    model: string,
    messages: ChatMessage[],
    schema: z.ZodType<T, z.ZodTypeDef, unknown>,
    jsonSchema: JsonSchema
  ): Promise<T> {
    const raw = await this.chatComplete(model, messages, jsonSchema)
    const validate = (value: unknown): T => schema.parse(value)
    try {
      return await parseWithRepair(raw, validate, async (validationError) => {
        const repairMessages: ChatMessage[] = [
          ...messages,
          { role: 'assistant', content: raw.slice(0, 8_000) },
          {
            role: 'user',
            content:
              'Your previous response was invalid. Return only one corrected JSON object matching the requested keys. ' +
              `Validation issue: ${validationError.slice(0, 800)}`
          }
        ]
        return await this.chatComplete(model, repairMessages, jsonSchema)
      })
    } catch (error) {
      if (error instanceof Error) {
        if (error.name === 'AbortError' || /provider http|empty model response/i.test(error.message)) {
          throw error
        }
      }
      // A stable generic message lets callers classify parse failures without
      // exposing model text, prompts, images, or credentials to logs.
      throw new Error('model output parse failure')
    }
  }
}
