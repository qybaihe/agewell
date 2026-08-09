import { chmodSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

export interface AppConfig {
  env: string
  port: number
  host: string
  publicOrigin: string
  dataDir: string
  sqlitePath: string
  authStateDir: string
  publicDir: string | null
  cookieSecret: string
  sessionTokenPepper: string
  accountDataEncryptionKey: string
  ownerSessionTtlHours: number
  loginSessionTtlDays: number
  cookieSecure: boolean
  modelMode: 'mock' | 'live'
  llm: {
    provider: string
    baseUrl: string
    apiKey: string
    textModel: string
    visionModel: string
    timeoutMs: number
    maxConcurrency: number
    enableJsonSchema: boolean
  }
  maxImageBytes: number
  maxAnalysisQueue: number
  minTextLength: number
  rateLimitMax: number
  /** When true, the fake Baileys adapter is used instead of a real socket. */
  whatsappMode: 'real' | 'fake'
  enableDemoControls: boolean
  email: {
    mode: 'mock' | 'resend'
    resendApiKey: string
    from: string
    replyTo: string
    timeoutMs: number
  }
}

function parseIntValue(v: string | undefined, fallback: number): number {
  if (v === undefined || v === '') return fallback
  const n = Number.parseInt(v, 10)
  return Number.isFinite(n) ? n : fallback
}

function parseBoolValue(v: string | undefined, fallback: boolean): boolean {
  if (v === undefined || v === '') return fallback
  return ['true', '1', 'yes'].includes(v.toLowerCase())
}

function parsePositiveInt(v: string | undefined, fallback: number, minimum = 1): number {
  return Math.max(minimum, parseIntValue(v, fallback))
}

export function loadConfig(overrides: Partial<Record<string, string>> = {}): AppConfig {
  const env = { ...process.env, ...overrides }
  const get = (k: string, fb: string) => {
    const v = env[k]
    return v === undefined || v === '' ? fb : v
  }
  const nodeEnv = get('NODE_ENV', 'development')
  const dataDir = resolve(get('DATA_DIR', './data'))
  const authStateDir = join(dataDir, 'whatsapp-auth')
  mkdirSync(authStateDir, { recursive: true, mode: 0o700 })
  try {
    chmodSync(dataDir, 0o700)
    chmodSync(authStateDir, 0o700)
  } catch {
    // Some mounted filesystems do not expose POSIX modes; access controls are
    // then provided by the container/host volume boundary.
  }

  const modelMode = get('MODEL_MODE', 'mock') === 'live' ? 'live' : 'mock'
  const cookieSecret = get('COOKIE_SECRET', 'dev-cookie-secret-change-me')
  const sessionTokenPepper = get('SESSION_TOKEN_PEPPER', 'dev-session-pepper-change-me')
  const accountDataEncryptionKey = get(
    'ACCOUNT_DATA_ENCRYPTION_KEY',
    'dev-account-data-key-change-me'
  )

  if (
    nodeEnv === 'production' &&
    (cookieSecret === 'dev-cookie-secret-change-me' ||
      sessionTokenPepper === 'dev-session-pepper-change-me' ||
      accountDataEncryptionKey === 'dev-account-data-key-change-me')
  ) {
    throw new Error(
      'Production requires explicit COOKIE_SECRET, SESSION_TOKEN_PEPPER, and ACCOUNT_DATA_ENCRYPTION_KEY values.'
    )
  }

  // Live mode requires an API key; mock mode must work with none.
  const apiKey = get('LLM_API_KEY', '')
  if (modelMode === 'live' && !apiKey) {
    throw new Error('MODEL_MODE=live requires LLM_API_KEY. Set it, or run with MODEL_MODE=mock.')
  }
  if (modelMode === 'live' && !get('LLM_TEXT_MODEL', '')) {
    throw new Error('MODEL_MODE=live requires LLM_TEXT_MODEL.')
  }

  const emailMode = get('EMAIL_MODE', 'mock') === 'resend' ? 'resend' : 'mock'
  const resendApiKey = get('RESEND_API_KEY', '')
  const emailFrom = get('EMAIL_FROM', '')
  if (emailMode === 'resend' && (!resendApiKey || !emailFrom)) {
    throw new Error('EMAIL_MODE=resend requires RESEND_API_KEY and EMAIL_FROM.')
  }

  return {
    env: nodeEnv,
    port: parseIntValue(env.PORT, 3000),
    host: get('HOST', '0.0.0.0'),
    publicOrigin: get('PUBLIC_ORIGIN', 'http://localhost:3000'),
    dataDir,
    sqlitePath: join(dataDir, 'kakisteps.sqlite'),
    authStateDir,
    publicDir:
      get('PUBLIC_DIR', '') || (nodeEnv === 'production' ? resolve('apps/web/dist') : null),
    cookieSecret,
    sessionTokenPepper,
    accountDataEncryptionKey,
    ownerSessionTtlHours: parsePositiveInt(env.OWNER_SESSION_TTL_HOURS, 72),
    loginSessionTtlDays: parsePositiveInt(env.LOGIN_SESSION_TTL_DAYS, 30),
    cookieSecure: parseBoolValue(env.COOKIE_SECURE, nodeEnv === 'production'),
    modelMode,
    llm: {
      provider: get('LLM_PROVIDER', 'openai-compatible'),
      baseUrl: get('LLM_BASE_URL', 'https://tokenhub-intl.tencentmaas.com/v1'),
      apiKey,
      textModel: get('LLM_TEXT_MODEL', ''),
      visionModel: get('LLM_VISION_MODEL', 'hy-vision-2.0-instruct'),
      timeoutMs: parsePositiveInt(env.LLM_TIMEOUT_MS, 30_000, 100),
      maxConcurrency: parsePositiveInt(env.LLM_MAX_CONCURRENCY, 2),
      enableJsonSchema: parseBoolValue(env.LLM_ENABLE_JSON_SCHEMA, false)
    },
    maxImageBytes: parsePositiveInt(env.MAX_IMAGE_BYTES, 5 * 1024 * 1024, 1024),
    maxAnalysisQueue: parsePositiveInt(env.MAX_ANALYSIS_QUEUE, 50),
    minTextLength: parsePositiveInt(env.MIN_TEXT_LENGTH, 6),
    rateLimitMax: parsePositiveInt(env.RATE_LIMIT_MAX, 60),
    whatsappMode: get('WHATSAPP_MODE', 'real') === 'fake' ? 'fake' : 'real',
    enableDemoControls:
      nodeEnv !== 'production' &&
      get('WHATSAPP_MODE', 'real') === 'fake' &&
      parseBoolValue(env.ENABLE_DEMO_CONTROLS, nodeEnv !== 'production'),
    email: {
      mode: emailMode,
      resendApiKey,
      from: emailFrom,
      replyTo: get('EMAIL_REPLY_TO', ''),
      timeoutMs: parsePositiveInt(env.EMAIL_TIMEOUT_MS, 10_000, 100)
    }
  }
}

/** Names of env vars that are safe to show in health output (no secrets). */
export const PUBLIC_ENV_KEYS = [
  'NODE_ENV',
  'PORT',
  'PUBLIC_ORIGIN',
  'DATA_DIR',
  'MODEL_MODE',
  'LLM_PROVIDER',
  'LLM_BASE_URL',
  'LLM_TEXT_MODEL',
  'LLM_VISION_MODEL',
  'LLM_TIMEOUT_MS',
  'LLM_MAX_CONCURRENCY',
  'LLM_ENABLE_JSON_SCHEMA',
  'RATE_LIMIT_MAX',
  'EMAIL_MODE',
  'EMAIL_TIMEOUT_MS',
  'WHATSAPP_MODE',
  'ENABLE_DEMO_CONTROLS'
] as const
