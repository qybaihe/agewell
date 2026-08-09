import { z } from 'zod'

/**
 * WhatsApp linked-device connection lifecycle.
 * Mirrors WhatsGuard's SessionStatus plus the API-level idle/paused states.
 */
export const WhatsAppConnectionStatusSchema = z.enum([
  'idle',
  'initializing',
  'qr',
  'connecting',
  'ready',
  'reconnecting',
  'disconnected',
  'auth_failure',
  'paused'
])
export type WhatsAppConnectionStatus = z.infer<typeof WhatsAppConnectionStatusSchema>

/** Public connection state for one linked account (never includes QR payload). */
export const WhatsAppStateSchema = z.object({
  accountId: z.string().uuid(),
  status: WhatsAppConnectionStatusSchema,
  maskedNumber: z.string().nullable().default(null),
  detail: z.string().nullable().default(null),
  updatedAt: z.string().datetime()
})
export type WhatsAppState = z.infer<typeof WhatsAppStateSchema>

/** Short-lived owner-only QR event; never persisted, never logged. */
export const QrEventSchema = z.object({
  accountId: z.string().uuid(),
  dataUrl: z.string(),
  expiresAt: z.string().datetime()
})
export type QrEvent = z.infer<typeof QrEventSchema>

/**
 * Normalised incoming WhatsApp message (adapted from WhatsGuard's IncomingMessage).
 * Full JIDs are never persisted or logged.
 */
export const IncomingMessageSchema = z.object({
  id: z.string().max(200),
  chatId: z.string().max(200),
  sender: z.string().max(200),
  senderPn: z.string().nullable().default(null),
  senderName: z.string().max(200).default(''),
  body: z.string().max(4000).default(''),
  type: z.string().max(50),
  timestamp: z.number(),
  hasMedia: z.boolean().default(false),
  fromMe: z.boolean().default(false),
  mediaMimeType: z.string().nullable().default(null),
  /** Normalized image as a data URL (memory only, never persisted/logged). */
  imageDataUrl: z.string().max(10_000_000).nullable().default(null)
})
export type IncomingMessage = z.infer<typeof IncomingMessageSchema>

/** Lightweight message kept in the rolling per-chat memory buffer. */
export const ChatMessageSchema = z.object({
  id: z.string().max(200),
  senderName: z.string().max(200).default(''),
  body: z.string().max(4000).default(''),
  fromMe: z.boolean().default(false),
  timestamp: z.number()
})
export type ChatMessage = z.infer<typeof ChatMessageSchema>
