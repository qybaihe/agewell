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
  /** Optional private HTTP(S) proxy used by the real Baileys transport. */
  whatsappProxyUrl: string
  enableDemoControls: boolean
  email: {
    mode: 'disabled' | 'mock' | 'resend'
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

function parseMode<T extends string>(key: string, value: string, allowed: readonly T[]): T {
  if (!allowed.includes(value as T)) {
    throw new Error(`${key} must be one of: ${allowed.join(', ')}.`)
  }
  return value as T
}

function isPlaceholderSecret(value: string): boolean {
  return /(?:change[-_ ]?me|replace[-_ ]?with|placeholder|example|your[-_ ])/i.test(value)
}

function assertProductionSecret(name: string, value: string): void {
  if (value.length < 32 || isPlaceholderSecret(value)) {
    throw new Error(
      `Production requires a non-placeholder ${name} value of at least 32 characters.`
    )
  }
}

export function loadConfig(overrides: Partial<Record<string, string>> = {}): AppConfig {
  const env = { ...process.env, ...overrides }
  const get = (k: string, fb: string) => {
    const v = env[k]
    return v === undefined || v === '' ? fb : v
  }
  const nodeEnv = get('NODE_ENV', 'development')
  const isProduction = nodeEnv === 'production'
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

  const modelMode = parseMode('MODEL_MODE', get('MODEL_MODE', isProduction ? 'live' : 'mock'), [
    'mock',
    'live'
  ] as const)
  const whatsappMode = parseMode('WHATSAPP_MODE', get('WHATSAPP_MODE', 'real'), [
    'real',
    'fake'
  ] as const)
  const whatsappProxyUrl = get('WHATSAPP_PROXY_URL', '')
  const emailMode = parseMode(
    'EMAIL_MODE',
    get('EMAIL_MODE', isProduction ? 'disabled' : 'mock'),
    ['disabled', 'mock', 'resend'] as const
  )
  const cookieSecret = get('COOKIE_SECRET', 'dev-cookie-secret-change-me')
  const sessionTokenPepper = get('SESSION_TOKEN_PEPPER', 'dev-session-pepper-change-me')
  const accountDataEncryptionKey = get(
    'ACCOUNT_DATA_ENCRYPTION_KEY',
    'dev-account-data-key-change-me'
  )
  const publicOrigin = get('PUBLIC_ORIGIN', isProduction ? '' : 'http://localhost:3000')

  if (isProduction) {
    assertProductionSecret('COOKIE_SECRET', cookieSecret)
    assertProductionSecret('SESSION_TOKEN_PEPPER', sessionTokenPepper)
    assertProductionSecret('ACCOUNT_DATA_ENCRYPTION_KEY', accountDataEncryptionKey)
    if (modelMode !== 'live' || whatsappMode !== 'real' || emailMode === 'mock') {
      throw new Error(
        'Production requires MODEL_MODE=live, WHATSAPP_MODE=real, and EMAIL_MODE=disabled or resend; mock/fake adapters are test-only.'
      )
    }
    if (!parseBoolValue(env.COOKIE_SECURE, true)) {
      throw new Error('Production requires COOKIE_SECURE=true.')
    }
    if (!publicOrigin.startsWith('https://') || isPlaceholderSecret(publicOrigin)) {
      throw new Error('Production requires an HTTPS PUBLIC_ORIGIN.')
    }
  }

  if (whatsappProxyUrl) {
    try {
      const proxyUrl = new URL(whatsappProxyUrl)
      if (!['http:', 'https:'].includes(proxyUrl.protocol)) throw new Error('unsupported protocol')
    } catch {
      throw new Error('WHATSAPP_PROXY_URL must be a valid HTTP(S) proxy URL.')
    }
  }

  // Live mode fails closed when either text or vision credentials are absent.
  const apiKey = get('LLM_API_KEY', '')
  const textModel = get('LLM_TEXT_MODEL', '')
  const visionModel = get('LLM_VISION_MODEL', '')
  const baseUrl = get('LLM_BASE_URL', 'https://tokenhub-intl.tencentmaas.com/v1')
  if (modelMode === 'live' && !apiKey) {
    throw new Error('MODEL_MODE=live requires LLM_API_KEY. Set it, or run with MODEL_MODE=mock.')
  }
  if (modelMode === 'live' && !textModel) {
    throw new Error('MODEL_MODE=live requires LLM_TEXT_MODEL.')
  }
  if (modelMode === 'live' && !visionModel) {
    throw new Error('MODEL_MODE=live requires LLM_VISION_MODEL.')
  }
  if (
    isProduction &&
    (isPlaceholderSecret(apiKey) ||
      isPlaceholderSecret(textModel) ||
      isPlaceholderSecret(visionModel))
  ) {
    throw new Error('Production requires non-placeholder model credentials and model IDs.')
  }
  try {
    const parsedBaseUrl = new URL(baseUrl)
    if (isProduction && parsedBaseUrl.protocol !== 'https:') throw new Error('not https')
  } catch {
    throw new Error('Production requires a valid HTTPS LLM_BASE_URL.')
  }

  const resendApiKey = get('RESEND_API_KEY', '')
  const emailFrom = get('EMAIL_FROM', '')
  if (emailMode === 'resend' && (!resendApiKey || !emailFrom)) {
    throw new Error('EMAIL_MODE=resend requires RESEND_API_KEY and EMAIL_FROM.')
  }
  if (
    isProduction &&
    (isPlaceholderSecret(resendApiKey) ||
      isPlaceholderSecret(emailFrom) ||
      /@(?:example\.com|your[-_.])/i.test(emailFrom))
  ) {
    throw new Error('Production requires real Resend credentials and a verified EMAIL_FROM domain.')
  }

  return {
    env: nodeEnv,
    port: parseIntValue(env.PORT, 3000),
    host: get('HOST', '0.0.0.0'),
    publicOrigin,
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
    cookieSecure: parseBoolValue(env.COOKIE_SECURE, isProduction),
    modelMode,
    llm: {
      provider: get('LLM_PROVIDER', 'openai-compatible'),
      baseUrl,
      apiKey,
      textModel,
      visionModel,
      timeoutMs: parsePositiveInt(env.LLM_TIMEOUT_MS, 30_000, 100),
      maxConcurrency: parsePositiveInt(env.LLM_MAX_CONCURRENCY, 2),
      enableJsonSchema: parseBoolValue(env.LLM_ENABLE_JSON_SCHEMA, false)
    },
    maxImageBytes: parsePositiveInt(env.MAX_IMAGE_BYTES, 5 * 1024 * 1024, 1024),
    maxAnalysisQueue: parsePositiveInt(env.MAX_ANALYSIS_QUEUE, 50),
    minTextLength: parsePositiveInt(env.MIN_TEXT_LENGTH, 6),
    rateLimitMax: parsePositiveInt(env.RATE_LIMIT_MAX, 60),
    whatsappMode,
    whatsappProxyUrl,
    enableDemoControls:
      !isProduction &&
      whatsappMode === 'fake' &&
      parseBoolValue(env.ENABLE_DEMO_CONTROLS, !isProduction),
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
