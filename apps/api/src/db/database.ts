import Database from 'better-sqlite3'
import { createHmac } from 'node:crypto'
import type { Alert, ScamCategory, RiskLevel } from '@kakisteps/domain'
import { maskNumber, normalizeNumber } from '@kakisteps/whatsapp-core'
import type { AppConfig } from '../config.js'

/**
 * SQLite storage for owner sessions, settings, trusted contacts, and redacted
 * alerts. Message bodies are never stored here — only short redacted excerpts.
 */

export interface OwnerSessionRow {
  id: string
  token_hash: string
  created_at: string
  last_seen_at: string
  expires_at: string
  consent_at: string | null
  consent_version: number | null
  language: 'en' | 'zh-CN'
  speech_enabled: number
}

export interface UserRow {
  id: string
  owner_session_id: string
  email_hash: string
  email_ciphertext: string
  password_salt: string
  password_hash: string
  child_email_ciphertext: string | null
  created_at: string
  updated_at: string
}

export interface LoginSessionRow {
  id: string
  user_id: string
  token_hash: string
  created_at: string
  last_seen_at: string
  expires_at: string
}

export interface EmailDeliveryRow {
  id: string
  user_id: string
  kind: 'analysis' | 'alert'
  provider: 'mock' | 'resend'
  provider_message_id: string
  created_at: string
}

export interface WhatsappAccountRow {
  id: string
  owner_session_id: string
  label: string
  masked_phone_number: string | null
  status: string
  monitoring_enabled: number
  created_at: string
  updated_at: string
}

export interface TrustedContactRow {
  id: string
  whatsapp_account_id: string
  number_hash: string
  masked_number: string
  label: string
  created_at: string
}

export interface AlertRow {
  id: string
  whatsapp_account_id: string
  message_id_hash: string
  sender_id_hash: string
  sender_display_name: string
  excerpt: string
  risk: RiskLevel
  category: ScamCategory
  trigger: string
  plain_reason: string
  recommended_action: string
  evidence_json: string
  confidence: number
  message_timestamp: number
  dismissed_at: string | null
  false_positive: number | null
  created_at: string
}

export interface FalsePositiveCounterRow {
  whatsapp_account_id: string
  category: ScamCategory
  count: number
}

const MIGRATIONS: string[] = [
  `CREATE TABLE IF NOT EXISTS owner_sessions (
    id TEXT PRIMARY KEY,
    token_hash TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    consent_at TEXT,
    consent_version INTEGER,
    language TEXT NOT NULL DEFAULT 'en',
    speech_enabled INTEGER NOT NULL DEFAULT 1
  )`,
  `CREATE TABLE IF NOT EXISTS whatsapp_accounts (
    id TEXT PRIMARY KEY,
    owner_session_id TEXT NOT NULL REFERENCES owner_sessions(id) ON DELETE CASCADE,
    label TEXT NOT NULL,
    masked_phone_number TEXT,
    status TEXT NOT NULL DEFAULT 'idle',
    monitoring_enabled INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS settings (
    owner_session_id TEXT PRIMARY KEY REFERENCES owner_sessions(id) ON DELETE CASCADE,
    language TEXT NOT NULL DEFAULT 'en',
    speech_enabled INTEGER NOT NULL DEFAULT 1
  )`,
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    owner_session_id TEXT NOT NULL UNIQUE REFERENCES owner_sessions(id) ON DELETE CASCADE,
    email_hash TEXT NOT NULL UNIQUE,
    email_ciphertext TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    child_email_ciphertext TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS login_sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_login_sessions_user ON login_sessions(user_id, expires_at)`,
  `CREATE TABLE IF NOT EXISTS trusted_contacts (
    id TEXT PRIMARY KEY,
    whatsapp_account_id TEXT NOT NULL REFERENCES whatsapp_accounts(id) ON DELETE CASCADE,
    number_hash TEXT NOT NULL,
    masked_number TEXT NOT NULL,
    label TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS alerts (
    id TEXT PRIMARY KEY,
    whatsapp_account_id TEXT NOT NULL REFERENCES whatsapp_accounts(id) ON DELETE CASCADE,
    message_id_hash TEXT NOT NULL,
    sender_id_hash TEXT NOT NULL,
    sender_display_name TEXT NOT NULL,
    excerpt TEXT NOT NULL,
    risk TEXT NOT NULL,
    category TEXT NOT NULL,
    trigger TEXT NOT NULL,
    plain_reason TEXT NOT NULL,
    recommended_action TEXT NOT NULL,
    evidence_json TEXT NOT NULL,
    confidence REAL NOT NULL,
    message_timestamp INTEGER NOT NULL,
    dismissed_at TEXT,
    false_positive INTEGER,
    created_at TEXT NOT NULL,
    UNIQUE(whatsapp_account_id, message_id_hash)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_alerts_account ON alerts(whatsapp_account_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS false_positive_counters (
    whatsapp_account_id TEXT NOT NULL REFERENCES whatsapp_accounts(id) ON DELETE CASCADE,
    category TEXT NOT NULL,
    count INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (whatsapp_account_id, category)
  )`,
  `CREATE TABLE IF NOT EXISTS email_deliveries (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    provider TEXT NOT NULL,
    provider_message_id TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_email_deliveries_user
   ON email_deliveries(user_id, created_at DESC)`
]

export class DatabaseService {
  private readonly db: Database.Database

  constructor(private readonly config: AppConfig) {
    this.db = new Database(config.sqlitePath)
    this.db.pragma('journal_mode = WAL')
    this.db.pragma('foreign_keys = ON')
    this.db.pragma('secure_delete = ON')
    for (const m of MIGRATIONS) this.db.exec(m)
    this.migrateLegacyTrustedContacts()
    this.db.exec(
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_trusted_contact_hash
       ON trusted_contacts(whatsapp_account_id, number_hash)`
    )
  }

  get raw(): Database.Database {
    return this.db
  }

  health(): boolean {
    try {
      this.db.prepare('SELECT 1').get()
      return true
    } catch {
      return false
    }
  }

  close(): void {
    this.db.close()
  }

  // --- owner sessions -------------------------------------------------------

  insertOwnerSession(row: OwnerSessionRow): void {
    this.db
      .prepare(
        `INSERT INTO owner_sessions
         (id, token_hash, created_at, last_seen_at, expires_at, consent_at, consent_version, language, speech_enabled)
         VALUES (@id, @token_hash, @created_at, @last_seen_at, @expires_at, @consent_at, @consent_version, @language, @speech_enabled)`
      )
      .run(row)
  }

  getOwnerSessionByTokenHash(hash: string): OwnerSessionRow | undefined {
    return this.db.prepare('SELECT * FROM owner_sessions WHERE token_hash = ?').get(hash) as
      | OwnerSessionRow
      | undefined
  }

  getOwnerSession(id: string): OwnerSessionRow | undefined {
    return this.db.prepare('SELECT * FROM owner_sessions WHERE id = ?').get(id) as
      | OwnerSessionRow
      | undefined
  }

  touchOwnerSession(id: string, lastSeen: string, expiresAt: string): void {
    this.db
      .prepare('UPDATE owner_sessions SET last_seen_at = ?, expires_at = ? WHERE id = ?')
      .run(lastSeen, expiresAt, id)
  }

  recordConsent(id: string, version: number, at: string): void {
    this.db
      .prepare('UPDATE owner_sessions SET consent_at = ?, consent_version = ? WHERE id = ?')
      .run(at, version, id)
  }

  updateOwnerSettings(id: string, language: string, speechEnabled: number): void {
    this.db
      .prepare(
        `INSERT INTO settings (owner_session_id, language, speech_enabled)
         VALUES (?, ?, ?)
         ON CONFLICT(owner_session_id) DO UPDATE SET language = excluded.language, speech_enabled = excluded.speech_enabled`
      )
      .run(id, language, speechEnabled)
    this.db
      .prepare('UPDATE owner_sessions SET language = ?, speech_enabled = ? WHERE id = ?')
      .run(language, speechEnabled, id)
  }

  deleteOwnerSession(id: string): void {
    // FK cascade removes accounts, settings, trusted contacts, alerts, counters.
    this.db.prepare('DELETE FROM owner_sessions WHERE id = ?').run(id)
  }

  // --- registered users and login sessions --------------------------------

  registerUser(row: UserRow, disabledOwnerTokenHash: string, persistentExpiry: string): void {
    const register = this.db.transaction(() => {
      this.db
        .prepare(
          `INSERT INTO users
           (id, owner_session_id, email_hash, email_ciphertext, password_salt, password_hash,
            child_email_ciphertext, created_at, updated_at)
           VALUES (@id, @owner_session_id, @email_hash, @email_ciphertext, @password_salt,
            @password_hash, @child_email_ciphertext, @created_at, @updated_at)`
        )
        .run(row)
      this.db
        .prepare(
          `UPDATE owner_sessions
           SET token_hash = ?, expires_at = ?, last_seen_at = ?
           WHERE id = ?`
        )
        .run(disabledOwnerTokenHash, persistentExpiry, row.updated_at, row.owner_session_id)
    })
    register()
  }

  getUserById(id: string): UserRow | undefined {
    return this.db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined
  }

  getUserByOwnerId(ownerId: string): UserRow | undefined {
    return this.db.prepare('SELECT * FROM users WHERE owner_session_id = ?').get(ownerId) as
      | UserRow
      | undefined
  }

  getUserByEmailHash(hash: string): UserRow | undefined {
    return this.db.prepare('SELECT * FROM users WHERE email_hash = ?').get(hash) as
      | UserRow
      | undefined
  }

  updateChildEmail(userId: string, ciphertext: string | null, updatedAt: string): void {
    this.db
      .prepare('UPDATE users SET child_email_ciphertext = ?, updated_at = ? WHERE id = ?')
      .run(ciphertext, updatedAt, userId)
  }

  insertLoginSession(row: LoginSessionRow): void {
    this.db
      .prepare(
        `INSERT INTO login_sessions
         (id, user_id, token_hash, created_at, last_seen_at, expires_at)
         VALUES (@id, @user_id, @token_hash, @created_at, @last_seen_at, @expires_at)`
      )
      .run(row)
  }

  getLoginSessionByTokenHash(hash: string): LoginSessionRow | undefined {
    return this.db.prepare('SELECT * FROM login_sessions WHERE token_hash = ?').get(hash) as
      | LoginSessionRow
      | undefined
  }

  touchLoginSession(id: string, lastSeenAt: string, expiresAt: string): void {
    this.db
      .prepare('UPDATE login_sessions SET last_seen_at = ?, expires_at = ? WHERE id = ?')
      .run(lastSeenAt, expiresAt, id)
  }

  deleteLoginSessionByTokenHash(hash: string): void {
    this.db.prepare('DELETE FROM login_sessions WHERE token_hash = ?').run(hash)
  }

  deleteExpiredLoginSessions(now: string): number {
    return this.db.prepare('DELETE FROM login_sessions WHERE expires_at <= ?').run(now).changes
  }

  ownerHasWhatsAppAccount(ownerId: string): boolean {
    return Boolean(
      this.db
        .prepare('SELECT 1 FROM whatsapp_accounts WHERE owner_session_id = ? LIMIT 1')
        .get(ownerId)
    )
  }

  insertEmailDelivery(row: EmailDeliveryRow): void {
    this.db
      .prepare(
        `INSERT INTO email_deliveries
         (id, user_id, kind, provider, provider_message_id, created_at)
         VALUES (@id, @user_id, @kind, @provider, @provider_message_id, @created_at)`
      )
      .run(row)
  }

  // --- accounts -------------------------------------------------------------

  insertAccount(row: WhatsappAccountRow): void {
    this.db
      .prepare(
        `INSERT INTO whatsapp_accounts
         (id, owner_session_id, label, masked_phone_number, status, monitoring_enabled, created_at, updated_at)
         VALUES (@id, @owner_session_id, @label, @masked_phone_number, @status, @monitoring_enabled, @created_at, @updated_at)`
      )
      .run(row)
  }

  listAccountsByOwner(ownerId: string): WhatsappAccountRow[] {
    return this.db
      .prepare('SELECT * FROM whatsapp_accounts WHERE owner_session_id = ? ORDER BY created_at')
      .all(ownerId) as WhatsappAccountRow[]
  }

  getAccount(id: string): WhatsappAccountRow | undefined {
    return this.db.prepare('SELECT * FROM whatsapp_accounts WHERE id = ?').get(id) as
      | WhatsappAccountRow
      | undefined
  }

  updateAccountStatus(id: string, status: string, maskedNumber?: string | null): void {
    if (maskedNumber === undefined) {
      this.db
        .prepare('UPDATE whatsapp_accounts SET status = ?, updated_at = ? WHERE id = ?')
        .run(status, new Date().toISOString(), id)
      return
    }
    this.db
      .prepare(
        'UPDATE whatsapp_accounts SET status = ?, masked_phone_number = ?, updated_at = ? WHERE id = ?'
      )
      .run(status, maskedNumber, new Date().toISOString(), id)
  }

  updateAccountMonitoring(id: string, enabled: boolean): void {
    this.db
      .prepare('UPDATE whatsapp_accounts SET monitoring_enabled = ?, updated_at = ? WHERE id = ?')
      .run(enabled ? 1 : 0, new Date().toISOString(), id)
  }

  deleteAccount(id: string): void {
    this.db.prepare('DELETE FROM whatsapp_accounts WHERE id = ?').run(id)
  }

  // --- trusted contacts -----------------------------------------------------

  /** Keyed digest used for exact matching without retaining a full number. */
  hashTrustedNumber(raw: string): string {
    const digits = normalizeNumber(raw)
    return createHmac('sha256', this.config.sessionTokenPepper)
      .update(`trusted-number:${digits}`)
      .digest('hex')
  }

  insertTrustedContact(row: TrustedContactRow): void {
    this.db
      .prepare(
        `INSERT INTO trusted_contacts
         (id, whatsapp_account_id, number_hash, masked_number, label, created_at)
         VALUES (@id, @whatsapp_account_id, @number_hash, @masked_number, @label, @created_at)`
      )
      .run(row)
  }

  listTrustedContacts(accountId: string): TrustedContactRow[] {
    return this.db
      .prepare('SELECT * FROM trusted_contacts WHERE whatsapp_account_id = ? ORDER BY created_at')
      .all(accountId) as TrustedContactRow[]
  }

  getTrustedContact(id: string): TrustedContactRow | undefined {
    return this.db.prepare('SELECT * FROM trusted_contacts WHERE id = ?').get(id) as
      | TrustedContactRow
      | undefined
  }

  deleteTrustedContact(id: string): void {
    this.db.prepare('DELETE FROM trusted_contacts WHERE id = ?').run(id)
  }

  // --- alerts ---------------------------------------------------------------

  insertAlert(alert: Alert): void {
    this.db
      .prepare(
        `INSERT OR IGNORE INTO alerts
         (id, whatsapp_account_id, message_id_hash, sender_id_hash, sender_display_name, excerpt,
          risk, category, trigger, plain_reason, recommended_action, evidence_json, confidence,
          message_timestamp, dismissed_at, false_positive, created_at)
         VALUES (@id, @whatsapp_account_id, @message_id_hash, @sender_id_hash, @sender_display_name, @excerpt,
          @risk, @category, @trigger, @plain_reason, @recommended_action, @evidence_json, @confidence,
          @message_timestamp, @dismissed_at, @false_positive, @created_at)`
      )
      .run({
        id: alert.id,
        whatsapp_account_id: alert.whatsappAccountId,
        message_id_hash: alert.messageIdHash,
        sender_id_hash: alert.senderIdHash,
        sender_display_name: alert.senderDisplayName,
        excerpt: alert.excerpt,
        risk: alert.risk,
        category: alert.category,
        trigger: alert.trigger,
        plain_reason: alert.plainReason,
        recommended_action: alert.recommendedAction,
        evidence_json: alert.evidenceJson,
        confidence: alert.confidence,
        message_timestamp: alert.messageTimestamp,
        dismissed_at: alert.dismissedAt,
        false_positive: alert.falsePositive === null ? null : alert.falsePositive ? 1 : 0,
        created_at: alert.createdAt
      })
  }

  listAlerts(
    accountId: string,
    limit: number,
    before?: string,
    risk?: 'medium' | 'high',
    status: 'all' | 'open' | 'dismissed' = 'all'
  ): AlertRow[] {
    const clauses = ['whatsapp_account_id = ?']
    const params: Array<string | number> = [accountId]
    if (before) {
      clauses.push('created_at < ?')
      params.push(before)
    }
    if (risk) {
      clauses.push('risk = ?')
      params.push(risk)
    }
    if (status === 'open') clauses.push('dismissed_at IS NULL')
    if (status === 'dismissed') clauses.push('dismissed_at IS NOT NULL')
    params.push(limit)
    return this.db
      .prepare(
        `SELECT * FROM alerts WHERE ${clauses.join(' AND ')} ORDER BY created_at DESC LIMIT ?`
      )
      .all(...params) as AlertRow[]
  }

  getAlert(id: string): AlertRow | undefined {
    return this.db.prepare('SELECT * FROM alerts WHERE id = ?').get(id) as AlertRow | undefined
  }

  dismissAlert(id: string, dismissedAt: string, falsePositive: boolean): void {
    this.db
      .prepare('UPDATE alerts SET dismissed_at = ?, false_positive = ? WHERE id = ?')
      .run(dismissedAt, falsePositive ? 1 : 0, id)
  }

  purgeAlerts(accountId: string): void {
    this.db.prepare('DELETE FROM alerts WHERE whatsapp_account_id = ?').run(accountId)
  }

  // --- false-positive counters ----------------------------------------------

  upsertFalsePositiveCounter(accountId: string, category: ScamCategory, count: number): void {
    this.db
      .prepare(
        `INSERT INTO false_positive_counters (whatsapp_account_id, category, count)
         VALUES (?, ?, ?)
         ON CONFLICT(whatsapp_account_id, category) DO UPDATE SET count = excluded.count`
      )
      .run(accountId, category, count)
  }

  listFalsePositiveCounters(accountId: string): FalsePositiveCounterRow[] {
    return this.db
      .prepare('SELECT * FROM false_positive_counters WHERE whatsapp_account_id = ? AND count > 0')
      .all(accountId) as FalsePositiveCounterRow[]
  }

  /**
   * One-time in-place privacy migration for pre-v1 databases that retained a
   * normalized trusted number. The replacement stores only a keyed digest and
   * a display mask; plaintext is removed in the same transaction.
   */
  private migrateLegacyTrustedContacts(): void {
    const columns = this.db.prepare('PRAGMA table_info(trusted_contacts)').all() as Array<{
      name: string
    }>
    if (!columns.some((column) => column.name === 'normalised_digits')) return
    if (columns.some((column) => column.name === 'number_hash')) return

    const legacy = this.db.prepare('SELECT * FROM trusted_contacts').all() as Array<{
      id: string
      whatsapp_account_id: string
      normalised_digits: string
      label: string
      created_at: string
    }>
    const migrate = this.db.transaction(() => {
      this.db.exec('DROP INDEX IF EXISTS idx_trusted_contact_number')
      this.db.exec('ALTER TABLE trusted_contacts RENAME TO trusted_contacts_legacy')
      this.db.exec(`CREATE TABLE trusted_contacts (
        id TEXT PRIMARY KEY,
        whatsapp_account_id TEXT NOT NULL REFERENCES whatsapp_accounts(id) ON DELETE CASCADE,
        number_hash TEXT NOT NULL,
        masked_number TEXT NOT NULL,
        label TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`)
      const insert = this.db.prepare(
        `INSERT INTO trusted_contacts
         (id, whatsapp_account_id, number_hash, masked_number, label, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      for (const row of legacy) {
        insert.run(
          row.id,
          row.whatsapp_account_id,
          this.hashTrustedNumber(row.normalised_digits),
          maskNumber(row.normalised_digits),
          row.label,
          row.created_at
        )
      }
      this.db.exec('DROP TABLE trusted_contacts_legacy')
    })
    migrate()
    // Remove legacy plaintext from free pages and the WAL, not merely from the
    // live table view.
    this.db.pragma('wal_checkpoint(TRUNCATE)')
    this.db.exec('VACUUM')
    this.db.pragma('wal_checkpoint(TRUNCATE)')
  }
}
