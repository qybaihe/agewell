import {
  AccountSummaryListSchema,
  AccountSummarySchema,
  AlertPageSchema,
  AlertSchema,
  AnalyseImageResponseSchema,
  AnalyseTextResponseSchema,
  ApiErrorSchema,
  DemoFixtureListSchema,
  EmailDeliveryResponseSchema,
  HealthResponseSchema,
  OkResponseSchema,
  SessionCreateResponseSchema,
  SessionSummarySchema,
  TrustedContactListSchema,
  TrustedContactSchema,
  type AccountSummary,
  type ActionAnalysisResult,
  type Alert,
  type AlertPage,
  type AnalysisOutcome,
  type ApiError,
  type DemoFixture,
  type EmailDeliveryResponse,
  type HealthResponse,
  type Language,
  type SessionSummary,
  type TrustedContact
} from '@kakisteps/domain'

interface Parser<T> {
  parse(value: unknown): T
}

export interface AlertQuery {
  limit?: number
  before?: string
  risk?: 'medium' | 'high'
  status?: 'all' | 'open' | 'dismissed'
}

export class ApiClientError extends Error {
  readonly status: number
  readonly code: string
  readonly issues: ApiError['issues']

  constructor(status: number, body: ApiError) {
    super(body.message)
    this.name = 'ApiClientError'
    this.status = status
    this.code = body.error
    this.issues = body.issues
  }
}

let recoveryPromise: Promise<void> | null = null

async function createSessionRaw(): Promise<void> {
  const response = await fetch('/api/v1/session', {
    method: 'POST',
    credentials: 'include',
    headers: { accept: 'application/json' }
  })
  if (!response.ok) throw await toApiError(response)
  SessionCreateResponseSchema.parse(await response.json())
}

async function recoverSessionOnce(): Promise<void> {
  recoveryPromise ??= createSessionRaw().finally(() => {
    recoveryPromise = null
  })
  await recoveryPromise
}

async function toApiError(response: Response): Promise<ApiClientError> {
  let value: unknown = null
  try {
    value = await response.json()
  } catch {
    value = null
  }
  const parsed = ApiErrorSchema.safeParse(value)
  return new ApiClientError(
    response.status,
    parsed.success
      ? parsed.data
      : {
          error: response.status === 429 ? 'rate_limited' : 'request_failed',
          message: response.statusText || 'The request could not be completed.'
        }
  )
}

async function request<T>(
  path: string,
  schema: Parser<T>,
  init: RequestInit = {},
  canRecover = true
): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set('accept', 'application/json')
  if (init.body !== undefined && !(init.body instanceof FormData)) {
    headers.set('content-type', 'application/json')
  }
  const response = await fetch(path, { ...init, headers, credentials: 'include' })
  const isSessionCreation = path === '/api/v1/session' && init.method === 'POST'
  if (response.status === 401 && canRecover && !isSessionCreation) {
    await recoverSessionOnce()
    return request(path, schema, init, false)
  }
  if (!response.ok) throw await toApiError(response)
  return schema.parse(await response.json())
}

function jsonBody(value: unknown): string {
  return JSON.stringify(value)
}

export const api = {
  createSession: () =>
    request('/api/v1/session', SessionCreateResponseSchema, { method: 'POST' }, false),
  getSession: () => request('/api/v1/session', SessionSummarySchema),
  saveConsent: (version = 1) =>
    request('/api/v1/session/consent', OkResponseSchema, {
      method: 'POST',
      body: jsonBody({ version })
    }),
  updateSettings: (settings: { language?: Language; speechEnabled?: boolean }) =>
    request('/api/v1/session/settings', OkResponseSchema, {
      method: 'PUT',
      body: jsonBody(settings)
    }),
  eraseSession: () => request('/api/v1/session', OkResponseSchema, { method: 'DELETE' }),
  register: (email: string, password: string) =>
    request('/api/v1/auth/register', OkResponseSchema, {
      method: 'POST',
      body: jsonBody({ email, password })
    }),
  login: (email: string, password: string) =>
    request('/api/v1/auth/login', OkResponseSchema, {
      method: 'POST',
      body: jsonBody({ email, password })
    }),
  logout: () => request('/api/v1/auth/logout', OkResponseSchema, { method: 'POST' }),
  updateChildEmail: (childEmail: string | null) =>
    request('/api/v1/auth/child-email', OkResponseSchema, {
      method: 'PUT',
      body: jsonBody({ childEmail })
    }),

  analyseText: (text: string, language: Language, signal?: AbortSignal) =>
    request('/api/v1/analyse/text', AnalyseTextResponseSchema, {
      method: 'POST',
      body: jsonBody({ text, language }),
      signal
    }),
  analyseImage: (imageDataUrl: string, text: string, language: Language, signal?: AbortSignal) =>
    request('/api/v1/analyse/image', AnalyseImageResponseSchema, {
      method: 'POST',
      body: jsonBody({ imageDataUrl, text, language }),
      signal
    }),
  emailAnalysis: (result: ActionAnalysisResult, language: Language) =>
    request('/api/v1/email/analysis', EmailDeliveryResponseSchema, {
      method: 'POST',
      body: jsonBody({ result, language })
    }),
  getDemoFixtures: () => request('/api/v1/demo-fixtures', DemoFixtureListSchema),

  getHealth: () => request('/health', HealthResponseSchema, {}, false),
  listAccounts: () => request('/api/v1/whatsapp/accounts', AccountSummaryListSchema),
  createAccount: (label: string) =>
    request('/api/v1/whatsapp/accounts', AccountSummarySchema, {
      method: 'POST',
      body: jsonBody({ label })
    }),
  connectAccount: (accountId: string) =>
    request(
      `/api/v1/whatsapp/accounts/${encodeURIComponent(accountId)}/connect`,
      OkResponseSchema,
      {
        method: 'POST'
      }
    ),
  pauseAccount: (accountId: string) =>
    request(`/api/v1/whatsapp/accounts/${encodeURIComponent(accountId)}/pause`, OkResponseSchema, {
      method: 'POST'
    }),
  resumeAccount: (accountId: string) =>
    request(`/api/v1/whatsapp/accounts/${encodeURIComponent(accountId)}/resume`, OkResponseSchema, {
      method: 'POST'
    }),
  unlinkAccount: (accountId: string) =>
    request(`/api/v1/whatsapp/accounts/${encodeURIComponent(accountId)}/link`, OkResponseSchema, {
      method: 'DELETE'
    }),
  deleteAccount: (accountId: string) =>
    request(`/api/v1/whatsapp/accounts/${encodeURIComponent(accountId)}`, OkResponseSchema, {
      method: 'DELETE'
    }),

  listAlerts: (query: AlertQuery = {}) => {
    const params = new URLSearchParams()
    if (query.limit) params.set('limit', String(query.limit))
    if (query.before) params.set('before', query.before)
    if (query.risk) params.set('risk', query.risk)
    if (query.status && query.status !== 'all') params.set('status', query.status)
    const suffix = params.size > 0 ? `?${params.toString()}` : ''
    return request(`/api/v1/alerts${suffix}`, AlertPageSchema)
  },
  getAlert: (alertId: string) =>
    request(`/api/v1/alerts/${encodeURIComponent(alertId)}`, AlertSchema),
  dismissAlert: (alertId: string, falsePositive: boolean) =>
    request(`/api/v1/alerts/${encodeURIComponent(alertId)}/dismiss`, OkResponseSchema, {
      method: 'POST',
      body: jsonBody({ falsePositive })
    }),
  emailAlert: (alertId: string, language: Language) =>
    request(`/api/v1/alerts/${encodeURIComponent(alertId)}/email`, EmailDeliveryResponseSchema, {
      method: 'POST',
      body: jsonBody({ language })
    }),
  purgeAlerts: () => request('/api/v1/alerts', OkResponseSchema, { method: 'DELETE' }),

  listTrustedContacts: (accountId: string) =>
    request(
      `/api/v1/whatsapp/accounts/${encodeURIComponent(accountId)}/trusted-contacts`,
      TrustedContactListSchema
    ),
  addTrustedContact: (accountId: string, input: { number: string; label: string }) =>
    request(
      `/api/v1/whatsapp/accounts/${encodeURIComponent(accountId)}/trusted-contacts`,
      TrustedContactSchema,
      { method: 'POST', body: jsonBody(input) }
    ),
  deleteTrustedContact: (accountId: string, contactId: string) =>
    request(
      `/api/v1/whatsapp/accounts/${encodeURIComponent(accountId)}/trusted-contacts/${encodeURIComponent(contactId)}`,
      OkResponseSchema,
      { method: 'DELETE' }
    ),

  simulateScan: () => request('/api/v1/dev/simulate-scan', OkResponseSchema, { method: 'POST' }),
  injectFixture: (fixture: 'safe' | 'scam_text' | 'scam_image') =>
    request('/api/v1/dev/inject-message', OkResponseSchema, {
      method: 'POST',
      body: jsonBody({ fixture })
    })
}

export type {
  AccountSummary,
  Alert,
  AlertPage,
  AnalysisOutcome,
  DemoFixture,
  EmailDeliveryResponse,
  HealthResponse,
  SessionSummary,
  TrustedContact
}
