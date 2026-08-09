import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'

/**
 * Anonymous owner-session service. The database stores only a salted token
 * hash; the raw token lives in a Secure + HttpOnly + SameSite cookie.
 */
export class OwnerSessionService {
  /** TTL in hours (public so CookieAuth can renew the sliding expiration). */
  readonly ttlHours: number

  constructor(
    private readonly pepper: string,
    ttlHours: number
  ) {
    this.ttlHours = ttlHours
  }

  /** Derive the stored hash of a raw token. */
  hashToken(rawToken: string): string {
    return createHash('sha256').update(`${this.pepper}:${rawToken}`).digest('hex')
  }

  /** Create a fresh raw token + owner record. */
  create(): { rawToken: string; id: string; createdAt: string; expiresAt: string } {
    const rawToken = randomBytes(32).toString('base64url')
    const id = randomUUID()
    const now = new Date()
    const expiresAt = new Date(now.getTime() + this.ttlHours * 3_600_000)
    return {
      rawToken,
      id,
      createdAt: now.toISOString(),
      expiresAt: expiresAt.toISOString()
    }
  }

  /** Constant-time token comparison. */
  tokenMatches(rawToken: string, expectedHash: string): boolean {
    const actual = createHash('sha256').update(`${this.pepper}:${rawToken}`).digest()
    const expected = Buffer.from(expectedHash, 'hex')
    if (actual.length !== expected.length) return false
    return timingSafeEqual(actual, expected)
  }
}
