import type { FastifyReply, FastifyRequest } from 'fastify'
import { createHmac } from 'node:crypto'
import type { DatabaseService } from '../db/database.js'
import { OwnerSessionService } from './owner-session-service.js'

export const SESSION_COOKIE = 'kakisteps_session'
const SESSION_COOKIE_MAX_AGE = 72 * 3600

/**
 * Cookie-based owner resolution for REST + WebSocket.
 * All routes and the realtime hub resolve the owner from this cookie and check
 * ownership on every resource access.
 */
export class CookieAuth {
  constructor(
    private readonly db: DatabaseService,
    private readonly sessions: OwnerSessionService,
    private readonly cookieSecret: string,
    private readonly cookieSecure: boolean
  ) {}

  /** Signed cookie value: base64url(token).base64url(hmac). */
  private sign(rawToken: string): string {
    const sig = createHmac('sha256', this.cookieSecret).update(rawToken).digest('base64url')
    return `${Buffer.from(rawToken).toString('base64url')}.${sig}`
  }

  private verify(signed: string): string | null {
    const dot = signed.lastIndexOf('.')
    if (dot <= 0) return null
    const tokenPart = signed.slice(0, dot)
    const sigPart = signed.slice(dot + 1)
    let rawToken: string
    try {
      rawToken = Buffer.from(tokenPart, 'base64url').toString('utf8')
    } catch {
      return null
    }
    const expected = createHmac('sha256', this.cookieSecret).update(rawToken).digest('base64url')
    if (sigPart.length !== expected.length) return null
    const a = Buffer.from(sigPart)
    const b = Buffer.from(expected)
    let diff = 0
    for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!
    return diff === 0 ? rawToken : null
  }

  /**
   * Resolve the owner session id from the request cookie, or null.
   * Sliding expiration is renewed on activity.
   */
  resolveOwner(request: FastifyRequest | { headers: Record<string, string | string[] | undefined> }): string | null {
    const header = request.headers.cookie
    if (typeof header !== 'string' || !header) return null
    const match = header
      .split(';')
      .map((s) => s.trim())
      .find((c) => c.startsWith(`${SESSION_COOKIE}=`))
    if (!match) return null
    const signed = match.slice(SESSION_COOKIE.length + 1)
    const rawToken = this.verify(signed)
    if (!rawToken) return null
    const hash = this.sessions.hashToken(rawToken)
    const session = this.db.getOwnerSessionByTokenHash(hash)
    if (!session) return null
    const now = new Date()
    if (new Date(session.expires_at) < now) return null
    const expiresAt = new Date(now.getTime() + this.sessions.ttlHours * 3_600_000)
    this.db.touchOwnerSession(session.id, now.toISOString(), expiresAt.toISOString())
    return session.id
  }

  /** Require an owner; reply 401 and return null when missing. */
  requireOwner(request: FastifyRequest, reply: FastifyReply): string | null {
    const ownerId = this.resolveOwner(request)
    if (!ownerId) {
      reply.code(401).send({ error: 'unauthorized', message: 'Owner session required' })
      return null
    }
    return ownerId
  }

  /** Issue a fresh session cookie on the reply. */
  setSessionCookie(reply: FastifyReply, rawToken: string): void {
    const signed = this.sign(rawToken)
    reply.setCookie(SESSION_COOKIE, signed, {
      path: '/',
      httpOnly: true,
      secure: this.cookieSecure,
      sameSite: 'strict',
      maxAge: SESSION_COOKIE_MAX_AGE
    })
  }

  clearSessionCookie(reply: FastifyReply): void {
    reply.clearCookie(SESSION_COOKIE, { path: '/' })
  }
}
