import { mkdirSync } from 'node:fs'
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
  ownerSessionTtlHours: number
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
  /** When true, the fake Baileys adapter is used instead of a real socket. */
  whatsappMode: 'real' | 'fake'
}

function envStr(key: string, fallback: string): string {
  const v = process.env[key]
  return v === undefined || v === '' ? fallback : v
}

function envInt(key: string, fallback: number): number {
  const v = process.env[key]
  if (v === undefined || v === '') return fallback
  const n = Number.parseInt(v, 10)
  return Number.isFinite(n) ? n : fallback
}

function envBool(key: string, fallback: boolean): boolean {
  const v = process.env[key]
  if (v === undefined || v === '') return fallback
  return v === 'true' || v === '1' || v === 'yes'
}

export function loadConfig(overrides: Partial<Record<string, string>> = {}): AppConfig {
  const env = { ...process.env, ...overrides }
  const get = (k: string, fb: string) => {
    const v = env[k]
    return v === undefined || v === '' ? fb : v
  }
  const dataDir = resolve(get('DATA_DIR', './data'))
  const authStateDir = join(dataDir, 'whatsapp-auth')
  mkdirSync(authStateDir, { recursive: true })

  const modelMode = get('MODEL_MODE', 'mock') === 'live' ? 'live' : 'mock'

  // Live mode requires an API key; mock mode must work with none.
  const apiKey = get('LLM_API_KEY', '')
  if (modelMode === 'live' && !apiKey) {
    throw new Error(
      'MODEL_MODE=live requires LLM_API_KEY. Set it, or run with MODEL_MODE=mock.'
    )
  }

  return {
    env: get('NODE_ENV', 'development'),
    port: envInt('PORT', 3000),
    host: get('HOST', '0.0.0.0'),
    publicOrigin: get('PUBLIC_ORIGIN', 'http://localhost:3000'),
    dataDir,
    sqlitePath: join(dataDir, 'kakisteps.sqlite'),
    authStateDir,
    publicDir:
      get('PUBLIC_DIR', '') ||
      (process.env.NODE_ENV === 'production' ? resolve('web-dist') : null),
    cookieSecret: get('COOKIE_SECRET', 'dev-cookie-secret-change-me'),
    sessionTokenPepper: get('SESSION_TOKEN_PEPPER', 'dev-session-pepper-change-me'),
    ownerSessionTtlHours: envInt('OWNER_SESSION_TTL_HOURS', 72),
    cookieSecure: get('COOKIE_SECURE', 'false') === 'true',
    modelMode,
    llm: {
      provider: get('LLM_PROVIDER', 'openai-compatible'),
      baseUrl: get('LLM_BASE_URL', 'https://tokenhub-intl.tencentmaas.com/v1'),
      apiKey,
      textModel: get('LLM_TEXT_MODEL', ''),
      visionModel: get('LLM_VISION_MODEL', 'hy-vision-2.0-instruct'),
      timeoutMs: envInt('LLM_TIMEOUT_MS', 30_000),
      maxConcurrency: envInt('LLM_MAX_CONCURRENCY', 2),
      enableJsonSchema: get('LLM_ENABLE_JSON_SCHEMA', 'false') === 'true'
    },
    maxImageBytes: envInt('MAX_IMAGE_BYTES', 5 * 1024 * 1024),
    maxAnalysisQueue: envInt('MAX_ANALYSIS_QUEUE', 50),
    minTextLength: envInt('MIN_TEXT_LENGTH', 6),
    whatsappMode: get('WHATSAPP_MODE', 'real') === 'fake' ? 'fake' : 'real'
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
  'WHATSAPP_MODE'
] as const
