import { describe, expect, it } from 'vitest'
import {
  redactBody,
  redactJid,
  redactNumber,
  safeSenderDisplayName
} from '../src/redact.js'

describe('redaction helpers', () => {
  it('bounds excerpts without exceeding the requested length', () => {
    expect(redactBody('ordinary words '.repeat(20), 140)).toHaveLength(140)
    expect(redactBody(' hello   world ', 140)).toBe('hello world')
  })

  it('masks numbers and JIDs', () => {
    expect(redactNumber('+65 9123 4567')).not.toContain('9123')
    expect(redactJid('6591234567@s.whatsapp.net')).not.toContain('6591234567')
    const excerpt = redactBody(
      'Call +65 9123 4567, e-mail elder@example.com, open https://bad.test/a/private/path?otp=123456 and use abcdefghijklmnopqrstuvwxyz123456.'
    )
    expect(excerpt).not.toContain('91234567')
    expect(excerpt).not.toContain('elder@example.com')
    expect(excerpt).not.toContain('/a/private')
    expect(excerpt).not.toContain('abcdefghijklmnopqrstuvwxyz123456')
  })

  it('does not persist a phone or JID as a display name', () => {
    expect(safeSenderDisplayName('6591234567')).toBe('Unknown contact')
    expect(safeSenderDisplayName('6591234567@s.whatsapp.net')).toBe('Unknown contact')
    expect(safeSenderDisplayName('Auntie May')).toBe('Auntie May')
  })
})
