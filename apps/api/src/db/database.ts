import { DatabaseSync } from 'node:sqlite'
import type { Alert, ScamCategory, RiskLevel } from '@kakisteps/domain'
import type { AppConfig } from '../config.js'

/**
 * SQLite storage for owner sessions, settings, trusted contacts, and redacted
 * alerts. Message bodies are never stored here — only short redacted excerpts.
 *
 * Uses Node's built-in `node:sqlite` (DatabaseSync) so the project needs no
 * native compilation step; it is API-compatible with the better-sqlite3 calls
 * used below (prepare/get/all/run/exec). node:sqlite's get()/all() return
 * `Record<string, SQLOutputValue>`, so row casts go through `unknown`.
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
  normalised_digits: string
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
  `CREATE TABLE IF NOT EXISTS trusted_contacts (
    id TEXT PRIMARY KEY,
    whatsapp_account_id TEXT NOT NULL REFERENCES whatsapp_accounts(id) ON DELETE CASCADE,
    normalised_digits TEXT NOT NULL,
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
  )`
]

export class DatabaseService {
  private readonly db: DatabaseSync

  constructor(private readonly config: AppConfig) {
    this.db = new DatabaseSync(config.sqlitePath)
    this.db.exec('PRAGMA journal_mode = WAL')
    this.db.exec('PRAGMA foreign_keys = ON')
    for (const m of MIGRATIONS) this.db.exec(m)
  }

  get raw(): DatabaseSync {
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
    return this.db
      .prepare('SELECT * FROM owner_sessions WHERE token_hash = ?')
      .get(hash) as unknown as OwnerSessionRow | undefined
  }

  getOwnerSession(id: string): OwnerSessionRow | undefined {
    return this.db
      .prepare('SELECT * FROM owner_sessions WHERE id = ?')
      .get(id) as unknown as OwnerSessionRow | undefined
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
      .all(ownerId) as unknown as WhatsappAccountRow[]
  }

  getAccount(id: string): WhatsappAccountRow | undefined {
    return this.db
      .prepare('SELECT * FROM whatsapp_accounts WHERE id = ?')
      .get(id) as unknown as WhatsappAccountRow | undefined
  }

  updateAccountStatus(id: string, status: string, maskedNumber: string | null): void {
    this.db
      .prepare(
        'UPDATE whatsapp_accounts SET status = ?, masked_phone_number = COALESCE(?, masked_phone_number), updated_at = ? WHERE id = ?'
      )
      .run(status, maskedNumber, new Date().toISOString(), id)
  }

  /** Explicitly set (or clear) the masked number; used when unlinking. */
  setAccountMaskedNumber(id: string, maskedNumber: string | null): void {
    this.db
      .prepare('UPDATE whatsapp_accounts SET masked_phone_number = ?, updated_at = ? WHERE id = ?')
      .run(maskedNumber, new Date().toISOString(), id)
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

  insertTrustedContact(row: TrustedContactRow): void {
    this.db
      .prepare(
        `INSERT INTO trusted_contacts (id, whatsapp_account_id, normalised_digits, label, created_at)
         VALUES (@id, @whatsapp_account_id, @normalised_digits, @label, @created_at)`
      )
      .run(row)
  }

  listTrustedContacts(accountId: string): TrustedContactRow[] {
    return this.db
      .prepare('SELECT * FROM trusted_contacts WHERE whatsapp_account_id = ? ORDER BY created_at')
      .all(accountId) as unknown as TrustedContactRow[]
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

  listAlerts(accountId: string, limit: number, before?: string): AlertRow[] {
    if (before) {
      return this.db
        .prepare(
          `SELECT * FROM alerts WHERE whatsapp_account_id = ? AND created_at < ?
           ORDER BY created_at DESC LIMIT ?`
        )
        .all(accountId, before, limit) as unknown as AlertRow[]
    }
    return this.db
      .prepare(
        `SELECT * FROM alerts WHERE whatsapp_account_id = ? ORDER BY created_at DESC LIMIT ?`
      )
      .all(accountId, limit) as unknown as AlertRow[]
  }

  getAlert(id: string): AlertRow | undefined {
    return this.db.prepare('SELECT * FROM alerts WHERE id = ?').get(id) as unknown as AlertRow | undefined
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
      .prepare(
        'SELECT * FROM false_positive_counters WHERE whatsapp_account_id = ? AND count > 0'
      )
      .all(accountId) as unknown as FalsePositiveCounterRow[]
  }
}
