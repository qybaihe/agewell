import { MockProvider, OpenAiCompatibleProvider } from '@kakisteps/agent-core'
import type { ModelProvider } from '@kakisteps/agent-core'
import type { AppConfig } from '../config.js'

/** Build the model provider from config. Mock needs no external credentials. */
export function buildModelProvider(config: AppConfig): ModelProvider {
  if (config.modelMode === 'mock') {
    return new MockProvider()
  }
  return new OpenAiCompatibleProvider({
    baseUrl: config.llm.baseUrl,
    apiKey: config.llm.apiKey,
    textModel: config.llm.textModel,
    visionModel: config.llm.visionModel,
    timeoutMs: config.llm.timeoutMs,
    enableJsonSchema: config.llm.enableJsonSchema
  })
}
