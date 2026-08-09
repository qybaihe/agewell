import Database from 'better-sqlite3'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadConfig } from '../src/config.js'
import { DatabaseService } from '../src/db/database.js'

describe('database privacy migration', () => {
  it('replaces legacy trusted-number plaintext with a keyed digest and mask', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kakisteps-privacy-'))
    const config = loadConfig({
      NODE_ENV: 'test',
      DATA_DIR: dir,
      SESSION_TOKEN_PEPPER: 'privacy-test-pepper'
    })
    const fullNumber = '6591234567'
    try {
      const legacy = new Database(config.sqlitePath)
      legacy.exec(`
        CREATE TABLE owner_sessions (
          id TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE,
          created_at TEXT NOT NULL, last_seen_at TEXT NOT NULL,
          expires_at TEXT NOT NULL, consent_at TEXT, consent_version INTEGER,
          language TEXT NOT NULL DEFAULT 'en', speech_enabled INTEGER NOT NULL DEFAULT 1
        );
        CREATE TABLE whatsapp_accounts (
          id TEXT PRIMARY KEY, owner_session_id TEXT NOT NULL,
          label TEXT NOT NULL, masked_phone_number TEXT, status TEXT NOT NULL,
          monitoring_enabled INTEGER NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
        );
        CREATE TABLE trusted_contacts (
          id TEXT PRIMARY KEY, whatsapp_account_id TEXT NOT NULL,
          normalised_digits TEXT NOT NULL, label TEXT NOT NULL, created_at TEXT NOT NULL
        );
        CREATE UNIQUE INDEX idx_trusted_contact_number
          ON trusted_contacts(whatsapp_account_id, normalised_digits);
      `)
      legacy
        .prepare('INSERT INTO owner_sessions VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .run(
          'owner',
          'hash',
          '2026-01-01T00:00:00.000Z',
          '2026-01-01T00:00:00.000Z',
          '2027-01-01T00:00:00.000Z',
          null,
          null,
          'en',
          1
        )
      legacy
        .prepare('INSERT INTO whatsapp_accounts VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .run(
          'account',
          'owner',
          'Guard',
          null,
          'idle',
          1,
          '2026-01-01T00:00:00.000Z',
          '2026-01-01T00:00:00.000Z'
        )
      legacy
        .prepare('INSERT INTO trusted_contacts VALUES (?, ?, ?, ?, ?)')
        .run('contact', 'account', fullNumber, 'Daughter', '2026-01-01T00:00:00.000Z')
      legacy.close()

      const migrated = new DatabaseService(config)
      const contact = migrated.getTrustedContact('contact')
      expect(contact?.number_hash).toMatch(/^[a-f0-9]{64}$/)
      expect(contact?.masked_number).toBe('+65****4567')
      expect(JSON.stringify(contact)).not.toContain(fullNumber)
      const columns = migrated.raw.prepare('PRAGMA table_info(trusted_contacts)').all() as Array<{
        name: string
      }>
      expect(columns.map((column) => column.name)).not.toContain('normalised_digits')
      migrated.close()

      const onDisk = readdirSync(dir)
        .filter((name) => name.includes('sqlite'))
        .map((name) => readFileSync(join(dir, name)).toString('latin1'))
        .join('')
      expect(onDisk).not.toContain(fullNumber)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
