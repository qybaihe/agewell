import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadConfig } from '../src/config.js'

const productionEnv = {
  NODE_ENV: 'production',
  PUBLIC_ORIGIN: 'https://kakisteps.sg',
  COOKIE_SECURE: 'true',
  COOKIE_SECRET: '9f4d4e7f571d4ce9ab6f0f731b6f38d2',
  SESSION_TOKEN_PEPPER: '0b7ee1ba69444631b7e1d5f5cc0f8c1c',
  ACCOUNT_DATA_ENCRYPTION_KEY: 'cb1a25d44db04f82a79f3fd77a719881',
  MODEL_MODE: 'live',
  LLM_API_KEY: 'verification-8ceffba52c144a7a9cc3',
  LLM_TEXT_MODEL: 'text-model',
  LLM_VISION_MODEL: 'vision-model',
  WHATSAPP_MODE: 'real',
  EMAIL_MODE: 'resend',
  RESEND_API_KEY: 'verification-0437cbe20c2d4a56a15b',
  EMAIL_FROM: 'KakiSteps <alerts@kakisteps.sg>',
  ENABLE_DEMO_CONTROLS: 'false'
} as const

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

  it('requires explicit production secrets and only permits real adapters', () => {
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

      expect(() =>
        loadConfig({
          ...productionEnv,
          DATA_DIR: dir,
          MODEL_MODE: 'mock'
        })
      ).toThrow('mock/fake adapters are test-only')
      expect(() =>
        loadConfig({
          ...productionEnv,
          DATA_DIR: dir,
          WHATSAPP_MODE: 'fake'
        })
      ).toThrow('mock/fake adapters are test-only')
      expect(() =>
        loadConfig({
          ...productionEnv,
          DATA_DIR: dir,
          EMAIL_MODE: 'mock'
        })
      ).toThrow('mock/fake adapters are test-only')

      const config = loadConfig({ ...productionEnv, DATA_DIR: dir })
      expect(config.modelMode).toBe('live')
      expect(config.whatsappMode).toBe('real')
      expect(config.whatsappProxyUrl).toBe('')
      expect(config.email.mode).toBe('resend')
      expect(config.enableDemoControls).toBe(false)

      const withoutEmail = loadConfig({
        ...productionEnv,
        DATA_DIR: dir,
        EMAIL_MODE: 'disabled',
        RESEND_API_KEY: '',
        EMAIL_FROM: ''
      })
      expect(withoutEmail.email).toMatchObject({ mode: 'disabled', resendApiKey: '', from: '' })
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('rejects invalid adapter mode names instead of silently falling back', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kakisteps-invalid-mode-'))
    try {
      expect(() => loadConfig({ DATA_DIR: dir, MODEL_MODE: 'fixture' })).toThrow('MODEL_MODE')
      expect(() => loadConfig({ DATA_DIR: dir, WHATSAPP_MODE: 'fixture' })).toThrow('WHATSAPP_MODE')
      expect(() => loadConfig({ DATA_DIR: dir, EMAIL_MODE: 'fixture' })).toThrow('EMAIL_MODE')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('accepts only HTTP(S) proxy URLs for the real WhatsApp adapter', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kakisteps-whatsapp-proxy-config-'))
    try {
      expect(
        loadConfig({ DATA_DIR: dir, WHATSAPP_PROXY_URL: 'http://172.18.0.1:7898' })
          .whatsappProxyUrl
      ).toBe('http://172.18.0.1:7898')
      expect(() =>
        loadConfig({ DATA_DIR: dir, WHATSAPP_PROXY_URL: 'ftp://proxy.invalid' })
      ).toThrow('WHATSAPP_PROXY_URL')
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
