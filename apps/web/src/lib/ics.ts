function escapeIcs(value: string): string {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,')
    .replace(/\r\n|\r|\n/g, '\\n')
}

function utcStamp(value: Date): string {
  return value
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z')
}

function foldLine(line: string): string {
  const encoder = new TextEncoder()
  if (encoder.encode(line).byteLength <= 75) return line
  const chunks: string[] = []
  let chunk = ''
  let bytes = 0
  for (const character of line) {
    const characterBytes = encoder.encode(character).byteLength
    // Continuation lines begin with one folding-space octet.
    const limit = chunks.length === 0 ? 75 : 74
    if (chunk && bytes + characterBytes > limit) {
      chunks.push(chunk)
      chunk = character
      bytes = characterBytes
    } else {
      chunk += character
      bytes += characterBytes
    }
  }
  if (chunk) chunks.push(chunk)
  return chunks.join('\r\n ')
}

export interface CalendarEventInput {
  title: string
  start: Date
  end?: Date
  location?: string | null
  description?: string
}

export function buildIcs(input: CalendarEventInput): string {
  if (Number.isNaN(input.start.getTime())) throw new Error('Invalid calendar start date')
  const end = input.end ?? new Date(input.start.getTime() + 60 * 60 * 1000)
  const uid = `kakisteps-${input.start.getTime()}@kakisteps.sg`
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//KakiSteps SG//Safe Reminder//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${utcStamp(new Date())}`,
    `DTSTART:${utcStamp(input.start)}`,
    `DTEND:${utcStamp(end)}`,
    `SUMMARY:${escapeIcs(input.title)}`,
    input.location ? `LOCATION:${escapeIcs(input.location)}` : null,
    input.description ? `DESCRIPTION:${escapeIcs(input.description)}` : null,
    'END:VEVENT',
    'END:VCALENDAR'
  ].filter((line): line is string => line !== null)
  return `${lines.map(foldLine).join('\r\n')}\r\n`
}

export function parseCalendarDate(value: string | null): Date | null {
  if (!value) return null
  const direct = new Date(value)
  if (!Number.isNaN(direct.getTime())) return direct
  return null
}

export function downloadIcs(content: string, fileName = 'kakisteps-reminder.ics'): void {
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}
