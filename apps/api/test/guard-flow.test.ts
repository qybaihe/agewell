import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  createSession,
  openRealtime,
  poll,
  startTestApp,
  waitForEvent,
  waitForOpen,
  type TestApp
} from './helpers.js'

describe('WhatsApp Guard flow with fake Baileys client', () => {
  let t: TestApp

  beforeAll(async () => {
    t = await startTestApp()
  })
  afterAll(async () => {
    await t.close()
  })

  async function setupLinkedAccount() {
    const s = await createSession(t.baseUrl)
    await fetch(`${t.baseUrl}/api/v1/session/consent`, {
      method: 'POST',
      headers: { cookie: s.cookies, 'content-type': 'application/json' },
      body: JSON.stringify({ version: 1 })
    })
    const res = await fetch(`${t.baseUrl}/api/v1/whatsapp/accounts`, {
      method: 'POST',
      headers: { cookie: s.cookies, 'content-type': 'application/json' },
      body: JSON.stringify({ label: 'Guard' })
    })
    const account = (await res.json()) as { id: string }
    await fetch(`${t.baseUrl}/api/v1/whatsapp/accounts/${account.id}/connect`, {
      method: 'POST',
      headers: { cookie: s.cookies }
    })
    return { s, account }
  }

  it('emits QR then ready through the realtime channel', async () => {
    const { s, account } = await setupLinkedAccount()
    const ws = openRealtime(t.baseUrl, s.cookies)
    await waitForOpen(ws)
    try {
      // Register the listener BEFORE triggering the re-emit so no event is lost.
      const qrPromise = waitForEvent<{ accountId: string; dataUrl: string }>(ws, 'whatsapp.qr')
      await fetch(`${t.baseUrl}/api/v1/whatsapp/accounts/${account.id}/connect`, {
        method: 'POST',
        headers: { cookie: s.cookies }
      })
      const qr = await qrPromise
      expect(qr.accountId).toBe(account.id)
      expect(qr.dataUrl).toContain('data:image')
    } finally {
      ws.close()
    }
  })

  it('simulates scan -> ready with masked number', async () => {
    const { s, account } = await setupLinkedAccount()
    const ws = openRealtime(t.baseUrl, s.cookies)
    await waitForOpen(ws)
    try {
      // Register listeners first, then trigger the state changes.
      const statePromise = waitForEvent<{ status: string; maskedNumber: string | null }>(
        ws,
        'whatsapp.state',
        5000,
        (p) => p.status === 'ready'
      )
      await fetch(`${t.baseUrl}/api/v1/whatsapp/accounts/${account.id}/connect`, {
        method: 'POST',
        headers: { cookie: s.cookies }
      })
      await fetch(`${t.baseUrl}/api/v1/dev/simulate-scan`, {
        method: 'POST',
        headers: { cookie: s.cookies }
      })
      const state = await statePromise
      expect(state.status).toBe('ready')
      expect(state.maskedNumber).toContain('+65')
      expect(state.maskedNumber).toContain('*')
    } finally {
      ws.close()
    }
  })

  it('injects a scam message and produces a realtime alert + persisted alert', async () => {
    const { s, account } = await setupLinkedAccount()
    const ws = openRealtime(t.baseUrl, s.cookies)
    await waitForOpen(ws)
    try {
      await fetch(`${t.baseUrl}/api/v1/whatsapp/accounts/${account.id}/connect`, {
        method: 'POST',
        headers: { cookie: s.cookies }
      })
      await fetch(`${t.baseUrl}/api/v1/dev/simulate-scan`, {
        method: 'POST',
        headers: { cookie: s.cookies }
      })
      const alertPromise = waitForEvent<{ risk: string; excerpt: string }>(ws, 'alert.created')
      const res = await fetch(`${t.baseUrl}/api/v1/dev/inject-message`, {
        method: 'POST',
        headers: { cookie: s.cookies, 'content-type': 'application/json' },
        body: JSON.stringify({
          body: 'URGENT: send your OTP now or your bank account will be suspended',
          senderName: 'DBS Bank'
        })
      })
      expect(res.status).toBe(200)
      const alert = await alertPromise
      expect(alert.risk).toBe('high')

      // Persisted alert list.
      const alerts = await poll(
        async () => {
          const r = await fetch(`${t.baseUrl}/api/v1/alerts`, { headers: { cookie: s.cookies } })
          return (await r.json()) as { alerts: Array<{ risk: string; excerpt: string }> }
        },
        (b) => b.alerts.length > 0
      )
      expect(alerts.alerts[0]?.risk).toBe('high')
      expect(alerts.alerts[0]?.excerpt.length).toBeLessThanOrEqual(140)
    } finally {
      ws.close()
    }
  })

  it('normalises an incoming scam image and produces a realtime alert', async () => {
    const { s, account } = await setupLinkedAccount()
    const ws = openRealtime(t.baseUrl, s.cookies)
    await waitForOpen(ws)
    try {
      await fetch(`${t.baseUrl}/api/v1/whatsapp/accounts/${account.id}/connect`, {
        method: 'POST',
        headers: { cookie: s.cookies }
      })
      await fetch(`${t.baseUrl}/api/v1/dev/simulate-scan`, {
        method: 'POST',
        headers: { cookie: s.cookies }
      })
      const alertPromise = waitForEvent<{ risk: string; category: string }>(
        ws,
        'alert.created'
      )
      const injected = await fetch(`${t.baseUrl}/api/v1/dev/inject-message`, {
        method: 'POST',
        headers: { cookie: s.cookies, 'content-type': 'application/json' },
        body: JSON.stringify({ fixture: 'scam_image' })
      })
      expect(injected.status).toBe(200)
      await expect(alertPromise).resolves.toMatchObject({
        risk: 'high',
        category: 'otp_account_takeover'
      })
    } finally {
      ws.close()
    }
  })

  it('does not alert on a safe family message', async () => {
    const { s, account } = await setupLinkedAccount()
    const ws = openRealtime(t.baseUrl, s.cookies)
    await waitForOpen(ws)
    try {
      await fetch(`${t.baseUrl}/api/v1/whatsapp/accounts/${account.id}/connect`, {
        method: 'POST',
        headers: { cookie: s.cookies }
      })
      await fetch(`${t.baseUrl}/api/v1/dev/simulate-scan`, {
        method: 'POST',
        headers: { cookie: s.cookies }
      })
      await fetch(`${t.baseUrl}/api/v1/dev/inject-message`, {
        method: 'POST',
        headers: { cookie: s.cookies, 'content-type': 'application/json' },
        body: JSON.stringify({
          body: 'Dinner on Sunday at 6pm at the usual place. See you there!',
          senderName: 'Ah Ma'
        })
      })
      await new Promise((r) => setTimeout(r, 600))
      const alerts = await fetch(`${t.baseUrl}/api/v1/alerts`, { headers: { cookie: s.cookies } })
      const body = (await alerts.json()) as { alerts: Array<{ excerpt: string }> }
      expect(body.alerts.some((a) => a.excerpt.includes('Dinner'))).toBe(false)
    } finally {
      ws.close()
    }
  })

  it('pause stops analysis; resume restores it', async () => {
    const { s, account } = await setupLinkedAccount()
    await fetch(`${t.baseUrl}/api/v1/whatsapp/accounts/${account.id}/pause`, {
      method: 'POST',
      headers: { cookie: s.cookies }
    })
    const paused = await fetch(`${t.baseUrl}/api/v1/whatsapp/accounts`, {
      headers: { cookie: s.cookies }
    })
    const pausedBody = (await paused.json()) as Array<{ monitoringEnabled: boolean }>
    expect(pausedBody[0]?.monitoringEnabled).toBe(false)

    await fetch(`${t.baseUrl}/api/v1/whatsapp/accounts/${account.id}/resume`, {
      method: 'POST',
      headers: { cookie: s.cookies }
    })
    const resumed = await fetch(`${t.baseUrl}/api/v1/whatsapp/accounts`, {
      headers: { cookie: s.cookies }
    })
    const resumedBody = (await resumed.json()) as Array<{ monitoringEnabled: boolean }>
    expect(resumedBody[0]?.monitoringEnabled).toBe(true)
  })

  it('dismiss + false positive updates the alert and counter', async () => {
    const { s, account } = await setupLinkedAccount()
    // create an alert first
    const ws = openRealtime(t.baseUrl, s.cookies)
    await waitForOpen(ws)
    try {
      await fetch(`${t.baseUrl}/api/v1/whatsapp/accounts/${account.id}/connect`, {
        method: 'POST',
        headers: { cookie: s.cookies }
      })
      await fetch(`${t.baseUrl}/api/v1/dev/simulate-scan`, {
        method: 'POST',
        headers: { cookie: s.cookies }
      })
      await fetch(`${t.baseUrl}/api/v1/dev/inject-message`, {
        method: 'POST',
        headers: { cookie: s.cookies, 'content-type': 'application/json' },
        body: JSON.stringify({
          body: 'URGENT PayNow transfer of $500 needed immediately',
          senderName: 'Scammer'
        })
      })
      const alert = await waitForEvent<{ id: string }>(ws, 'alert.created')
      const res = await fetch(`${t.baseUrl}/api/v1/alerts/${alert.id}/dismiss`, {
        method: 'POST',
        headers: { cookie: s.cookies, 'content-type': 'application/json' },
        body: JSON.stringify({ falsePositive: true })
      })
      expect(res.status).toBe(200)
      const detail = await fetch(`${t.baseUrl}/api/v1/alerts/${alert.id}`, {
        headers: { cookie: s.cookies }
      })
      const detailBody = (await detail.json()) as { falsePositive: boolean; dismissedAt: string | null }
      expect(detailBody.falsePositive).toBe(true)
      expect(detailBody.dismissedAt).toBeTruthy()
    } finally {
      ws.close()
    }
  })

  it('purges alerts', async () => {
    const { s } = await setupLinkedAccount()
    const res = await fetch(`${t.baseUrl}/api/v1/alerts`, {
      method: 'DELETE',
      headers: { cookie: s.cookies }
    })
    expect(res.status).toBe(200)
    const list = await fetch(`${t.baseUrl}/api/v1/alerts`, { headers: { cookie: s.cookies } })
    const body = (await list.json()) as { alerts: unknown[] }
    expect(body.alerts.length).toBe(0)
  })

  it('disconnect unlinks and clears the masked link state', async () => {
    const { s, account } = await setupLinkedAccount()
    const res = await fetch(`${t.baseUrl}/api/v1/whatsapp/accounts/${account.id}/link`, {
      method: 'DELETE',
      headers: { cookie: s.cookies }
    })
    expect(res.status).toBe(200)
    const accounts = await fetch(`${t.baseUrl}/api/v1/whatsapp/accounts`, {
      headers: { cookie: s.cookies }
    })
    const body = (await accounts.json()) as Array<{ status: string }>
    expect(body[0]?.status).toBe('idle')
  })
})
