import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from './app'
import { AppProviders } from './providers'

const SESSION_ID = '11111111-1111-4111-8111-111111111111'

class QuietWebSocket extends EventTarget {
  static readonly CONNECTING = 0
  static readonly OPEN = 1
  static readonly CLOSING = 2
  static readonly CLOSED = 3
  readyState = QuietWebSocket.OPEN
  close(): void {
    this.readyState = QuietWebSocket.CLOSED
  }
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' }
  })
}

function renderPath(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppProviders>
        <App />
      </AppProviders>
    </MemoryRouter>
  )
}

describe('application routes and live product copy', () => {
  let language: 'en' | 'zh-CN'
  let consentGiven: boolean
  let userAccount: { email: string; childEmail: string | null; createdAt: string } | null
  let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>

  beforeEach(() => {
    language = 'en'
    consentGiven = false
    userAccount = null
    vi.stubGlobal('WebSocket', QuietWebSocket)
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn(() => 'blob:test-preview')
    })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
    fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const path = String(input)
      const method = init?.method ?? 'GET'
      if (path === '/api/v1/session' && method === 'POST') {
        return json({ sessionId: SESSION_ID, createdAt: '2026-08-09T00:00:00.000Z' })
      }
      if (path === '/api/v1/session' && method === 'GET') {
        return json({
          sessionId: SESSION_ID,
          consentGiven,
          consentVersion: consentGiven ? 1 : null,
          consentAt: consentGiven ? '2026-08-09T00:00:00.000Z' : null,
          language,
          speechEnabled: false,
          userAccount,
          whatsappAccount: null
        })
      }
      if (path === '/api/v1/auth/register' && method === 'POST') {
        const body = JSON.parse(String(init?.body)) as { email: string }
        userAccount = {
          email: body.email.toLowerCase(),
          childEmail: null,
          createdAt: '2026-08-09T00:00:00.000Z'
        }
        return json({ ok: true })
      }
      if (path === '/api/v1/auth/child-email' && method === 'PUT') {
        const body = JSON.parse(String(init?.body)) as { childEmail: string | null }
        if (userAccount) userAccount = { ...userAccount, childEmail: body.childEmail }
        return json({ ok: true })
      }
      if (path === '/api/v1/session/settings' && method === 'PUT') {
        const body = JSON.parse(String(init?.body)) as { language?: 'en' | 'zh-CN' }
        language = body.language ?? language
        return json({ ok: true })
      }
      if (path === '/api/v1/session/consent' && method === 'POST') {
        consentGiven = true
        return json({ ok: true })
      }
      if (path.startsWith('/api/v1/alerts')) return json({ alerts: [], nextCursor: null })
      if (path === '/api/v1/whatsapp/accounts') return json([])
      if (path === '/health') {
        return json({
          ok: true,
          uptime: 1,
          database: true,
          dataVolume: true,
          model: { mode: 'mock', ok: true, provider: 'mock', detail: null },
          whatsapp: 'idle',
          demoControls: true
        })
      }
      if (path === '/api/v1/analyse/text') {
        return json({
          status: 'ok',
          result: {
            kind: 'suspicious_message',
            risk: 'high',
            title: 'Possible scam message',
            simpleSummary: 'The message asks for an OTP.',
            nextStep: 'Stop and call your bank using the number on your card.',
            deadline: null,
            location: null,
            evidence: ['It asks for an OTP.'],
            actions: ['call_1799', 'share_family'],
            officialUrl: null,
            confidence: 0.96
          }
        })
      }
      return json({ error: 'not_found', message: `Unhandled test request: ${method} ${path}` }, 404)
    })
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => vi.unstubAllGlobals())

  it('keeps language choice inside Settings instead of the global app chrome', async () => {
    const user = userEvent.setup()
    renderPath('/')
    expect(await screen.findByRole('link', { name: /Take a photo/ })).toHaveAttribute(
      'href',
      '/analyse/camera'
    )
    expect(screen.getByRole('navigation', { name: 'Primary navigation' })).toBeVisible()
    expect(screen.queryByRole('button', { name: '中文' })).not.toBeInTheDocument()
    await user.click(screen.getAllByRole('link', { name: 'Settings' })[0]!)
    expect(await screen.findByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
    await user.click(screen.getByRole('radio', { name: '简体中文' }))
    expect(await screen.findByRole('heading', { level: 1, name: '设置' })).toBeVisible()
    await waitFor(() => expect(language).toBe('zh-CN'))
  })

  it('validates short manual text before sending any content', async () => {
    const user = userEvent.setup()
    renderPath('/analyse/text')
    const input = await screen.findByLabelText('Message text')
    await user.type(input, 'Too short')
    await user.click(screen.getByRole('button', { name: 'Analyse text' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/too short/i)
    expect(fetchMock.mock.calls.some(([path]) => String(path) === '/api/v1/analyse/text')).toBe(
      false
    )
  })

  it('runs consent, progress, and high-risk result through the typed API', async () => {
    const user = userEvent.setup()
    renderPath('/analyse/text')
    await user.type(
      await screen.findByLabelText('Message text'),
      'URGENT: Send the bank your OTP immediately or your account will be closed.'
    )
    await user.click(screen.getByRole('button', { name: 'Analyse text' }))
    await user.click(await screen.findByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: 'Agree and analyse' }))
    expect(await screen.findByLabelText('High risk')).toBeVisible()
    expect(screen.getByRole('heading', { name: /Stop\./ })).toBeVisible()
    expect(fetchMock.mock.calls.some(([path]) => String(path) === '/api/v1/analyse/text')).toBe(
      true
    )
  })

  it('starts later checks immediately after the one-time cloud consent', async () => {
    consentGiven = true
    const user = userEvent.setup()
    renderPath('/analyse/text')
    await user.type(
      await screen.findByLabelText('Message text'),
      'URGENT: Send the bank your OTP immediately or your account will be closed.'
    )
    await user.click(screen.getByRole('button', { name: 'Analyse text' }))

    expect(await screen.findByLabelText('High risk')).toBeVisible()
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Allow secure cloud analysis' })
    ).not.toBeInTheDocument()
  })

  it('shows image validation and a route-level 404 without leaking prototype pages', async () => {
    const view = renderPath('/analyse/upload')
    const input = (await screen.findByRole('button', { name: 'Choose image' }))
      .closest('.dropzone')
      ?.querySelector('input')
    expect(input).toBeInstanceOf(HTMLInputElement)
    fireEvent.change(input as HTMLInputElement, {
      target: { files: [new File(['not image'], 'letter.pdf', { type: 'application/pdf' })] }
    })
    expect(screen.getByRole('alert')).toHaveTextContent(/Format not supported/)
    view.unmount()

    renderPath('/not-a-real-page')
    expect(await screen.findByRole('heading', { name: /page doesn’t exist/ })).toBeVisible()
    expect(screen.queryByText(/Prototype index|Screen map|Open Design/i)).not.toBeInTheDocument()
  })

  it('maps the HTTP 429 route to the dedicated rate-limit recovery state', async () => {
    renderPath('/error/rate-limit')
    expect(
      await screen.findByRole('heading', { name: 'A short pause between checks' })
    ).toBeVisible()
    expect(screen.getByRole('link', { name: 'Try again in a minute' })).toHaveAttribute(
      'href',
      '/analyse/progress'
    )
  })

  it('keeps the current screen visible while an offline banner reports connectivity', async () => {
    renderPath('/')
    expect(await screen.findByRole('link', { name: /Take a photo/ })).toBeVisible()

    fireEvent(window, new Event('offline'))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You are offline. Checks and live alerts will resume when the connection returns.'
    )
    expect(screen.getByRole('link', { name: /Take a photo/ })).toBeVisible()

    fireEvent(window, new Event('online'))
    await waitFor(() => expect(screen.queryByText(/You are offline/)).not.toBeInTheDocument())
  })

  it('registers into the compact home and saves a child email', async () => {
    const user = userEvent.setup()
    renderPath('/account/register')
    await user.type(await screen.findByLabelText('Email address'), 'Parent@Example.com')
    await user.type(screen.getByLabelText('Password'), 'long-password-42')
    await user.type(screen.getByLabelText('Confirm password'), 'long-password-42')
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('link', { name: /Take a photo/ })).toHaveAttribute(
      'href',
      '/analyse/camera'
    )
    expect(screen.getByText('parent@example.com')).toBeVisible()
    await user.click(screen.getByRole('link', { name: /Add a family email/ }))
    expect(await screen.findByRole('heading', { name: 'Your KakiSteps account' })).toBeVisible()
    expect(screen.getByText('parent@example.com')).toBeVisible()
    await user.type(screen.getByLabelText('Child or caregiver email'), 'daughter@example.net')
    await user.click(screen.getByRole('button', { name: 'Save family email' }))
    expect(await screen.findByText('Family email saved.')).toBeVisible()
    await waitFor(() => expect(userAccount?.childEmail).toBe('daughter@example.net'))
  })
})
