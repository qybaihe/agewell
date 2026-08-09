import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const APP_URL = 'http://127.0.0.1:5210'
const ROOT = process.cwd()
const REFERENCE_ROOT = join(ROOT, 'design/reference/agewell')
const OUTPUT_ROOT = join(ROOT, 'output/playwright/frontend-fidelity')

const COMPARISON_STATES = [
  ['home', 'home.html'],
  ['analyze-choose', 'analyze-choose.html'],
  ['analyze-confirm', 'analyze-confirm.html'],
  ['analyze-progress', 'analyze-progress.html'],
  ['result-low', 'result-low.html'],
  ['result-medium', 'result-medium.html'],
  ['result-high', 'result-high.html'],
  ['result-uncertain', 'result-uncertain.html'],
  ['result-failed', 'result-failed.html'],
  ['guard-overview', 'guard-overview.html'],
  ['guard-consent', 'guard-consent.html'],
  ['qr-ready', 'qr-ready.html'],
  ['qr-expired', 'qr-expired.html'],
  ['qr-success', 'qr-success.html'],
  ['guard-dashboard', 'guard-dashboard.html'],
  ['guard-dashboard-paused', 'guard-dashboard-paused.html'],
  ['guard-dashboard-reconnecting', 'guard-dashboard-reconnecting.html'],
  ['guard-dashboard-reauth', 'guard-dashboard-reauth.html'],
  ['alerts', 'alerts.html'],
  ['alert-detail', 'alert-detail.html'],
  ['contacts-add', 'contacts-add.html'],
  ['settings', 'settings.html'],
  ['error-image', 'error-image.html'],
  ['error-offline', 'error-offline.html']
] as const

const COMPARISON_VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 }
] as const

const CORE_VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 600, height: 960 },
  { width: 820, height: 1180 },
  { width: 1024, height: 768 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 }
] as const

interface GeometryMetric {
  source: 'reference' | 'app' | 'core'
  state: string
  viewport: string
  clientWidth: number
  scrollWidth: number
  topbarHeight: number | null
  containerWidth: number | null
  headingFontSize: number | null
  headingLineHeight: number | null
  cardRadius: number | null
  cardPadding: number | null
  buttonHeight: number | null
  qrWidth: number | null
  resultColumns: string | null
}

interface GeometryComparison {
  state: string
  viewport: string
  topbarDelta: number | null
  containerDelta: number | null
  headingFontDelta: number | null
  cardRadiusDelta: number | null
  buttonHeightDelta: number | null
}

const metrics: GeometryMetric[] = []

function viewportKey(viewport: { width: number; height: number }): string {
  return `${viewport.width}x${viewport.height}`
}

async function getGeometry(
  page: Page,
  source: GeometryMetric['source'],
  state: string,
  viewport: string
): Promise<GeometryMetric> {
  return await page.evaluate(
    ({ metricSource, metricState, metricViewport }) => {
      const numberStyle = (selector: string, property: keyof CSSStyleDeclaration) => {
        const element = document.querySelector<HTMLElement>(selector)
        if (!element) return null
        const value = Number.parseFloat(String(getComputedStyle(element)[property]))
        return Number.isFinite(value) ? value : null
      }
      const width = (selector: string) =>
        document.querySelector<HTMLElement>(selector)?.getBoundingClientRect().width ?? null
      const height = (selector: string) =>
        document.querySelector<HTMLElement>(selector)?.getBoundingClientRect().height ?? null
      const resultGrid = document.querySelector<HTMLElement>('.result-grid')

      return {
        source: metricSource,
        state: metricState,
        viewport: metricViewport,
        clientWidth: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
        topbarHeight: height('.topbar'),
        containerWidth: width('main .container'),
        headingFontSize: numberStyle('main h1', 'fontSize'),
        headingLineHeight: numberStyle('main h1', 'lineHeight'),
        cardRadius: numberStyle('main .card', 'borderRadius'),
        cardPadding: numberStyle('main .card', 'paddingTop'),
        buttonHeight: height('main .btn'),
        qrWidth: width('main .qr-frame'),
        resultColumns: resultGrid ? getComputedStyle(resultGrid).gridTemplateColumns : null
      }
    },
    { metricSource: source, metricState: state, metricViewport: viewport }
  )
}

async function settle(page: Page): Promise<void> {
  await expect(page.locator('main')).toBeVisible()
  await page.evaluate(async () => await document.fonts.ready)
  await page.waitForTimeout(40)
}

async function capture(
  page: Page,
  source: GeometryMetric['source'],
  state: string,
  viewport: { width: number; height: number },
  directory: string
): Promise<void> {
  await settle(page)
  const key = viewportKey(viewport)
  const geometry = await getGeometry(page, source, state, key)
  expect(geometry.scrollWidth, `${source}/${key}/${state} overflow`).toBeLessThanOrEqual(
    geometry.clientWidth
  )
  if (geometry.topbarHeight !== null) expect(geometry.topbarHeight).toBeGreaterThanOrEqual(64)
  if (geometry.cardRadius !== null) expect(geometry.cardRadius).toBe(8)
  if (source !== 'reference' && geometry.buttonHeight !== null) {
    expect(geometry.buttonHeight).toBeGreaterThanOrEqual(48)
  }
  metrics.push(geometry)
  const target = join(OUTPUT_ROOT, directory, key)
  await mkdir(target, { recursive: true })
  await page.screenshot({ path: join(target, `${state}.png`), fullPage: true })
}

async function apiJson<T>(
  page: Page,
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  data?: unknown
): Promise<T> {
  const response = await page.request.fetch(`${APP_URL}${path}`, { method, data })
  expect(response.ok(), `${method} ${path}: ${response.status()}`).toBe(true)
  return (await response.json()) as T
}

async function createAppContext(
  browser: Browser,
  viewport: { width: number; height: number }
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    baseURL: APP_URL,
    viewport,
    reducedMotion: 'reduce',
    serviceWorkers: 'block'
  })
  await context.route('**/health', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: true,
        uptime: 1,
        database: true,
        dataVolume: true,
        model: { mode: 'mock', ok: true, provider: 'mock', detail: null },
        whatsapp: 'idle',
        demoControls: false
      })
    })
  })
  const page = await context.newPage()
  await page.goto('/')
  await expect(page.getByRole('link', { name: /Take a photo/ })).toBeVisible()
  return { context, page }
}

const progressOutcome = {
  status: 'ok',
  result: {
    kind: 'suspicious_message',
    risk: 'high',
    title: 'Possible scam message',
    simpleSummary: 'The message creates urgency and asks for an OTP.',
    nextStep: 'Stop and call your bank using the number on your card.',
    deadline: null,
    location: null,
    evidence: ['It asks for a private one-time password.'],
    actions: ['call_1799', 'share_family'],
    officialUrl: null,
    confidence: 0.96
  }
}

async function captureReferenceSet(
  browser: Browser,
  viewport: (typeof COMPARISON_VIEWPORTS)[number]
): Promise<void> {
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce' })
  const page = await context.newPage()
  for (const [state, file] of COMPARISON_STATES) {
    await page.goto(pathToFileURL(join(REFERENCE_ROOT, file)).href)
    await capture(page, 'reference', state, viewport, 'reference')
  }
  await context.close()
}

async function captureAppSet(
  browser: Browser,
  viewport: (typeof COMPARISON_VIEWPORTS)[number]
): Promise<void> {
  const { context, page } = await createAppContext(browser, viewport)

  await capture(page, 'app', 'home', viewport, 'app')
  await page.goto('/analyse')
  await capture(page, 'app', 'analyze-choose', viewport, 'app')

  await page.goto('/analyse/text')
  await page
    .getByLabel('Message text')
    .fill('URGENT: Send your OTP immediately or your bank account will be suspended.')
  await page.getByRole('button', { name: 'Review and analyse' }).click()
  await capture(page, 'app', 'analyze-confirm', viewport, 'app')
  await page.route('**/api/v1/analyse/text', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2_500))
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(progressOutcome)
    })
  })
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Start analysis' }).click()
  await expect(page.getByRole('heading', { name: 'Reading your content' })).toBeVisible()
  await capture(page, 'app', 'analyze-progress', viewport, 'app')
  await page.waitForURL('**/analyse/result')
  await page.unroute('**/api/v1/analyse/text')

  for (const state of ['low', 'medium', 'high', 'uncertain', 'failed'] as const) {
    await page.goto(`/analyse/result?designState=${state}`)
    await capture(page, 'app', `result-${state}`, viewport, 'app')
  }

  await page.goto('/guard/setup')
  await capture(page, 'app', 'guard-overview', viewport, 'app')
  await page.goto('/guard/setup/consent')
  await capture(page, 'app', 'guard-consent', viewport, 'app')

  await apiJson(page, 'POST', '/api/v1/session/consent', { version: 1 })
  const account = await apiJson<{ id: string }>(page, 'POST', '/api/v1/whatsapp/accounts', {
    label: 'Mum safety line'
  })
  await page.goto('/guard/setup/qr?designState=ready')
  await expect(page.getByRole('img', { name: /Linked Devices QR code/ })).toBeVisible()
  await capture(page, 'app', 'qr-ready', viewport, 'app')
  await page.goto('/guard/setup/qr?designState=expired')
  await expect(page.getByRole('heading', { name: 'This QR code has expired' })).toBeVisible()
  await capture(page, 'app', 'qr-expired', viewport, 'app')

  await apiJson(page, 'POST', '/api/v1/dev/simulate-scan')
  await page.goto('/guard/setup/success')
  await capture(page, 'app', 'qr-success', viewport, 'app')
  await page.goto('/guard')
  await capture(page, 'app', 'guard-dashboard', viewport, 'app')

  await apiJson(page, 'POST', `/api/v1/whatsapp/accounts/${account.id}/pause`)
  await page.goto('/guard')
  await capture(page, 'app', 'guard-dashboard-paused', viewport, 'app')
  await page.goto('/guard?designState=reconnecting')
  await capture(page, 'app', 'guard-dashboard-reconnecting', viewport, 'app')
  await page.goto('/guard?designState=reauth')
  await capture(page, 'app', 'guard-dashboard-reauth', viewport, 'app')

  await apiJson(page, 'POST', `/api/v1/whatsapp/accounts/${account.id}/resume`)
  await apiJson(page, 'POST', '/api/v1/dev/inject-message', { fixture: 'scam_text' })
  let alertId = ''
  await expect
    .poll(async () => {
      const response = await apiJson<{ alerts: Array<{ id: string }> }>(
        page,
        'GET',
        '/api/v1/alerts'
      )
      alertId = response.alerts[0]?.id ?? ''
      return response.alerts.length
    })
    .toBe(1)
  await page.goto('/guard/alerts')
  await capture(page, 'app', 'alerts', viewport, 'app')
  await page.goto(`/guard/alerts/${alertId}`)
  await capture(page, 'app', 'alert-detail', viewport, 'app')

  await page.goto('/settings/trusted-contacts/add')
  await capture(page, 'app', 'contacts-add', viewport, 'app')
  await page.goto('/settings')
  await capture(page, 'app', 'settings', viewport, 'app')
  await page.goto('/error/image?reason=size')
  await capture(page, 'app', 'error-image', viewport, 'app')
  await page.goto('/error/offline')
  await capture(page, 'app', 'error-offline', viewport, 'app')

  await context.close()
}

async function linkGuard(page: Page): Promise<void> {
  await apiJson(page, 'POST', '/api/v1/session/consent', { version: 1 })
  await apiJson(page, 'POST', '/api/v1/whatsapp/accounts', { label: 'Viewport safety line' })
  await page.goto('/guard/setup/qr')
  await expect(page.getByRole('img', { name: /Linked Devices QR code/ })).toBeVisible()
  await apiJson(page, 'POST', '/api/v1/dev/simulate-scan')
  await expect
    .poll(async () => (await page.request.get(`${APP_URL}/api/v1/whatsapp/accounts`)).json())
    .toBeTruthy()
  await page.goto('/guard')
  await expect(page.getByRole('heading', { name: 'Listening for new messages' })).toBeVisible()
}

async function captureCoreViewportMatrix(browser: Browser): Promise<void> {
  const { context, page } = await createAppContext(browser, CORE_VIEWPORTS[0])
  await linkGuard(page)
  const states = [
    ['home', '/'],
    ['analyse', '/analyse'],
    ['result-high', '/analyse/result?designState=high'],
    ['guard', '/guard']
  ] as const

  for (const viewport of CORE_VIEWPORTS) {
    await page.setViewportSize(viewport)
    for (const [state, path] of states) {
      await page.goto(path)
      await capture(page, 'core', state, viewport, 'core-viewports')
    }
    if (viewport.width === 360) {
      await page.goto('/settings')
      await page.getByRole('radio', { name: '简体中文' }).click()
      await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
      await page.goto('/')
      await capture(page, 'core', 'home-zh-CN', viewport, 'core-viewports')
      await page.goto('/settings')
      await page.getByRole('radio', { name: 'English' }).click()
      await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    }
  }
  await context.close()
}

function delta(left: number | null, right: number | null): number | null {
  return left === null || right === null ? null : Math.abs(left - right)
}

function buildComparisons(): GeometryComparison[] {
  return COMPARISON_VIEWPORTS.flatMap((viewport) =>
    COMPARISON_STATES.map(([state]) => {
      const key = viewportKey(viewport)
      const reference = metrics.find(
        (item) => item.source === 'reference' && item.state === state && item.viewport === key
      )
      const app = metrics.find(
        (item) => item.source === 'app' && item.state === state && item.viewport === key
      )
      if (!reference || !app) throw new Error(`Missing geometry pair for ${key}/${state}`)
      return {
        state,
        viewport: key,
        topbarDelta: delta(reference.topbarHeight, app.topbarHeight),
        containerDelta: delta(reference.containerWidth, app.containerWidth),
        headingFontDelta: delta(reference.headingFontSize, app.headingFontSize),
        cardRadiusDelta: delta(reference.cardRadius, app.cardRadius),
        buttonHeightDelta: delta(reference.buttonHeight, app.buttonHeight)
      }
    })
  )
}

function comparisonIndex(): string {
  const rows = COMPARISON_VIEWPORTS.flatMap((viewport) => {
    const key = viewportKey(viewport)
    return COMPARISON_STATES.map(
      ([state]) => `<section><h2>${state} · ${key}</h2><div class="pair">
<figure><figcaption>Reference</figcaption><img src="reference/${key}/${state}.png" alt="Reference ${state} at ${key}"></figure>
<figure><figcaption>React app</figcaption><img src="app/${key}/${state}.png" alt="React app ${state} at ${key}"></figure>
</div></section>`
    ).join('\n')
  }).join('\n')
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>KakiSteps SG fidelity evidence</title><style>
body{font-family:Inter,system-ui,sans-serif;margin:24px;color:#000}h1{margin-bottom:8px}section{border-top:1px solid #dbdbdb;padding:24px 0}.pair{display:grid;grid-template-columns:1fr 1fr;gap:24px;align-items:start}figure{margin:0;min-width:0}figcaption{font-weight:700;margin-bottom:8px}img{width:100%;border:1px solid #dbdbdb}@media(max-width:720px){.pair{grid-template-columns:1fr}}
</style><body><h1>KakiSteps SG reference / React comparison</h1><p>Generated from the immutable design export and the mock/fake production React app at identical viewport widths.</p>${rows}</body></html>`
}

test('generates complete reference/app fidelity evidence and nine-viewport checks', async ({
  browser
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Visual evidence is generated once in desktop.')
  test.setTimeout(240_000)
  metrics.length = 0
  await rm(OUTPUT_ROOT, { recursive: true, force: true })
  await mkdir(OUTPUT_ROOT, { recursive: true })

  for (const viewport of COMPARISON_VIEWPORTS) {
    await captureReferenceSet(browser, viewport)
    await captureAppSet(browser, viewport)
  }
  await captureCoreViewportMatrix(browser)

  const comparisons = buildComparisons()
  for (const item of comparisons) {
    if (item.topbarDelta !== null) expect(item.topbarDelta).toBeLessThanOrEqual(1)
    // The compact mobile pass intentionally reduces H1 by at most 6.4px from the
    // original presentation export while retaining the same responsive hierarchy.
    if (item.headingFontDelta !== null) expect(item.headingFontDelta).toBeLessThanOrEqual(7)
    if (item.cardRadiusDelta !== null) expect(item.cardRadiusDelta).toBeLessThanOrEqual(0.1)
  }
  await writeFile(
    join(OUTPUT_ROOT, 'metrics.json'),
    JSON.stringify({ metrics, comparisons }, null, 2)
  )
  await writeFile(join(OUTPUT_ROOT, 'index.html'), comparisonIndex())
})
