import { pino } from 'pino'

/**
 * Pino logger with strict redaction. Full message bodies, QR payloads,
 * credentials, API keys, cookies, base64 images, and complete JIDs/numbers
 * must never reach the logs.
 */
export const logger = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  redact: {
    paths: [
      'req.headers.cookie',
      'req.headers.authorization',
      '*.qr',
      '*.dataUrl',
      '*.imageDataUrl',
      '*.dataBase64',
      '*.media',
      '*.body',
      '*.excerpt',
      '*.token',
      '*.apiKey',
      '*.secret',
      '*.password',
      '*.key',
      '*.creds',
      '*.sender',
      '*.chatId',
      '*.jid',
      '*.number'
    ],
    censor: '[redacted]'
  },
  serializers: {
    req(req) {
      return {
        method: req.method,
        url: req.url,
        hostname: req.hostname,
        remoteAddress: req.ip
      }
    },
    res(res) {
      return { statusCode: res.statusCode }
    }
  }
})

/** Create a child logger with a bounded correlation context. */
export function childLogger(scope: string, ctx: Record<string, string | number | boolean> = {}) {
  return logger.child({ scope, ...ctx })
}
