import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createSession, startTestApp, type TestApp } from './helpers.js'

describe('anonymous owner session & ownership isolation', () => {
  let t: TestApp

  beforeAll(async () => {
    t = await startTestApp()
  })
  afterAll(async () => {
    await t.close()
  })

  it('creates a session and issues a cookie', async () => {
    const res = await fetch(`${t.baseUrl}/api/v1/session`, { method: 'POST' })
    expect(res.status).toBe(200)
    expect(res.headers.get('set-cookie')).toContain('kakisteps_session=')
    const body = (await res.json()) as { sessionId: string }
    expect(body.sessionId).toBeTruthy()
  })

  it('requires auth for protected routes', async () => {
    const res = await fetch(`${t.baseUrl}/api/v1/session`)
    expect(res.status).toBe(401)
  })

  it('summarises a session with no consent', async () => {
    const s = await createSession(t.baseUrl)
    const res = await fetch(`${t.baseUrl}/api/v1/session`, { headers: { cookie: s.cookies } })
    const body = (await res.json()) as { consentGiven: boolean; language: string }
    expect(body.consentGiven).toBe(false)
    expect(body.language).toBe('en')
  })

  it('records consent and settings', async () => {
    const s = await createSession(t.baseUrl)
    let res = await fetch(`${t.baseUrl}/api/v1/session/consent`, {
      method: 'POST',
      headers: { cookie: s.cookies, 'content-type': 'application/json' },
      body: JSON.stringify({ version: 1 })
    })
    expect(res.status).toBe(200)
    res = await fetch(`${t.baseUrl}/api/v1/session/settings`, {
      method: 'PUT',
      headers: { cookie: s.cookies, 'content-type': 'application/json' },
      body: JSON.stringify({ language: 'zh-CN', speechEnabled: false })
    })
    expect(res.status).toBe(200)
    res = await fetch(`${t.baseUrl}/api/v1/session`, { headers: { cookie: s.cookies } })
    const body = (await res.json()) as { consentGiven: boolean; language: string; speechEnabled: boolean }
    expect(body.consentGiven).toBe(true)
    expect(body.language).toBe('zh-CN')
    expect(body.speechEnabled).toBe(false)
  })

  it('blocks creating an account without consent', async () => {
    const s = await createSession(t.baseUrl)
    const res = await fetch(`${t.baseUrl}/api/v1/whatsapp/accounts`, {
      method: 'POST',
      headers: { cookie: s.cookies, 'content-type': 'application/json' },
      body: JSON.stringify({ label: 'Test' })
    })
    expect(res.status).toBe(403)
  })

  it('creates an account after consent', async () => {
    const s = await createSession(t.baseUrl)
    await fetch(`${t.baseUrl}/api/v1/session/consent`, {
      method: 'POST',
      headers: { cookie: s.cookies, 'content-type': 'application/json' },
      body: JSON.stringify({ version: 1 })
    })
    const res = await fetch(`${t.baseUrl}/api/v1/whatsapp/accounts`, {
      method: 'POST',
      headers: { cookie: s.cookies, 'content-type': 'application/json' },
      body: JSON.stringify({ label: 'My WhatsApp' })
    })
    expect(res.status).toBe(200)
  })

  it('isolates accounts across owners', async () => {
    const a = await createSession(t.baseUrl)
    const b = await createSession(t.baseUrl)
    // consent both
    for (const s of [a, b]) {
      await fetch(`${t.baseUrl}/api/v1/session/consent`, {
        method: 'POST',
        headers: { cookie: s.cookies, 'content-type': 'application/json' },
        body: JSON.stringify({ version: 1 })
      })
    }
    const ra = await fetch(`${t.baseUrl}/api/v1/whatsapp/accounts`, {
      method: 'POST',
      headers: { cookie: a.cookies, 'content-type': 'application/json' },
      body: JSON.stringify({ label: 'Owner A' })
    })
    const accountA = (await ra.json()) as { id: string }
    // Owner B cannot see Owner A's account or delete it.
    const listB = await fetch(`${t.baseUrl}/api/v1/whatsapp/accounts`, {
      headers: { cookie: b.cookies }
    })
    const listBody = (await listB.json()) as Array<{ id: string }>
    expect(listBody.some((x) => x.id === accountA.id)).toBe(false)
    const del = await fetch(`${t.baseUrl}/api/v1/whatsapp/accounts/${accountA.id}`, {
      method: 'DELETE',
      headers: { cookie: b.cookies }
    })
    expect(del.status).toBe(404)
  })

  it('erases all owned data', async () => {
    const s = await createSession(t.baseUrl)
    await fetch(`${t.baseUrl}/api/v1/session/consent`, {
      method: 'POST',
      headers: { cookie: s.cookies, 'content-type': 'application/json' },
      body: JSON.stringify({ version: 1 })
    })
    await fetch(`${t.baseUrl}/api/v1/whatsapp/accounts`, {
      method: 'POST',
      headers: { cookie: s.cookies, 'content-type': 'application/json' },
      body: JSON.stringify({ label: 'Erase Me' })
    })
    const res = await fetch(`${t.baseUrl}/api/v1/session`, {
      method: 'DELETE',
      headers: { cookie: s.cookies }
    })
    expect(res.status).toBe(200)
    // Cookie is now invalid.
    const after = await fetch(`${t.baseUrl}/api/v1/session`, { headers: { cookie: s.cookies } })
    expect(after.status).toBe(401)
  })
})
