import { describe, expect, it } from 'vitest'
import { buildIcs, parseCalendarDate } from './ics'

describe('calendar export', () => {
  it('creates valid CRLF-delimited UTC fields and escapes injected content', () => {
    const calendar = buildIcs({
      title: 'Clinic; follow-up\nATTENDEE:evil@example.test',
      start: new Date('2026-09-01T02:00:00.000Z'),
      location: 'Room 1, AMK',
      description: 'Bring card\\documents'
    })
    expect(calendar).toContain('DTSTART:20260901T020000Z\r\n')
    expect(calendar).toContain('SUMMARY:Clinic\\; follow-up\\nATTENDEE:evil@example.test')
    expect(calendar).toContain('LOCATION:Room 1\\, AMK')
    expect(calendar).toContain('DESCRIPTION:Bring card\\\\documents')
    expect(calendar.endsWith('\r\n')).toBe(true)
  })

  it('folds every UTF-8 content line to at most 75 octets', () => {
    const calendar = buildIcs({
      title: '复诊提醒'.repeat(30),
      start: new Date('2026-09-01T02:00:00.000Z')
    })
    for (const line of calendar.trimEnd().split('\r\n')) {
      expect(new TextEncoder().encode(line).byteLength).toBeLessThanOrEqual(75)
    }
  })

  it('only returns usable dates', () => {
    expect(parseCalendarDate(null)).toBeNull()
    expect(parseCalendarDate('not-a-date')).toBeNull()
    expect(parseCalendarDate('2026-09-01T10:00:00+08:00')?.toISOString()).toBe(
      '2026-09-01T02:00:00.000Z'
    )
  })
})
