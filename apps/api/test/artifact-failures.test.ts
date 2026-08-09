import { describe, expect, it, vi } from 'vitest'
import { MockProvider } from '@kakisteps/agent-core'
import { createSession, giveConsent, startTestApp } from './helpers.js'

describe('manual provider failure outcomes', () => {
  it.each([
    ['timeout', new DOMException('aborted', 'AbortError'), 'timeout'],
    ['invalid model JSON', new Error('model output parse failure'), 'parse_failure'],
    ['provider outage', new Error('provider http 503'), 'provider_error']
  ])('maps %s to not_analyzed', async (_name, error, expectedReason) => {
    const provider = new MockProvider()
    vi.spyOn(provider, 'analyseArtifact').mockRejectedValue(error)
    const app = await startTestApp({}, { provider })
    try {
      const session = await createSession(app.baseUrl)
      await giveConsent(app.baseUrl, session.cookies)
      const response = await fetch(`${app.baseUrl}/api/v1/analyse/text`, {
        method: 'POST',
        headers: { cookie: session.cookies, 'content-type': 'application/json' },
        body: JSON.stringify({ text: 'Please explain this notice', language: 'en' })
      })
      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({
        status: 'not_analyzed',
        reason: expectedReason
      })
    } finally {
      await app.close()
    }
  })
})
