import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createSession, startTestApp, type TestApp } from './helpers.js'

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
    // Model URL must never become official.
    expect(body.result?.officialUrl).toBeNull()
  })

  it('rejects invalid image data', async () => {
    const s = await createSession(t.baseUrl)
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
})
