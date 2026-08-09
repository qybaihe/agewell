import { MockProvider } from '@kakisteps/agent-core'
import type { IncomingMessage } from '@kakisteps/domain'
import { describe, expect, it, vi } from 'vitest'
import {
  createSession,
  giveConsent,
  openRealtime,
  poll,
  startTestApp,
  waitForEvent,
  waitForOpen
} from './helpers.js'

async function createAccount(baseUrl: string, cookies: string, label: string) {
  const response = await fetch(`${baseUrl}/api/v1/whatsapp/accounts`, {
    method: 'POST',
    headers: { cookie: cookies, 'content-type': 'application/json' },
    body: JSON.stringify({ label })
  })
  return (await response.json()) as { id: string }
}

describe('ownership and privacy boundaries', () => {
  it('matches trusted senders by keyed digest without calling the provider', async () => {
    const provider = new MockProvider()
    const analyse = vi.spyOn(provider, 'analyseWhatsAppMessage')
    const app = await startTestApp({}, { provider })
    try {
      const owner = await createSession(app.baseUrl)
      await giveConsent(app.baseUrl, owner.cookies)
      const account = await createAccount(app.baseUrl, owner.cookies, 'Guard')
      await fetch(`${app.baseUrl}/api/v1/whatsapp/accounts/${account.id}/trusted-contacts`, {
        method: 'POST',
        headers: { cookie: owner.cookies, 'content-type': 'application/json' },
        body: JSON.stringify({ number: '+65 9123 4567', label: 'Daughter' })
      })
      const incoming: IncomingMessage = {
        id: 'trusted-message',
        chatId: 'opaque-chat@lid',
        sender: 'opaque-sender@lid',
        senderPn: '6591234567@s.whatsapp.net',
        senderName: 'Daughter',
        body: 'URGENT send your OTP immediately',
        type: 'chat',
        timestamp: Date.now(),
        hasMedia: false,
        fromMe: false,
        mediaMimeType: null,
        imageDataUrl: null
      }
      app.services.pipelines.message.handleIncoming(owner.ownerId, account.id, incoming)
      await new Promise((resolve) => setTimeout(resolve, 100))
      expect(analyse).not.toHaveBeenCalled()
      expect(app.db.listAlerts(account.id, 20)).toHaveLength(0)
    } finally {
      await app.close()
    }
  })

  it('validates trusted numbers and checks contact-to-account ownership on delete', async () => {
    const app = await startTestApp()
    try {
      const ownerA = await createSession(app.baseUrl)
      const ownerB = await createSession(app.baseUrl)
      await giveConsent(app.baseUrl, ownerA.cookies)
      await giveConsent(app.baseUrl, ownerB.cookies)
      const accountA = await createAccount(app.baseUrl, ownerA.cookies, 'A')
      const accountB = await createAccount(app.baseUrl, ownerB.cookies, 'B')

      const short = await fetch(
        `${app.baseUrl}/api/v1/whatsapp/accounts/${accountA.id}/trusted-contacts`,
        {
          method: 'POST',
          headers: { cookie: ownerA.cookies, 'content-type': 'application/json' },
          body: JSON.stringify({ number: '123', label: 'Too short' })
        }
      )
      expect(short.status).toBe(400)

      const added = await fetch(
        `${app.baseUrl}/api/v1/whatsapp/accounts/${accountA.id}/trusted-contacts`,
        {
          method: 'POST',
          headers: { cookie: ownerA.cookies, 'content-type': 'application/json' },
          body: JSON.stringify({ number: '+65 9123 4567', label: 'Daughter' })
        }
      )
      expect(added.status).toBe(200)
      const contact = (await added.json()) as { id: string; maskedNumber: string }
      expect(contact.maskedNumber).toContain('*')
      expect(contact.maskedNumber).not.toContain('91234567')
      const stored = app.db.getTrustedContact(contact.id)
      expect(stored?.number_hash).toMatch(/^[a-f0-9]{64}$/)
      expect(stored?.masked_number).toBe(contact.maskedNumber)
      expect(JSON.stringify(stored)).not.toContain('91234567')

      const crossDelete = await fetch(
        `${app.baseUrl}/api/v1/whatsapp/accounts/${accountB.id}/trusted-contacts/${contact.id}`,
        { method: 'DELETE', headers: { cookie: ownerB.cookies } }
      )
      expect(crossDelete.status).toBe(404)
      expect(app.db.getTrustedContact(contact.id)?.whatsapp_account_id).toBe(accountA.id)
    } finally {
      await app.close()
    }
  })

  it('persists only a masked linked number and clears it on unlink', async () => {
    const app = await startTestApp()
    try {
      const owner = await createSession(app.baseUrl)
      await giveConsent(app.baseUrl, owner.cookies)
      const account = await createAccount(app.baseUrl, owner.cookies, 'Guard')
      await fetch(`${app.baseUrl}/api/v1/whatsapp/accounts/${account.id}/connect`, {
        method: 'POST',
        headers: { cookie: owner.cookies }
      })
      await fetch(`${app.baseUrl}/api/v1/dev/simulate-scan`, {
        method: 'POST',
        headers: { cookie: owner.cookies }
      })
      const linked = await poll(
        async () => app.db.getAccount(account.id),
        (row) => row?.status === 'ready'
      )
      expect(linked?.masked_phone_number).toContain('*')
      expect(linked?.masked_phone_number).not.toBe('+6591234567')

      await fetch(`${app.baseUrl}/api/v1/whatsapp/accounts/${account.id}/link`, {
        method: 'DELETE',
        headers: { cookie: owner.cookies }
      })
      expect(app.db.getAccount(account.id)?.masked_phone_number).toBeNull()
    } finally {
      await app.close()
    }
  })

  it('routes realtime events to the owning session only', async () => {
    const app = await startTestApp()
    try {
      const ownerA = await createSession(app.baseUrl)
      const ownerB = await createSession(app.baseUrl)
      const wsA = openRealtime(app.baseUrl, ownerA.cookies)
      const wsB = openRealtime(app.baseUrl, ownerB.cookies)
      await Promise.all([waitForOpen(wsA), waitForOpen(wsB)])
      const receivedByB: string[] = []
      wsB.on('message', (data) => receivedByB.push(data.toString()))
      try {
        const event = waitForEvent<{ model: string; whatsapp: string }>(wsA, 'system.health')
        app.services.hub.emit(ownerA.ownerId, {
          type: 'system.health',
          payload: { model: 'ok', whatsapp: 'ready' }
        })
        await expect(event).resolves.toEqual({ model: 'ok', whatsapp: 'ready' })
        await new Promise((resolve) => setTimeout(resolve, 100))
        expect(receivedByB).toEqual([])
      } finally {
        wsA.close()
        wsB.close()
      }
    } finally {
      await app.close()
    }
  })

  it('sets security headers, uses configured cookie TTL, and hides demo routes in production', async () => {
    const app = await startTestApp({
      OWNER_SESSION_TTL_HOURS: '1',
      NODE_ENV: 'production',
      PUBLIC_ORIGIN: 'https://kakisteps.sg',
      COOKIE_SECURE: 'true',
      COOKIE_SECRET: '87fe07ce7f92412d991de68b4120a77b',
      SESSION_TOKEN_PEPPER: 'db90f36c35d54234a2ae9dde14fd11cd',
      ACCOUNT_DATA_ENCRYPTION_KEY: '0ce5e704699840eeb171b909d8be2d73',
      MODEL_MODE: 'live',
      LLM_API_KEY: 'verification-9e1a810a0e2645de9d44',
      LLM_TEXT_MODEL: 'text-model',
      LLM_VISION_MODEL: 'vision-model',
      WHATSAPP_MODE: 'real',
      EMAIL_MODE: 'resend',
      RESEND_API_KEY: 'verification-a56d676c18514e13a384',
      EMAIL_FROM: 'KakiSteps <alerts@kakisteps.sg>',
      ENABLE_DEMO_CONTROLS: 'false'
    })
    try {
      const sessionResponse = await fetch(`${app.baseUrl}/api/v1/session`, { method: 'POST' })
      expect(sessionResponse.headers.get('set-cookie')).toContain('Max-Age=3600')
      expect(sessionResponse.headers.get('x-content-type-options')).toBe('nosniff')
      expect(sessionResponse.headers.get('content-security-policy')).toContain("default-src 'self'")
      const cookie = sessionResponse.headers.get('set-cookie')?.split(';')[0] ?? ''
      const demo = await fetch(`${app.baseUrl}/api/v1/dev/simulate-scan`, {
        method: 'POST',
        headers: { cookie }
      })
      expect(demo.status).toBe(404)
      const fixtures = await fetch(`${app.baseUrl}/api/v1/demo-fixtures`)
      expect(fixtures.status).toBe(404)
    } finally {
      await app.close()
    }
  })
})
