import { z } from 'zod'
import { WhatsAppStateSchema, QrEventSchema } from './whatsapp.js'
import { AlertSchema } from './alert.js'

/**
 * WebSocket server events on /api/v1/realtime.
 * The client never receives raw Baileys objects, credentials, or full JIDs.
 */
export const RealtimeEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('whatsapp.state'), payload: WhatsAppStateSchema }),
  z.object({ type: z.literal('whatsapp.qr'), payload: QrEventSchema }),
  z.object({
    type: z.literal('analysis.started'),
    payload: z.object({ accountId: z.string().uuid(), messageRef: z.string() })
  }),
  z.object({
    type: z.literal('analysis.completed'),
    payload: z.object({
      accountId: z.string().uuid(),
      messageRef: z.string(),
      surfaced: z.boolean()
    })
  }),
  z.object({
    type: z.literal('analysis.failed'),
    payload: z.object({
      accountId: z.string().uuid(),
      messageRef: z.string(),
      retryable: z.boolean()
    })
  }),
  z.object({ type: z.literal('alert.created'), payload: AlertSchema }),
  z.object({
    type: z.literal('system.health'),
    payload: z.object({ model: z.string(), whatsapp: z.string() })
  })
])
export type RealtimeEvent = z.infer<typeof RealtimeEventSchema>
