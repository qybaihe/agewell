import { describe, expect, it, vi } from 'vitest'
import { MockProvider } from '@kakisteps/agent-core'
import type { IncomingMessage, MessageAnalysisInput } from '@kakisteps/domain'
import { createSession, giveConsent, poll, startTestApp } from './helpers.js'

function message(id: string, body: string, chatId = 'shared-chat'): IncomingMessage {
  return {
    id,
    chatId,
    sender: '6591112222@s.whatsapp.net',
    senderPn: '6591112222',
    senderName: 'Contact',
    body,
    type: 'chat',
    timestamp: Date.now(),
    hasMedia: false,
    fromMe: false,
    mediaMimeType: null,
    imageDataUrl: null
  }
}

describe('account-scoped message state', () => {
  it('isolates context, de-duplication, and false-positive counters per account', async () => {
    const provider = new MockProvider()
    const inputs: MessageAnalysisInput[] = []
    const original = provider.analyseWhatsAppMessage.bind(provider)
    vi.spyOn(provider, 'analyseWhatsAppMessage').mockImplementation(async (input) => {
      inputs.push(input)
      if (input.body.includes('parcel fee')) {
        return {
          risk: 'medium',
          category: 'parcel_delivery',
          trigger: 'parcel fee',
          plainReason: 'The message asks for an unexpected delivery fee.',
          recommendedAction: 'Check the delivery in the official app.',
          evidence: ['parcel fee'],
          confidence: 0.8
        }
      }
      return await original(input)
    })

    const app = await startTestApp({}, { provider })
    try {
      const owners = await Promise.all([
        createSession(app.baseUrl),
        createSession(app.baseUrl)
      ])
      for (const owner of owners) await giveConsent(app.baseUrl, owner.cookies)

      const accountIds: string[] = []
      for (const [index, owner] of owners.entries()) {
        const response = await fetch(`${app.baseUrl}/api/v1/whatsapp/accounts`, {
          method: 'POST',
          headers: { cookie: owner.cookies, 'content-type': 'application/json' },
          body: JSON.stringify({ label: `Owner ${index + 1}` })
        })
        accountIds.push(((await response.json()) as { id: string }).id)
      }
      const [accountA, accountB] = accountIds as [string, string]
      const [ownerA, ownerB] = owners

      app.services.pipelines.message.handleIncoming(
        ownerA.ownerId,
        accountA,
        message('prior-a', 'Dinner tomorrow at 6pm')
      )
      await poll(async () => inputs.length, (count) => count >= 1)

      // The same message id and chat id in another account is still analysed,
      // and its context must not contain Owner A's prior turn.
      app.services.pipelines.message.handleIncoming(
        ownerA.ownerId,
        accountA,
        message('same-id', 'Send your OTP immediately')
      )
      app.services.pipelines.message.handleIncoming(
        ownerB.ownerId,
        accountB,
        message('same-id', 'Send your OTP immediately')
      )
      await poll(
        async () => ({
          a: app.db.listAlerts(accountA, 20).length,
          b: app.db.listAlerts(accountB, 20).length
        }),
        (counts) => counts.a === 1 && counts.b === 1
      )
      const ownerBInput = inputs.filter((input) => input.body.includes('OTP')).at(-1)
      expect(ownerBInput?.context).toEqual([])

      for (let index = 0; index < 3; index++) {
        app.services.pipelines.message.recordFalsePositive(
          accountA,
          'parcel_delivery',
          true
        )
      }
      app.services.pipelines.message.handleIncoming(
        ownerA.ownerId,
        accountA,
        message('parcel-a', 'Please pay a parcel fee today', 'parcel-chat')
      )
      app.services.pipelines.message.handleIncoming(
        ownerB.ownerId,
        accountB,
        message('parcel-b', 'Please pay a parcel fee today', 'parcel-chat')
      )
      const finalCounts = await poll(
        async () => ({
          inputs: inputs.length,
          a: app.db.listAlerts(accountA, 20).length,
          b: app.db.listAlerts(accountB, 20).length
        }),
        (counts) => counts.inputs >= 5 && counts.a === 1 && counts.b === 2
      )
      expect(finalCounts.a).toBe(1)
      expect(finalCounts.b).toBe(2)
    } finally {
      await app.close()
    }
  })
})
