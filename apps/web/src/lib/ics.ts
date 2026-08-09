/**
 * Generate a minimal .ics calendar file from a validated date/time/location and
 * trigger a download. Returns false when the input cannot be parsed into a
 * usable event (we never fabricate a date).
 */
export function downloadIcs(input: {
  title: string
  deadlineIso: string
  location?: string | null
  description?: string
}): boolean {
  const start = new Date(input.deadlineIso)
  if (Number.isNaN(start.getTime())) return false
  // Default 1-hour duration when only a start time is known.
  const end = new Date(start.getTime() + 60 * 60 * 1000)

  const fmt = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}/, '')

  const esc = (s: string) =>
    s.replace(/\\/g, '\\\\').replace(/,/g, '\\,').replace(/;/g, '\\;').replace(/\n/g, '\\n')

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//KakiSteps SG//Reminder//EN',
    'BEGIN:VEVENT',
    `UID:${crypto.randomUUID()}@kakisteps`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${esc(input.title)}`,
    input.location ? `LOCATION:${esc(input.location)}` : '',
    input.description ? `DESCRIPTION:${esc(input.description)}` : '',
    'END:VEVENT',
    'END:VCALENDAR'
  ].filter(Boolean)

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'kakisteps-reminder.ics'
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
  return true
}
