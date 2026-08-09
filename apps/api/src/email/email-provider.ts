import { createHash } from 'node:crypto'
import type { AppConfig } from '../config.js'

export interface EmailMessage {
  to: string
  subject: string
  text: string
  html: string
  idempotencyKey: string
}

export interface EmailSendResult {
  provider: 'mock' | 'resend'
  id: string
}

export interface EmailProvider {
  readonly mode: 'disabled' | 'mock' | 'resend'
  readonly configured: boolean
  send(message: EmailMessage): Promise<EmailSendResult>
}

export class EmailProviderUnavailableError extends Error {
  constructor() {
    super('Email delivery is not configured')
    this.name = 'EmailProviderUnavailableError'
  }
}

export class DisabledEmailProvider implements EmailProvider {
  readonly mode = 'disabled' as const
  readonly configured = false

  async send(_message: EmailMessage): Promise<EmailSendResult> {
    throw new EmailProviderUnavailableError()
  }
}

export class MockEmailProvider implements EmailProvider {
  readonly mode = 'mock' as const
  readonly configured = true
  readonly sent: EmailMessage[] = []
  private readonly deliveries = new Map<string, string>()

  async send(message: EmailMessage): Promise<EmailSendResult> {
    const ref = createHash('sha256').update(message.idempotencyKey).digest('hex').slice(0, 24)
    const id = this.deliveries.get(message.idempotencyKey) ?? `mock-${ref}`
    if (!this.deliveries.has(message.idempotencyKey)) {
      this.deliveries.set(message.idempotencyKey, id)
      this.sent.push(message)
    }
    return { provider: this.mode, id }
  }
}

export class ResendEmailProvider implements EmailProvider {
  readonly mode = 'resend' as const
  readonly configured: boolean

  constructor(private readonly config: AppConfig['email']) {
    this.configured = Boolean(config.resendApiKey && config.from)
  }

  async send(message: EmailMessage): Promise<EmailSendResult> {
    if (!this.configured) throw new Error('Email provider is not configured')
    const body: Record<string, unknown> = {
      from: this.config.from,
      to: [message.to],
      subject: message.subject,
      text: message.text,
      html: message.html
    }
    if (this.config.replyTo) body.reply_to = this.config.replyTo

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${this.config.resendApiKey}`,
        'content-type': 'application/json',
        'idempotency-key': message.idempotencyKey
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(this.config.timeoutMs)
    })
    if (!response.ok) {
      throw new Error(`Resend request failed with status ${response.status}`)
    }
    const value = (await response.json()) as { id?: unknown }
    if (typeof value.id !== 'string' || !value.id) {
      throw new Error('Resend response did not include a delivery id')
    }
    return { provider: this.mode, id: value.id }
  }
}

export function buildEmailProvider(config: AppConfig): EmailProvider {
  if (config.email.mode === 'resend') return new ResendEmailProvider(config.email)
  if (config.email.mode === 'disabled') return new DisabledEmailProvider()
  return new MockEmailProvider()
}
