import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadConfig } from '../src/config.js'

describe('configuration boundaries', () => {
  it('applies numeric and boolean overrides from the merged environment', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kakisteps-config-'))
    try {
      const config = loadConfig({
        DATA_DIR: dir,
        PORT: '4321',
        OWNER_SESSION_TTL_HOURS: '9',
        LLM_TIMEOUT_MS: '1234',
        LLM_MAX_CONCURRENCY: '7',
        MAX_IMAGE_BYTES: '9999',
        MAX_ANALYSIS_QUEUE: '12',
        MIN_TEXT_LENGTH: '11',
        LLM_ENABLE_JSON_SCHEMA: 'true',
        ENABLE_DEMO_CONTROLS: 'false'
      })
      expect(config.port).toBe(4321)
      expect(config.ownerSessionTtlHours).toBe(9)
      expect(config.llm.timeoutMs).toBe(1234)
      expect(config.llm.maxConcurrency).toBe(7)
      expect(config.maxImageBytes).toBe(9999)
      expect(config.maxAnalysisQueue).toBe(12)
      expect(config.minTextLength).toBe(11)
      expect(config.llm.enableJsonSchema).toBe(true)
      expect(config.enableDemoControls).toBe(false)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('requires both a key and text model in live mode', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kakisteps-live-config-'))
    try {
      expect(() => loadConfig({ DATA_DIR: dir, MODEL_MODE: 'live', LLM_API_KEY: '' })).toThrow(
        'LLM_API_KEY'
      )
      expect(() =>
        loadConfig({
          DATA_DIR: dir,
          MODEL_MODE: 'live',
          LLM_API_KEY: 'secret',
          LLM_TEXT_MODEL: ''
        })
      ).toThrow('LLM_TEXT_MODEL')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('requires explicit production secrets and never exposes demo controls there', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kakisteps-production-config-'))
    try {
      expect(() =>
        loadConfig({
          DATA_DIR: dir,
          NODE_ENV: 'production',
          COOKIE_SECRET: '',
          SESSION_TOKEN_PEPPER: '',
          ACCOUNT_DATA_ENCRYPTION_KEY: ''
        })
      ).toThrow('Production requires')
      const config = loadConfig({
        DATA_DIR: dir,
        NODE_ENV: 'production',
        COOKIE_SECRET: 'production-cookie-value',
        SESSION_TOKEN_PEPPER: 'production-pepper-value',
        ACCOUNT_DATA_ENCRYPTION_KEY: 'production-account-data-value',
        WHATSAPP_MODE: 'fake',
        ENABLE_DEMO_CONTROLS: 'true'
      })
      expect(config.enableDemoControls).toBe(false)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('requires Resend credentials only when real email delivery is enabled', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kakisteps-email-config-'))
    try {
      expect(() =>
        loadConfig({ DATA_DIR: dir, EMAIL_MODE: 'resend', RESEND_API_KEY: '', EMAIL_FROM: '' })
      ).toThrow('RESEND_API_KEY')
      const config = loadConfig({
        DATA_DIR: dir,
        EMAIL_MODE: 'resend',
        RESEND_API_KEY: 'test-key',
        EMAIL_FROM: 'KakiSteps <alerts@example.com>',
        EMAIL_TIMEOUT_MS: '4321'
      })
      expect(config.email).toMatchObject({ mode: 'resend', timeoutMs: 4321 })
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
