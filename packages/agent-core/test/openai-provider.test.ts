import { describe, expect, it, vi } from 'vitest'
import { OpenAiCompatibleProvider } from '../src/model/openai-compatible-provider.js'

const verdict = {
  risk: 'high',
  category: 'otp_account_takeover',
  trigger: 'send OTP',
  plainReason: 'This asks for a private code.',
  recommendedAction: 'Do not share the code.',
  evidence: ['send OTP'],
  confidence: 0.95
}

const artifact = {
  kind: 'appointment',
  risk: 'low',
  title: 'Clinic appointment',
  simpleSummary: 'This is a clinic appointment.',
  nextStep: 'Arrive 15 minutes early.',
  deadline: '2026-09-01T10:00:00+08:00',
  location: 'Polyclinic',
  evidence: ['1 September 2026'],
  actions: ['create_reminder', 'share_family'],
  officialUrl: null,
  confidence: 0.9
}

function completion(content: string | null, status = 200): Response {
  return new Response(
    JSON.stringify({ choices: [{ message: { content } }] }),
    { status, headers: { 'content-type': 'application/json' } }
  )
}

function provider(fetchImpl: typeof fetch, extra: { timeoutMs?: number; enableJsonSchema?: boolean } = {}) {
  return new OpenAiCompatibleProvider({
    baseUrl: 'https://provider.test/v1',
    apiKey: 'TOKEN-SECRET',
    textModel: 'text-model',
    visionModel: 'vision-model',
    timeoutMs: extra.timeoutMs ?? 100,
    enableJsonSchema: extra.enableJsonSchema,
    fetchImpl
  })
}

const messageInput = {
  body: 'Send your OTP now',
  senderName: 'Bank',
  context: [
    { fromMe: true, senderName: 'Me', body: 'Who is this?' },
    { fromMe: false, senderName: 'Bank', body: 'This is urgent.' }
  ],
  imageDataUrl: null,
  language: 'en' as const
}

describe('OpenAiCompatibleProvider', () => {
  it('validates a text verdict and includes prior context', async () => {
    const fetchMock = vi.fn(async () => completion(JSON.stringify(verdict)))
    const result = await provider(fetchMock as typeof fetch).analyseWhatsAppMessage(messageInput)
    expect(result.risk).toBe('high')
    const request = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as {
      model: string
      messages: Array<{ content: string }>
    }
    expect(request.model).toBe('text-model')
    expect(request.messages[1]?.content).toContain('Who is this?')
    expect(request.messages[1]?.content).toContain('This is urgent.')
  })

  it('uses the vision model and image_url content', async () => {
    const fetchMock = vi.fn(async () => completion(JSON.stringify(verdict)))
    await provider(fetchMock as typeof fetch).analyseWhatsAppMessage({
      ...messageInput,
      imageDataUrl: 'data:image/jpeg;base64,AAAA'
    })
    const request = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as {
      model: string
      messages: Array<{ content: unknown }>
    }
    expect(request.model).toBe('vision-model')
    expect(JSON.stringify(request.messages[1]?.content)).toContain('image_url')
  })

  it('accepts fenced JSON', async () => {
    const fetchMock = vi.fn(async () => completion(`\`\`\`json\n${JSON.stringify(verdict)}\n\`\`\``))
    await expect(
      provider(fetchMock as typeof fetch).analyseWhatsAppMessage(messageInput)
    ).resolves.toMatchObject({ category: 'otp_account_takeover' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('repairs invalid JSON exactly once', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(completion('{"risk":"high"}'))
      .mockResolvedValueOnce(completion(JSON.stringify(verdict)))
    await expect(
      provider(fetchMock as typeof fetch).analyseWhatsAppMessage(messageInput)
    ).resolves.toMatchObject({ risk: 'high' })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const repair = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body)) as {
      messages: Array<{ content: string }>
    }
    expect(repair.messages.at(-1)?.content).toContain('previous response was invalid')
  })

  it('fails after one unsuccessful repair without returning safe', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(completion('not json'))
      .mockResolvedValueOnce(completion('{"still":"invalid"}'))
    await expect(
      provider(fetchMock as typeof fetch).analyseWhatsAppMessage(messageInput)
    ).rejects.toThrow('parse failure')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('reports an HTTP error without exposing the key or input', async () => {
    const fetchMock = vi.fn(async () => completion(null, 503))
    const error = await provider(fetchMock as typeof fetch)
      .analyseWhatsAppMessage(messageInput)
      .catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toBe('provider http 503')
    expect((error as Error).message).not.toContain('TOKEN-SECRET')
    expect((error as Error).message).not.toContain(messageInput.body)
  })

  it('rejects an empty output', async () => {
    const fetchMock = vi.fn(async () => completion(''))
    await expect(
      provider(fetchMock as typeof fetch).analyseWhatsAppMessage(messageInput)
    ).rejects.toThrow('empty model response')
  })

  it('aborts on timeout', async () => {
    const fetchMock = vi.fn(
      async (_url: string | URL | Request, init?: RequestInit) =>
        await new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError'))
          )
        })
    )
    await expect(
      provider(fetchMock as typeof fetch, { timeoutMs: 5 }).analyseWhatsAppMessage(messageInput)
    ).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('validates an artifact response', async () => {
    const fetchMock = vi.fn(async () => completion(JSON.stringify(artifact)))
    await expect(
      provider(fetchMock as typeof fetch).analyseArtifact({
        text: 'Polyclinic appointment',
        imageDataUrl: null,
        language: 'en'
      })
    ).resolves.toMatchObject({ kind: 'appointment' })
  })

  it('sends a real non-empty JSON schema when enabled', async () => {
    const fetchMock = vi.fn(async () => completion(JSON.stringify(verdict)))
    await provider(fetchMock as typeof fetch, { enableJsonSchema: true })
      .analyseWhatsAppMessage(messageInput)
    const request = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as {
      response_format: { json_schema: { schema: { required: string[]; properties: object } } }
    }
    expect(request.response_format.json_schema.schema.required).toContain('risk')
    expect(Object.keys(request.response_format.json_schema.schema.properties)).toContain('category')
  })
})
