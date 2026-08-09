import { afterEach, describe, expect, it, vi } from 'vitest'
import { api, ApiClientError } from './api-client'

const SESSION_ID = '11111111-1111-4111-8111-111111111111'

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' }
  })
}

describe('typed API client session recovery', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('creates one session and retries a request once after 401', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        response({ error: 'session_required', message: 'Session required' }, 401)
      )
      .mockResolvedValueOnce(
        response({ sessionId: SESSION_ID, createdAt: '2026-08-09T00:00:00.000Z' })
      )
      .mockResolvedValueOnce(
        response({
          sessionId: SESSION_ID,
          consentGiven: false,
          consentVersion: null,
          consentAt: null,
          language: 'en',
          speechEnabled: false,
          whatsappAccount: null
        })
      )
    vi.stubGlobal('fetch', fetchMock)

    await expect(api.getSession()).resolves.toMatchObject({ sessionId: SESSION_ID })
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(fetchMock.mock.calls.map(([path]) => path)).toEqual([
      '/api/v1/session',
      '/api/v1/session',
      '/api/v1/session'
    ])
    expect(fetchMock.mock.calls[1]?.[1]?.method).toBe('POST')
  })

  it('does not loop when the single retry remains unauthorized', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(response({ error: 'session_required', message: 'Missing' }, 401))
      .mockResolvedValueOnce(
        response({ sessionId: SESSION_ID, createdAt: '2026-08-09T00:00:00.000Z' })
      )
      .mockResolvedValueOnce(response({ error: 'session_required', message: 'Still missing' }, 401))
    vi.stubGlobal('fetch', fetchMock)

    await expect(api.getSession()).rejects.toMatchObject({
      status: 401,
      code: 'session_required'
    } satisfies Partial<ApiClientError>)
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('rejects a response that violates the shared Zod contract', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(response({ unsafe: true })))
    await expect(api.getHealth()).rejects.toThrow()
  })
})
