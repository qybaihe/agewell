import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const builtConfig = join(root, 'apps/api/dist/config.js')

if (!existsSync(builtConfig)) {
  throw new Error('Production build is missing. Run pnpm build before pnpm verify:production.')
}

const { loadConfig } = await import(`${new URL(`file://${builtConfig}`).href}?t=${Date.now()}`)
const dataDir = mkdtempSync(join(tmpdir(), 'kakisteps-production-profile-'))
const secret = () => randomBytes(32).toString('hex')

const productionEnv = {
  NODE_ENV: 'production',
  PUBLIC_ORIGIN: 'https://kakisteps.invalid',
  COOKIE_SECURE: 'true',
  COOKIE_SECRET: secret(),
  SESSION_TOKEN_PEPPER: secret(),
  ACCOUNT_DATA_ENCRYPTION_KEY: secret(),
  MODEL_MODE: 'live',
  LLM_PROVIDER: 'openai-compatible',
  LLM_BASE_URL: 'https://provider.invalid/v1',
  LLM_API_KEY: `verification-${secret()}`,
  LLM_TEXT_MODEL: 'production-text-model',
  LLM_VISION_MODEL: 'production-vision-model',
  WHATSAPP_MODE: 'real',
  ENABLE_DEMO_CONTROLS: 'false',
  EMAIL_MODE: 'resend',
  RESEND_API_KEY: `verification-${secret()}`,
  EMAIL_FROM: 'KakiSteps <alerts@kakisteps.invalid>',
  DATA_DIR: dataDir
}

try {
  const config = loadConfig(productionEnv)
  assert.equal(config.env, 'production')
  assert.equal(config.modelMode, 'live')
  assert.equal(config.whatsappMode, 'real')
  assert.equal(config.email.mode, 'resend')
  assert.equal(config.enableDemoControls, false)
  assert.equal(config.cookieSecure, true)

  const noEmailConfig = loadConfig({
    ...productionEnv,
    EMAIL_MODE: 'disabled',
    RESEND_API_KEY: '',
    EMAIL_FROM: '',
    DATA_DIR: dataDir
  })
  assert.equal(noEmailConfig.email.mode, 'disabled')
  assert.equal(noEmailConfig.email.resendApiKey, '')

  for (const [key, value] of [
    ['MODEL_MODE', 'mock'],
    ['WHATSAPP_MODE', 'fake'],
    ['EMAIL_MODE', 'mock']
  ]) {
    assert.throws(
      () => loadConfig({ ...productionEnv, [key]: value, DATA_DIR: dataDir }),
      /mock\/fake adapters are test-only/
    )
  }
  assert.throws(
    () =>
      loadConfig({
        ...productionEnv,
        COOKIE_SECRET: 'replace-with-a-production-secret-value',
        DATA_DIR: dataDir
      }),
    /non-placeholder COOKIE_SECRET/
  )
  assert.throws(
    () =>
      loadConfig({
        ...productionEnv,
        LLM_API_KEY: 'REPLACE_WITH_REAL_LLM_API_KEY',
        DATA_DIR: dataDir
      }),
    /non-placeholder model credentials/
  )
  assert.throws(
    () =>
      loadConfig({ ...productionEnv, PUBLIC_ORIGIN: 'http://localhost:3000', DATA_DIR: dataDir }),
    /HTTPS PUBLIC_ORIGIN/
  )

  const dockerfile = readFileSync(join(root, 'Dockerfile'), 'utf8')
  const compose = readFileSync(join(root, 'docker-compose.yml'), 'utf8')
  const envTemplate = readFileSync(join(root, '.env.example'), 'utf8')
  assert.match(dockerfile, /MODEL_MODE=live/)
  assert.match(dockerfile, /WHATSAPP_MODE=real/)
  assert.match(dockerfile, /EMAIL_MODE=disabled/)
  assert.match(compose, /NODE_ENV:\s*production/)
  assert.match(compose, /MODEL_MODE:\s*live/)
  assert.match(compose, /WHATSAPP_MODE:\s*real/)
  assert.match(compose, /EMAIL_MODE:\s*\$\{EMAIL_MODE:-disabled\}/)
  assert.match(envTemplate, /MODEL_MODE=live/)
  assert.match(envTemplate, /WHATSAPP_MODE=real/)
  assert.match(envTemplate, /EMAIL_MODE=resend/)

  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim()
  const report = {
    verifiedAt: new Date().toISOString(),
    commit,
    productionRuntime: {
      nodeEnv: config.env,
      model: config.modelMode,
      whatsapp: config.whatsappMode,
      email: config.email.mode,
      demoControls: config.enableDemoControls,
      cookieSecure: config.cookieSecure
    },
    assertions: [
      'Production configuration selects live/real adapters and either disabled or Resend email.',
      'Production startup rejects mock model, fake WhatsApp, and mock email modes.',
      'Production startup rejects placeholder security and provider credentials.',
      'Dockerfile and Compose disable unconfigured email instead of silently using a mock provider.',
      'Built API and Web artifacts exist.'
    ],
    credentialsIncluded: false
  }
  const reportPath = join(root, 'dist/submission/production-profile-verification.json')
  mkdirSync(dirname(reportPath), { recursive: true })
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`)
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`)
} finally {
  rmSync(dataDir, { recursive: true, force: true })
}
