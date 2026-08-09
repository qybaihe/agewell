import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual
} from 'node:crypto'
import type { AppConfig } from '../config.js'

const PASSWORD_BYTES = 64
const PERSISTENT_OWNER_EXPIRY = '9999-12-31T23:59:59.999Z'

function scryptPassword(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password,
      salt,
      PASSWORD_BYTES,
      { N: 16_384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
      (error, key) => {
        if (error) reject(error)
        else resolve(key)
      }
    )
  })
}

/** Password hashing, account-token issuance, and field encryption for account PII. */
export class UserAccountService {
  readonly loginTtlDays: number
  private readonly encryptionKey: Buffer

  constructor(private readonly config: AppConfig) {
    this.loginTtlDays = config.loginSessionTtlDays
    this.encryptionKey = createHash('sha256')
      .update(`kakisteps-account-data:v1:${config.accountDataEncryptionKey}`)
      .digest()
  }

  normalizeEmail(value: string): string {
    return value.trim().normalize('NFKC').toLowerCase()
  }

  hashEmail(value: string): string {
    return createHmac('sha256', this.config.sessionTokenPepper)
      .update(`account-email:${this.normalizeEmail(value)}`)
      .digest('hex')
  }

  encryptEmail(value: string): string {
    const iv = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', this.encryptionKey, iv)
    const ciphertext = Buffer.concat([
      cipher.update(this.normalizeEmail(value), 'utf8'),
      cipher.final()
    ])
    const tag = cipher.getAuthTag()
    return [
      'v1',
      iv.toString('base64url'),
      tag.toString('base64url'),
      ciphertext.toString('base64url')
    ].join('.')
  }

  decryptEmail(value: string): string {
    const [version, ivValue, tagValue, ciphertextValue] = value.split('.')
    if (version !== 'v1' || !ivValue || !tagValue || !ciphertextValue) {
      throw new Error('Unsupported account data ciphertext')
    }
    const decipher = createDecipheriv(
      'aes-256-gcm',
      this.encryptionKey,
      Buffer.from(ivValue, 'base64url')
    )
    decipher.setAuthTag(Buffer.from(tagValue, 'base64url'))
    return Buffer.concat([
      decipher.update(Buffer.from(ciphertextValue, 'base64url')),
      decipher.final()
    ]).toString('utf8')
  }

  async hashPassword(password: string): Promise<{ salt: string; hash: string }> {
    const salt = randomBytes(16)
    const hash = await scryptPassword(password, salt)
    return { salt: salt.toString('base64url'), hash: hash.toString('base64url') }
  }

  async passwordMatches(password: string, saltValue: string, hashValue: string): Promise<boolean> {
    const actual = await scryptPassword(password, Buffer.from(saltValue, 'base64url'))
    const expected = Buffer.from(hashValue, 'base64url')
    return actual.length === expected.length && timingSafeEqual(actual, expected)
  }

  /** Runs the same KDF work for missing users to reduce email-enumeration timing leaks. */
  async consumeDummyPasswordCheck(password: string): Promise<void> {
    await scryptPassword(password, Buffer.alloc(16, 7))
  }

  createLogin(): {
    id: string
    rawToken: string
    createdAt: string
    expiresAt: string
  } {
    const now = new Date()
    return {
      id: randomUUID(),
      rawToken: randomBytes(32).toString('base64url'),
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + this.loginTtlDays * 24 * 3_600_000).toISOString()
    }
  }

  persistentOwnerExpiry(): string {
    return PERSISTENT_OWNER_EXPIRY
  }

  maskEmail(value: string): string {
    const normalized = this.normalizeEmail(value)
    const at = normalized.lastIndexOf('@')
    if (at < 1) return '***'
    const local = normalized.slice(0, at)
    const domain = normalized.slice(at + 1)
    const dot = domain.lastIndexOf('.')
    const domainName = dot > 0 ? domain.slice(0, dot) : domain
    const suffix = dot > 0 ? domain.slice(dot) : ''
    return `${local.slice(0, 1)}***@${domainName.slice(0, 1)}***${suffix}`
  }
}
