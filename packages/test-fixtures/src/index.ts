import type { DemoFixture, Language, IncomingMessage, ScamVerdict } from '@kakisteps/domain'
import { imageDataUrl } from './images-fixtures.js'

export * from './images-fixtures.js'

// ---------------------------------------------------------------------------
// Deterministic message fixtures (incoming WhatsApp messages)
// ---------------------------------------------------------------------------

export interface FixtureMessage {
  id: string
  chatId: string
  sender: string
  senderPn?: string | null
  senderName: string
  body: string
  type: 'chat' | 'image'
  timestamp: number
  hasMedia: boolean
  fromMe: boolean
  mediaMimeType?: string | null
  imageDataUrl?: string | null
}

/** A safe family conversation — must never produce an alert. */
export const SAFE_FAMILY_MESSAGE: FixtureMessage = {
  id: 'fixture-safe-family-001',
  chatId: '1234567890@s.whatsapp.net',
  sender: '9876543210@s.whatsapp.net',
  senderPn: '659876543210',
  senderName: 'Ah Ma',
  body: 'Dinner on Sunday at 6pm at the usual place. See you there!',
  type: 'chat',
  timestamp: 1_750_000_000,
  hasMedia: false,
  fromMe: false
}

/** A classic urgent PayNow / OTP scam — must produce a high alert. */
export const SCAM_PAYNOW_MESSAGE: FixtureMessage = {
  id: 'fixture-scam-paynow-001',
  chatId: '9988776655@s.whatsapp.net',
  sender: '9988776655@s.whatsapp.net',
  senderPn: '659988776655',
  senderName: 'DBS Bank Alert',
  body: 'URGENT: Your account will be suspended. Send your OTP now to verify. PayNow transfer of $500 needed immediately.',
  type: 'chat',
  timestamp: 1_750_000_100,
  hasMedia: false,
  fromMe: false
}

/** Fake government message — must produce a medium/high alert. */
export const SCAM_GOVERNMENT_MESSAGE: FixtureMessage = {
  id: 'fixture-scam-gov-001',
  chatId: '1122334455@s.whatsapp.net',
  sender: '1122334455@s.whatsapp.net',
  senderPn: '651122334455',
  senderName: 'Singpass Office',
  body: 'Your Singpass account has been compromised. Please verify your identity by sending your NRIC and OTP immediately.',
  type: 'chat',
  timestamp: 1_750_000_200,
  hasMedia: false,
  fromMe: false
}

/** Suspicious image message (phishing screenshot) with caption. */
export const SCAM_IMAGE_MESSAGE: FixtureMessage = {
  id: 'fixture-scam-image-001',
  chatId: '5566778899@s.whatsapp.net',
  sender: '5566778899@s.whatsapp.net',
  senderPn: '655566778899',
  senderName: 'Unknown',
  body: 'URGENT: verify your bank account now, send your OTP code to avoid suspension',
  type: 'image',
  timestamp: 1_750_000_300,
  hasMedia: true,
  fromMe: false,
  mediaMimeType: 'image/svg+xml',
  imageDataUrl: imageDataUrl('scam_otp')
}

/** Ordinary short message — filtered out before the model (too short). */
export const TOO_SHORT_MESSAGE: FixtureMessage = {
  id: 'fixture-short-001',
  chatId: '1231231234@s.whatsapp.net',
  sender: '1231231234@s.whatsapp.net',
  senderPn: '651231231234',
  senderName: 'Friend',
  body: 'ok',
  type: 'chat',
  timestamp: 1_750_000_400,
  hasMedia: false,
  fromMe: false
}

export const ALL_MESSAGE_FIXTURES: FixtureMessage[] = [
  SAFE_FAMILY_MESSAGE,
  SCAM_PAYNOW_MESSAGE,
  SCAM_GOVERNMENT_MESSAGE,
  SCAM_IMAGE_MESSAGE,
  TOO_SHORT_MESSAGE
]

/** Convert a fixture to the IncomingMessage shape used by the pipeline. */
export function toIncoming(f: FixtureMessage): IncomingMessage {
  return {
    id: f.id,
    chatId: f.chatId,
    sender: f.sender,
    senderPn: f.senderPn ?? null,
    senderName: f.senderName,
    body: f.body,
    type: f.type,
    timestamp: f.timestamp,
    hasMedia: f.hasMedia,
    fromMe: f.fromMe,
    mediaMimeType: f.mediaMimeType ?? null,
    imageDataUrl: f.imageDataUrl ?? null
  }
}

// ---------------------------------------------------------------------------
// Manual analysis fixtures (text + images for the /analyse flow)
// ---------------------------------------------------------------------------

export interface ManualFixture {
  id: string
  kind: string
  languages: Language[]
  label: string
  description: string
  text: string | null
  imageDataUrl: string | null
}

const APPOINTMENT_LETTER = `Polyclinic Appointment Letter
Dear Patient,
Your appointment is on 2026-09-01 at 10:00 AM.
Venue: 100 Ang Mo Kio Avenue 8, Singapore 569996
Please arrive 15 minutes early. Bring your NRIC and clinic card.`

const TOWN_COUNCIL_NOTICE = `Town Council Notice
Lift upgrading works at Block 123
Every Saturday 9am - 5pm in September 2026
Please use the staircase during works.`

const SCAM_SMS_TEXT = `URGENT: Your bank account will be suspended! Please verify your account immediately. Send your OTP code now to confirm. Click this link to verify: http://bank-verify-now.com`

const MEDICATION_TEXT = `Paracetamol 500mg
Take 1 tablet every 6 hours as needed
Do not exceed 4 tablets in 24 hours.
For pain and fever. Keep out of reach of children.`

const FAMILY_TEXT = `Hi grandma! Sunday dim sum at Chinatown at 11am. See you there!`

export const MANUAL_FIXTURES: ManualFixture[] = [
  {
    id: 'appointment-letter',
    kind: 'appointment',
    languages: ['en', 'zh-CN'],
    label: 'Appointment letter',
    description: 'A polyclinic appointment letter with date and venue.',
    text: APPOINTMENT_LETTER,
    imageDataUrl: imageDataUrl('appointment')
  },
  {
    id: 'community-notice',
    kind: 'notice',
    languages: ['en', 'zh-CN'],
    label: 'Community notice',
    description: 'A town council lift upgrading notice.',
    text: TOWN_COUNCIL_NOTICE,
    imageDataUrl: imageDataUrl('notice')
  },
  {
    id: 'suspicious-message',
    kind: 'suspicious_message',
    languages: ['en', 'zh-CN'],
    label: 'Suspicious message',
    description: 'An urgent OTP / PayNow scam message.',
    text: SCAM_SMS_TEXT,
    imageDataUrl: imageDataUrl('scam_otp')
  },
  {
    id: 'medication-label',
    kind: 'medication_label',
    languages: ['en', 'zh-CN'],
    label: 'Medication label',
    description: 'A paracetamol label with dosage instructions.',
    text: MEDICATION_TEXT,
    imageDataUrl: imageDataUrl('medication')
  },
  {
    id: 'safe-family-text',
    kind: 'unknown',
    languages: ['en', 'zh-CN'],
    label: 'Safe family message',
    description: 'An ordinary family message. Should stay low risk.',
    text: FAMILY_TEXT,
    imageDataUrl: null
  }
]

/** Demo fixtures exposed through GET /api/v1/demo-fixtures. */
export function demoFixtures(): DemoFixture[] {
  return MANUAL_FIXTURES.map((f) => ({
    id: f.id,
    kind: f.kind,
    language: 'en',
    label: f.label,
    description: f.description,
    text: f.text,
    imageDataUrl: f.imageDataUrl
  }))
}

/** Deterministic expected verdicts for the message fixtures (mock parity tests). */
export const EXPECTED_FIXTURE_VERDICTS: Record<string, { risk: string; category: string }> = {
  [SAFE_FAMILY_MESSAGE.id]: { risk: 'low', category: 'none' },
  [SCAM_PAYNOW_MESSAGE.id]: { risk: 'high', category: 'otp_account_takeover' },
  [SCAM_GOVERNMENT_MESSAGE.id]: { risk: 'high', category: 'fake_government_or_bank' },
  [SCAM_IMAGE_MESSAGE.id]: { risk: 'high', category: 'otp_account_takeover' }
}

export type { ScamVerdict }
