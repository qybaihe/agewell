import { describe, expect, it } from 'vitest'
import type { FakeWhatsAppClient } from '../src/whatsapp/fake-whatsapp-client.js'
import { createSession, giveConsent, poll, startTestApp } from './helpers.js'

async function account(app: Awaited<ReturnType<typeof startTestApp>>, label: string) {
  const owner = await createSession(app.baseUrl)
  await giveConsent(app.baseUrl, owner.cookies)
  const response = await fetch(`${app.baseUrl}/api/v1/whatsapp/accounts`, {
    method: 'POST',
    headers: { cookie: owner.cookies, 'content-type': 'application/json' },
    body: JSON.stringify({ label })
  })
  return { owner, row: (await response.json()) as { id: string; label: string } }
}

describe('WhatsApp lifecycle state machine', () => {
  it('prevents duplicate sockets and keeps pause/resume truthful', async () => {
    const app = await startTestApp()
    try {
      const setup = await account(app, 'Guard')
      await Promise.all([
        app.services.sessionManager.startAccount(
          setup.owner.ownerId,
          setup.row.id,
          setup.row.label
        ),
        app.services.sessionManager.startAccount(
          setup.owner.ownerId,
          setup.row.id,
          setup.row.label
        )
      ])
      const firstClient = app.services.sessionManager.getClient(setup.row.id)
      expect(firstClient).toBeTruthy()
      await app.services.sessionManager.startAccount(
        setup.owner.ownerId,
        setup.row.id,
        setup.row.label
      )
      expect(app.services.sessionManager.getClient(setup.row.id)).toBe(firstClient)

      await app.services.sessionManager.pauseAccount(setup.owner.ownerId, setup.row.id)
      expect(app.db.getAccount(setup.row.id)?.status).toBe('paused')
      await app.services.sessionManager.resumeAccount(setup.owner.ownerId, setup.row.id)
      // The fake socket is still showing a QR; resume must not claim ready.
      expect(app.db.getAccount(setup.row.id)?.status).toBe('qr')
    } finally {
      await app.close()
    }
  })

  it('persists reconnect, auth failure, and paused transport states', async () => {
    const app = await startTestApp()
    try {
      const setup = await account(app, 'States')
      await app.services.sessionManager.startAccount(
        setup.owner.ownerId,
        setup.row.id,
        setup.row.label
      )
      const client = app.services.sessionManager.getClient(setup.row.id) as FakeWhatsAppClient
      await client.simulateScan()
      await poll(
        async () => app.db.getAccount(setup.row.id)?.status,
        (status) => status === 'ready'
      )

      await app.services.sessionManager.pauseAccount(setup.owner.ownerId, setup.row.id)
      client.simulateReconnect()
      await poll(
        async () => app.db.getAccount(setup.row.id)?.status,
        (status) => status === 'paused'
      )

      client.simulateAuthFailure()
      await poll(
        async () => app.db.getAccount(setup.row.id)?.status,
        (status) => status === 'auth_failure'
      )
      await app.services.sessionManager.resumeAccount(setup.owner.ownerId, setup.row.id)
      expect(app.db.getAccount(setup.row.id)?.status).toBe('auth_failure')
    } finally {
      await app.close()
    }
  })

  it('restores only accounts with auth state after graceful shutdown', async () => {
    const app = await startTestApp()
    try {
      const linked = await account(app, 'Linked')
      const idle = await account(app, 'Never scanned')
      await app.services.sessionManager.startAccount(
        linked.owner.ownerId,
        linked.row.id,
        linked.row.label
      )
      const client = app.services.sessionManager.getClient(linked.row.id) as FakeWhatsAppClient
      await client.simulateScan()
      await poll(
        async () => app.db.getAccount(linked.row.id)?.status,
        (status) => status === 'ready'
      )

      await app.services.sessionManager.shutdownAll()
      expect(app.db.getAccount(linked.row.id)?.status).toBe('ready')
      await app.services.sessionManager.restoreAll()
      expect(app.services.sessionManager.getRuntime(linked.row.id)).toBeTruthy()
      expect(app.services.sessionManager.getRuntime(idle.row.id)).toBeUndefined()
      expect(app.db.getAccount(idle.row.id)?.status).toBe('idle')

      await app.services.sessionManager.disconnectAccount(linked.row.id)
      await app.services.sessionManager.shutdownAll()
      await app.services.sessionManager.restoreAll()
      expect(app.services.sessionManager.getRuntime(linked.row.id)).toBeUndefined()
      expect(app.db.getAccount(linked.row.id)?.masked_phone_number).toBeNull()
    } finally {
      await app.close()
    }
  })

  it('replaces terminal clients and requires a fresh QR after auth failure', async () => {
    const app = await startTestApp()
    try {
      const setup = await account(app, 'Retry')
      await app.services.sessionManager.startAccount(
        setup.owner.ownerId,
        setup.row.id,
        setup.row.label
      )
      const first = app.services.sessionManager.getClient(setup.row.id) as FakeWhatsAppClient
      await first.simulateScan()
      await poll(
        async () => app.db.getAccount(setup.row.id)?.status,
        (status) => status === 'ready'
      )
      first.simulateAuthFailure()
      await poll(
        async () => app.db.getAccount(setup.row.id)?.status,
        (status) => status === 'auth_failure'
      )

      await app.services.sessionManager.startAccount(
        setup.owner.ownerId,
        setup.row.id,
        setup.row.label
      )
      const replacement = app.services.sessionManager.getClient(
        setup.row.id
      ) as FakeWhatsAppClient
      expect(replacement).not.toBe(first)
      expect(replacement.getState().status).toBe('qr')
      expect(app.db.getAccount(setup.row.id)?.masked_phone_number).toBeNull()

      await replacement.simulateScan()
      await poll(
        async () => app.db.getAccount(setup.row.id)?.status,
        (status) => status === 'ready'
      )
      replacement.simulateDisconnected()
      await poll(
        async () => app.db.getAccount(setup.row.id)?.status,
        (status) => status === 'disconnected'
      )
      await app.services.sessionManager.startAccount(
        setup.owner.ownerId,
        setup.row.id,
        setup.row.label
      )
      expect(app.services.sessionManager.getClient(setup.row.id)).not.toBe(replacement)
      expect(app.services.sessionManager.getClient(setup.row.id)?.getState().status).toBe('ready')
    } finally {
      await app.close()
    }
  })

  it('wipes expired owners instead of restoring their linked devices', async () => {
    const app = await startTestApp()
    try {
      const setup = await account(app, 'Expired')
      await app.services.sessionManager.startAccount(
        setup.owner.ownerId,
        setup.row.id,
        setup.row.label
      )
      const client = app.services.sessionManager.getClient(setup.row.id) as FakeWhatsAppClient
      await client.simulateScan()
      await poll(
        async () => app.db.getAccount(setup.row.id)?.status,
        (status) => status === 'ready'
      )
      await app.services.sessionManager.shutdownAll()
      app.db.raw
        .prepare('UPDATE owner_sessions SET expires_at = ? WHERE id = ?')
        .run('2000-01-01T00:00:00.000Z', setup.owner.ownerId)

      await expect(app.services.sessionManager.expireOwners()).resolves.toBe(1)
      expect(app.db.getOwnerSession(setup.owner.ownerId)).toBeUndefined()
      expect(app.db.getAccount(setup.row.id)).toBeUndefined()
      await app.services.sessionManager.restoreAll()
      expect(app.services.sessionManager.getRuntime(setup.row.id)).toBeUndefined()
    } finally {
      await app.close()
    }
  })
})
