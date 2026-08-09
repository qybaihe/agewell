import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { BaileysWhatsAppClient } from '../src/whatsapp/baileys-whatsapp-client.js'
import { FakeWhatsAppClient } from '../src/whatsapp/fake-whatsapp-client.js'

describe('strictly passive WhatsApp interface', () => {
  it('exposes lifecycle and receive hooks but no outbound methods', () => {
    const names = [
      ...Object.getOwnPropertyNames(BaileysWhatsAppClient.prototype),
      ...Object.getOwnPropertyNames(FakeWhatsAppClient.prototype)
    ]
    const forbidden = new Set([
      'send',
      'sendmessage',
      'reply',
      'react',
      'markread',
      'readmessages',
      'presence',
      'sendpresenceupdate',
      'forward',
      'relaymessage'
    ])
    for (const name of names) {
      expect(forbidden.has(name.toLowerCase())).toBe(false)
    }
  })

  it('contains no Baileys outbound call sites in production source', () => {
    const source = readFileSync(
      fileURLToPath(new URL('../src/whatsapp/baileys-whatsapp-client.ts', import.meta.url)),
      'utf8'
    )
    expect(source).not.toMatch(/\.sendMessage\s*\(/)
    expect(source).not.toMatch(/\.readMessages\s*\(/)
    expect(source).not.toMatch(/\.sendPresenceUpdate\s*\(/)
    expect(source).not.toMatch(/\.relayMessage\s*\(/)
  })
})
