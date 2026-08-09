// Adapted from shakehandco/WhatsGuard at
// cc2eb89ced7ab4e813417548b3760730bb5e77c1.
// Copyright 2026 ShakeHand. Modified for KakiSteps SG.
// Licensed under the Apache License, Version 2.0.

import { describe, expect, it } from 'vitest'
import {
  isSafeListed,
  isSafeListedSender,
  maskNumber,
  normalizeNumber,
  normalizeTrustedNumber
} from '../src/numbers.js'

describe('normalizeNumber', () => {
  it('strips everything but digits', () => {
    expect(normalizeNumber('+65 9123 4567')).toBe('6591234567')
    expect(normalizeNumber('12345678900@c.us')).toBe('12345678900')
    expect(normalizeNumber('(65) 8123-4567')).toBe('6581234567')
  })

  it('handles empty input', () => {
    expect(normalizeNumber('')).toBe('')
    expect(normalizeNumber('abc')).toBe('')
  })
})

describe('isSafeListed', () => {
  it('matches trailing digits with different formatting', () => {
    expect(isSafeListed('+1 (234) 567-8900', ['12345678900'])).toBe(true)
    expect(isSafeListed('12345678900@c.us', ['+1 234 567 8900'])).toBe(true)
  })

  it('does not match unrelated numbers', () => {
    expect(isSafeListed('+659876543210', ['6591234567'])).toBe(false)
  })

  it('never trusts a short suffix', () => {
    expect(isSafeListed('+6591234567', ['4567'])).toBe(false)
    expect(isSafeListed('+6591234567', ['1234567'])).toBe(false)
  })

  it('handles empty safe-list entries', () => {
    expect(isSafeListed('6591234567', ['', '  '])).toBe(false)
  })
})

describe('normalizeTrustedNumber', () => {
  it('accepts E.164 and explicit Singapore country codes', () => {
    expect(normalizeTrustedNumber('+65 9123 4567')).toBe('6591234567')
    expect(normalizeTrustedNumber('6591234567')).toBe('6591234567')
  })

  it('rejects missing country codes, short values and invalid characters', () => {
    expect(normalizeTrustedNumber('91234567')).toBeNull()
    expect(normalizeTrustedNumber('+123')).toBeNull()
    expect(normalizeTrustedNumber('+01234567')).toBeNull()
    expect(normalizeTrustedNumber('+65 abc 4567')).toBeNull()
  })
})

describe('isSafeListedSender', () => {
  it('matches sender or resolved phone number', () => {
    expect(isSafeListedSender('1234567890@s.whatsapp.net', null, ['1234567890'])).toBe(true)
    expect(isSafeListedSender('opaque@lid', '659876543210', ['659876543210'])).toBe(true)
    expect(isSafeListedSender('opaque@lid', null, ['659876543210'])).toBe(false)
  })
})

describe('maskNumber', () => {
  it('masks the middle digits', () => {
    expect(maskNumber('+6591234567')).toMatch(/^\+65/)
    expect(maskNumber('+6591234567')).toContain('*')
    expect(maskNumber('+6591234567')).toMatch(/4567$/)
    expect(maskNumber('+6591234567')).not.toContain('9123')
  })

  it('never leaks the full number', () => {
    const masked = maskNumber('+659876543210')
    expect(masked).not.toContain('98765')
  })
})
