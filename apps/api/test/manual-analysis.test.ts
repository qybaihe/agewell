import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { MockProvider } from '@kakisteps/agent-core'
import { createSession, giveConsent, startTestApp, type TestApp } from './helpers.js'

describe('manual analysis with mock provider', () => {
  let t: TestApp

  beforeAll(async () => {
    t = await startTestApp()
  })
  afterAll(async () => {
    await t.close()
  })

  it('analyses pasted text (appointment)', async () => {
    const s = await createSession(t.baseUrl)
    await giveConsent(t.baseUrl, s.cookies)
    const res = await fetch(`${t.baseUrl}/api/v1/analyse/text`, {
      method: 'POST',
      headers: { cookie: s.cookies, 'content-type': 'application/json' },
      body: JSON.stringify({
        text: 'Polyclinic appointment on 2026-09-01 at 10:00 AM at Ang Mo Kio',
        language: 'en'
      })
    })
    expect(res.status).toBe(200)
    const body = (await res.json()) as {
      status: string
      result?: { kind: string; nextStep: string; actions: string[] }
    }
    expect(body.status).toBe('ok')
    expect(body.result?.kind).toBe('appointment')
    expect(body.result?.actions).toContain('create_reminder')
  })

  it('analyses pasted text (scam -> high risk, call_1799)', async () => {
    const s = await createSession(t.baseUrl)
    await giveConsent(t.baseUrl, s.cookies)
    const res = await fetch(`${t.baseUrl}/api/v1/analyse/text`, {
      method: 'POST',
      headers: { cookie: s.cookies, 'content-type': 'application/json' },
      body: JSON.stringify({
        text: 'URGENT: send your OTP now or your bank account will be suspended',
        language: 'en'
      })
    })
    const body = (await res.json()) as {
      status: string
      result?: { risk: string; kind: string; actions: string[]; officialUrl: string | null }
    }
    expect(body.status).toBe('ok')
    expect(body.result?.risk).toBe('high')
    expect(body.result?.kind).toBe('suspicious_message')
    expect(body.result?.actions).toContain('call_1799')
    // The URL comes from the server-owned ScamShield mapping, never the input.
    expect(body.result?.officialUrl).toBe('https://www.scamshield.gov.sg')
    expect(body.result?.actions).toContain('open_official_link')
  })

  it('rejects invalid image data', async () => {
    const s = await createSession(t.baseUrl)
    await giveConsent(t.baseUrl, s.cookies)
    const res = await fetch(`${t.baseUrl}/api/v1/analyse/image`, {
      method: 'POST',
      headers: { cookie: s.cookies, 'content-type': 'application/json' },
      body: JSON.stringify({ imageDataUrl: 'data:image/png;base64,!!!!not-a-real-image!!!!' })
    })
    expect(res.status).toBe(200)
    const body = (await res.json()) as { status: string; reason: string }
    expect(body.status).toBe('not_analyzed')
    expect(body.reason).toBe('invalid_input')
  })

  it('analyses an image fixture', async () => {
    const s = await createSession(t.baseUrl)
    await giveConsent(t.baseUrl, s.cookies)
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100" fill="white"/><text x="10" y="40" font-size="20">Polyclinic Appointment</text></svg>'
    const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
    const res = await fetch(`${t.baseUrl}/api/v1/analyse/image`, {
      method: 'POST',
      headers: { cookie: s.cookies, 'content-type': 'application/json' },
      body: JSON.stringify({
        imageDataUrl: dataUrl,
        text: 'Polyclinic appointment on 2026-09-01',
        language: 'en'
      })
    })
    expect(res.status).toBe(200)
    const body = (await res.json()) as { status: string; result?: { kind: string } }
    expect(body.status).toBe('ok')
    expect(body.result?.kind).toBe('appointment')
  })

  it('exposes demo fixtures', async () => {
    const res = await fetch(`${t.baseUrl}/api/v1/demo-fixtures`)
    const body = (await res.json()) as Array<{ id: string; label: string }>
    expect(body.length).toBeGreaterThanOrEqual(3)
    expect(body.some((f) => f.id === 'appointment-letter')).toBe(true)
  })

  it('does not invoke the provider before consent', async () => {
    const provider = new MockProvider()
    const analyse = vi.spyOn(provider, 'analyseArtifact')
    const isolated = await startTestApp({}, { provider })
    try {
      const session = await createSession(isolated.baseUrl)
      const response = await fetch(`${isolated.baseUrl}/api/v1/analyse/text`, {
        method: 'POST',
        headers: { cookie: session.cookies, 'content-type': 'application/json' },
        body: JSON.stringify({ text: 'Polyclinic appointment', language: 'en' })
      })
      expect(response.status).toBe(403)
      expect(await response.json()).toMatchObject({ error: 'consent_required' })
      expect(analyse).not.toHaveBeenCalled()
    } finally {
      await isolated.close()
    }
  })

  it('returns the shared validation error shape for malformed requests', async () => {
    const session = await createSession(t.baseUrl)
    await giveConsent(t.baseUrl, session.cookies)
    const response = await fetch(`${t.baseUrl}/api/v1/analyse/text`, {
      method: 'POST',
      headers: { cookie: session.cookies, 'content-type': 'application/json' },
      body: JSON.stringify({ text: '', language: 'not-a-language' })
    })
    expect(response.status).toBe(400)
    const body = (await response.json()) as { error: string; message: string; issues: unknown[] }
    expect(body.error).toBe('invalid_request')
    expect(body.message).toBeTruthy()
    expect(body.issues.length).toBeGreaterThan(0)
  })
})
