import type {
  AlertPage,
  AnalysisOutcome,
  DemoFixture,
  Language,
  SessionSummary
} from '@kakisteps/domain'

/**
 * Same-origin API client. The anonymous owner session lives in a Secure +
 * HttpOnly cookie, so every request is sent with `credentials: 'include'`.
 */

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'include',
    headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
    ...init
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    const err = new Error((body as { error?: string }).error ?? `http_${res.status}`) as Error & {
      status?: number
    }
    err.status = res.status
    throw err
  }
  return (await res.json()) as T
}

/**
 * Ensure a session exists. POST /session is idempotent — it restores the
 * existing session when a valid cookie is present, or creates a new one.
 */
export async function ensureSession(): Promise<{ sessionId: string }> {
  return request<{ sessionId: string }>('/api/v1/session', { method: 'POST', body: '{}' })
}

export async function getSession(): Promise<SessionSummary> {
  return request<SessionSummary>('/api/v1/session')
}

export async function recordConsent(version = 1): Promise<{ ok: true }> {
  return request('/api/v1/session/consent', { method: 'POST', body: JSON.stringify({ version }) })
}

export async function updateSettings(input: {
  language?: Language
  speechEnabled?: boolean
}): Promise<{ ok: true }> {
  return request('/api/v1/session/settings', { method: 'PUT', body: JSON.stringify(input) })
}

export async function eraseSession(): Promise<{ ok: true }> {
  return request('/api/v1/session', { method: 'DELETE' })
}

// --- manual analysis --------------------------------------------------------

export async function analyseText(text: string, language: Language): Promise<AnalysisOutcome> {
  return request('/api/v1/analyse/text', {
    method: 'POST',
    body: JSON.stringify({ text, language })
  })
}

export async function analyseImage(
  imageDataUrl: string,
  text: string,
  language: Language
): Promise<AnalysisOutcome> {
  return request('/api/v1/analyse/image', {
    method: 'POST',
    body: JSON.stringify({ imageDataUrl, text, language })
  })
}

export async function getDemoFixtures(): Promise<DemoFixture[]> {
  return request<DemoFixture[]>('/api/v1/demo-fixtures')
}

// --- whatsapp accounts ------------------------------------------------------

export async function createAccount(label: string): Promise<{ id: string }> {
  return request('/api/v1/whatsapp/accounts', { method: 'POST', body: JSON.stringify({ label }) })
}

export async function listAccounts(): Promise<
  Array<{
    id: string
    label: string
    maskedNumber: string | null
    status: string
    monitoringEnabled: boolean
  }>
> {
  return request('/api/v1/whatsapp/accounts')
}

export async function connectAccount(id: string): Promise<{ ok: true }> {
  return request(`/api/v1/whatsapp/accounts/${id}/connect`, { method: 'POST', body: '{}' })
}

export async function pauseAccount(id: string): Promise<{ ok: true }> {
  return request(`/api/v1/whatsapp/accounts/${id}/pause`, { method: 'POST', body: '{}' })
}

export async function resumeAccount(id: string): Promise<{ ok: true }> {
  return request(`/api/v1/whatsapp/accounts/${id}/resume`, { method: 'POST', body: '{}' })
}

export async function unlinkAccount(id: string): Promise<{ ok: true }> {
  return request(`/api/v1/whatsapp/accounts/${id}/link`, { method: 'DELETE' })
}

export async function deleteAccount(id: string): Promise<{ ok: true }> {
  return request(`/api/v1/whatsapp/accounts/${id}`, { method: 'DELETE' })
}

// --- alerts -----------------------------------------------------------------

export async function listAlerts(limit = 20, before?: string | null): Promise<AlertPage> {
  const params = new URLSearchParams({ limit: String(limit) })
  if (before) params.set('before', before)
  return request<AlertPage>(`/api/v1/alerts?${params.toString()}`)
}

export async function getAlert(id: string) {
  return request(`/api/v1/alerts/${id}`)
}

export async function dismissAlert(id: string, falsePositive: boolean): Promise<{ ok: true }> {
  return request(`/api/v1/alerts/${id}/dismiss`, {
    method: 'POST',
    body: JSON.stringify({ falsePositive })
  })
}

export async function purgeAlerts(): Promise<{ ok: true }> {
  return request('/api/v1/alerts', { method: 'DELETE' })
}

// --- trusted contacts -------------------------------------------------------

export async function listTrustedContacts(accountId: string) {
  return request<
    Array<{
      id: string
      whatsappAccountId: string
      normalisedDigits: string
      label: string
      createdAt: string
    }>
  >(`/api/v1/whatsapp/accounts/${accountId}/trusted-contacts`)
}

export async function addTrustedContact(
  accountId: string,
  number: string,
  label: string
): Promise<{ id: string }> {
  return request(`/api/v1/whatsapp/accounts/${accountId}/trusted-contacts`, {
    method: 'POST',
    body: JSON.stringify({ number, label })
  })
}

export async function deleteTrustedContact(accountId: string, contactId: string) {
  return request(`/api/v1/whatsapp/accounts/${accountId}/trusted-contacts/${contactId}`, {
    method: 'DELETE'
  })
}

// --- demo / dev (fake mode only) ---------------------------------------------

export async function simulateScan(): Promise<{ ok: true }> {
  return request('/api/v1/dev/simulate-scan', { method: 'POST', body: '{}' })
}

export async function injectMessage(input: {
  body?: string
  senderName?: string
  type?: 'chat' | 'image'
}): Promise<{ ok: true }> {
  return request('/api/v1/dev/inject-message', { method: 'POST', body: JSON.stringify(input) })
}
