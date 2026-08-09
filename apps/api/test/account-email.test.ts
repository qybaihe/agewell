import { afterEach, describe, expect, it } from 'vitest'
import type { ActionAnalysisResult, Alert, SessionSummary } from '@kakisteps/domain'
import { MockEmailProvider } from '../src/email/email-provider.js'
import { createSession, giveConsent, startTestApp, type TestApp } from './helpers.js'

const PASSWORD = 'long-test-password-42'

function cookieFrom(response: Response): string {
  const value = response.headers.get('set-cookie')
  if (!value) throw new Error('response did not set a cookie')
  return value.split(';')[0]!
}

async function register(app: TestApp, cookies: string, email = 'parent@example.com') {
  const response = await fetch(`${app.baseUrl}/api/v1/auth/register`, {
    method: 'POST',
    headers: { cookie: cookies, 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD })
  })
  return { response, cookies: cookieFrom(response) }
}

describe('registered accounts and family email', () => {
  const apps: TestApp[] = []

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()))
  })

  it('upgrades an anonymous owner without losing its settings or WhatsApp data', async () => {
    const app = await startTestApp()
    apps.push(app)
    const owner = await createSession(app.baseUrl)
    await giveConsent(app.baseUrl, owner.cookies)
    await fetch(`${app.baseUrl}/api/v1/session/settings`, {
      method: 'PUT',
      headers: { cookie: owner.cookies, 'content-type': 'application/json' },
      body: JSON.stringify({ language: 'zh-CN', speechEnabled: false })
    })
    const accountResponse = await fetch(`${app.baseUrl}/api/v1/whatsapp/accounts`, {
      method: 'POST',
      headers: { cookie: owner.cookies, 'content-type': 'application/json' },
      body: JSON.stringify({ label: 'Mum phone' })
    })
    const account = (await accountResponse.json()) as { id: string }

    const created = await register(app, owner.cookies, 'Parent@Example.com')
    expect(created.response.status).toBe(200)
    expect(created.response.headers.get('set-cookie')).toContain('Max-Age=2592000')
    const summaryResponse = await fetch(`${app.baseUrl}/api/v1/session`, {
      headers: { cookie: created.cookies }
    })
    const summary = (await summaryResponse.json()) as SessionSummary
    expect(summary).toMatchObject({
      sessionId: owner.ownerId,
      consentGiven: true,
      language: 'zh-CN',
      speechEnabled: false,
      userAccount: { email: 'parent@example.com', childEmail: null },
      whatsappAccount: { id: account.id, label: 'Mum phone' }
    })

    const stored = app.db.getUserByOwnerId(owner.ownerId)
    expect(JSON.stringify(stored)).not.toContain('parent@example.com')
    expect(stored?.email_hash).toMatch(/^[a-f0-9]{64}$/)
    expect(stored?.password_hash).not.toBe(PASSWORD)
  })

  it('restores the same owner and child email after logout and login on a fresh session', async () => {
    const app = await startTestApp()
    apps.push(app)
    const owner = await createSession(app.baseUrl)
    const created = await register(app, owner.cookies)
    await fetch(`${app.baseUrl}/api/v1/auth/child-email`, {
      method: 'PUT',
      headers: { cookie: created.cookies, 'content-type': 'application/json' },
      body: JSON.stringify({ childEmail: 'daughter@example.net' })
    })
    const logout = await fetch(`${app.baseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { cookie: created.cookies }
    })
    expect(logout.status).toBe(200)
    expect(
      await fetch(`${app.baseUrl}/api/v1/session`, { headers: { cookie: created.cookies } })
    ).toHaveProperty('status', 401)

    const fresh = await createSession(app.baseUrl)
    const login = await fetch(`${app.baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { cookie: fresh.cookies, 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'PARENT@example.com', password: PASSWORD })
    })
    expect(login.status).toBe(200)
    const loggedInCookie = cookieFrom(login)
    const summary = (await (
      await fetch(`${app.baseUrl}/api/v1/session`, { headers: { cookie: loggedInCookie } })
    ).json()) as SessionSummary
    expect(summary.sessionId).toBe(owner.ownerId)
    expect(summary.userAccount).toMatchObject({
      email: 'parent@example.com',
      childEmail: 'daughter@example.net'
    })
    expect(app.db.getOwnerSession(fresh.ownerId)).toBeUndefined()
  })

  it('sends validated analysis and owned alert summaries only to the saved child email', async () => {
    const app = await startTestApp()
    apps.push(app)
    const owner = await createSession(app.baseUrl)
    await giveConsent(app.baseUrl, owner.cookies)
    const accountResponse = await fetch(`${app.baseUrl}/api/v1/whatsapp/accounts`, {
      method: 'POST',
      headers: { cookie: owner.cookies, 'content-type': 'application/json' },
      body: JSON.stringify({ label: 'Guard' })
    })
    const account = (await accountResponse.json()) as { id: string }
    const created = await register(app, owner.cookies)
    await fetch(`${app.baseUrl}/api/v1/auth/child-email`, {
      method: 'PUT',
      headers: { cookie: created.cookies, 'content-type': 'application/json' },
      body: JSON.stringify({ childEmail: 'daughter@example.net' })
    })

    const result: ActionAnalysisResult = {
      kind: 'suspicious_message',
      risk: 'high',
      title: 'Possible bank impersonation',
      simpleSummary: 'The message asks for an OTP.',
      nextStep: 'Call the bank using the number on your card.',
      deadline: null,
      location: null,
      evidence: ['Urgent pressure', 'OTP request'],
      actions: ['call_1799'],
      officialUrl: null,
      confidence: 0.98
    }
    const analysisDelivery = await fetch(`${app.baseUrl}/api/v1/email/analysis`, {
      method: 'POST',
      headers: { cookie: created.cookies, 'content-type': 'application/json' },
      body: JSON.stringify({
        result,
        language: 'en',
        to: 'attacker@example.org'
      })
    })
    expect(analysisDelivery.status).toBe(200)
    await expect(analysisDelivery.json()).resolves.toMatchObject({
      ok: true,
      provider: 'mock',
      recipientMasked: 'd***@e***.net'
    })

    const alert: Alert = {
      id: '22222222-2222-4222-8222-222222222222',
      whatsappAccountId: account.id,
      messageIdHash: 'a'.repeat(64),
      senderIdHash: 'b'.repeat(64),
      senderDisplayName: 'Unknown sender',
      excerpt: 'Tap https://danger.example now',
      risk: 'high',
      category: 'phishing_link',
      trigger: 'Suspicious link',
      plainReason: 'This message uses an unverified link.',
      recommendedAction: 'Do not tap it. Check through the official app.',
      evidenceJson: JSON.stringify(['Unverified link']),
      confidence: 0.97,
      messageTimestamp: Date.now(),
      dismissedAt: null,
      falsePositive: null,
      createdAt: new Date().toISOString()
    }
    app.db.insertAlert(alert)
    const alertDelivery = await fetch(`${app.baseUrl}/api/v1/alerts/${alert.id}/email`, {
      method: 'POST',
      headers: { cookie: created.cookies, 'content-type': 'application/json' },
      body: JSON.stringify({ language: 'en' })
    })
    expect(alertDelivery.status).toBe(200)

    const otherOwner = await createSession(app.baseUrl)
    const other = await register(app, otherOwner.cookies, 'other-parent@example.com')
    await fetch(`${app.baseUrl}/api/v1/auth/child-email`, {
      method: 'PUT',
      headers: { cookie: other.cookies, 'content-type': 'application/json' },
      body: JSON.stringify({ childEmail: 'other-child@example.net' })
    })
    const crossOwnerDelivery = await fetch(`${app.baseUrl}/api/v1/alerts/${alert.id}/email`, {
      method: 'POST',
      headers: { cookie: other.cookies, 'content-type': 'application/json' },
      body: JSON.stringify({ language: 'en' })
    })
    expect(crossOwnerDelivery.status).toBe(404)

    const provider = app.services.emailProvider as MockEmailProvider
    expect(provider.sent).toHaveLength(2)
    expect(provider.sent.every((message) => message.to === 'daughter@example.net')).toBe(true)
    expect(provider.sent[0]?.text).toContain('Call the bank')
    expect(provider.sent[1]?.text).not.toContain('danger.example')
    const deliveryRows = app.db.raw.prepare('SELECT * FROM email_deliveries').all()
    expect(deliveryRows).toHaveLength(2)
    expect(JSON.stringify(deliveryRows)).not.toContain('daughter@example.net')
  })

  it('uses generic login errors and blocks family email until an address is saved', async () => {
    const app = await startTestApp()
    apps.push(app)
    const owner = await createSession(app.baseUrl)
    const created = await register(app, owner.cookies)
    const missing = await fetch(`${app.baseUrl}/api/v1/email/analysis`, {
      method: 'POST',
      headers: { cookie: created.cookies, 'content-type': 'application/json' },
      body: JSON.stringify({
        language: 'en',
        result: {
          kind: 'notice',
          risk: 'low',
          title: 'Notice',
          simpleSummary: 'A normal notice.',
          nextStep: 'Keep it for reference.',
          deadline: null,
          location: null,
          evidence: [],
          actions: [],
          officialUrl: null,
          confidence: 0.9
        }
      })
    })
    expect(missing.status).toBe(409)

    await fetch(`${app.baseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { cookie: created.cookies }
    })
    const fresh = await createSession(app.baseUrl)
    for (const email of ['parent@example.com', 'missing@example.com']) {
      const response = await fetch(`${app.baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { cookie: fresh.cookies, 'content-type': 'application/json' },
        body: JSON.stringify({ email, password: 'wrong-password-999' })
      })
      expect(response.status).toBe(401)
      await expect(response.json()).resolves.toMatchObject({ error: 'invalid_credentials' })
    }
  })
})
