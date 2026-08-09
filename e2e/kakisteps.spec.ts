import { expect, test, type Page } from '@playwright/test'

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
)

async function openHome(page: Page): Promise<void> {
  await page.goto('/')
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: /One message or photo\. One clear and safe next step\./
    })
  ).toBeVisible()
}

async function jsonRequest<T>(
  page: Page,
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  data?: unknown
): Promise<T> {
  const response = await page.request.fetch(path, { method, data })
  expect(response.ok(), `${method} ${path}: ${response.status()}`).toBe(true)
  return (await response.json()) as T
}

async function setupLinkedGuard(page: Page): Promise<{ accountId: string }> {
  await openHome(page)
  await jsonRequest(page, 'POST', '/api/v1/session/consent', { version: 1 })
  const account = await jsonRequest<{ id: string }>(page, 'POST', '/api/v1/whatsapp/accounts', {
    label: 'My safety line'
  })
  await jsonRequest(page, 'POST', `/api/v1/whatsapp/accounts/${account.id}/connect`)
  await jsonRequest(page, 'POST', '/api/v1/dev/simulate-scan')
  await expect
    .poll(async () => {
      const accounts = await jsonRequest<Array<{ id: string; status: string }>>(
        page,
        'GET',
        '/api/v1/whatsapp/accounts'
      )
      return accounts[0]?.status
    })
    .toBe('ready')
  await page.goto('/guard')
  await expect(page.getByRole('heading', { name: 'Listening for new messages' })).toBeVisible()
  return { accountId: account.id }
}

async function injectAndOpenAlert(page: Page, kind: 'scam_text' | 'scam_image'): Promise<void> {
  const label = kind === 'scam_text' ? 'Inject scam text' : 'Inject scam image'
  await page.getByRole('button', { name: label }).click()
  const row = page.locator('.alert-row').first()
  await expect(row).toBeVisible()
  await row.click()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}

test('first visit → session → manual text → high-risk result', async ({ page }) => {
  await openHome(page)
  await expect(page.getByRole('link', { name: /Open camera/ })).toHaveAttribute(
    'href',
    '/analyse/camera'
  )
  await page.getByRole('link', { name: /Upload or paste text instead/ }).click()
  await page.getByRole('link', { name: /Type or paste text/ }).click()
  await page
    .getByLabel('Message text')
    .fill('URGENT: Your bank account will be suspended. Send your OTP immediately.')
  await page.getByRole('button', { name: 'Review and analyse' }).click()
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Start analysis' }).click()
  await expect(page.getByLabel('High risk')).toBeVisible()
  await expect(page.getByRole('heading', { name: /Stop\./ })).toBeVisible()
})

test('image demo fixture runs through the vision endpoint', async ({ page }) => {
  await openHome(page)
  await page.goto('/analyse/demo')
  await page.getByRole('button', { name: /Suspicious message/ }).click()
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Start analysis' }).click()
  await expect(page.getByLabel('High risk')).toBeVisible()
  await expect(page.getByText(/Possible scam message/)).toBeVisible()
})

test('image selection shows the real preview, analyses it, and rejects a bad format', async ({
  page
}) => {
  await openHome(page)
  await page.goto('/analyse/upload')
  await page.locator('input[type="file"]').setInputFiles({
    name: 'clinic-letter.png',
    mimeType: 'image/png',
    buffer: TINY_PNG
  })
  await expect(page.getByRole('heading', { name: 'Check this is the right content' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'clinic-letter.png' })).toBeVisible()
  await expect(page.getByText(/clinic-letter\.png/)).toBeVisible()
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Start analysis' }).click()
  await expect(page).toHaveURL(/\/analyse\/result/)
  await expect(page.locator('.risk')).toBeVisible()

  await page.goto('/analyse/upload')
  await page.locator('input[type="file"]').setInputFiles({
    name: 'letter.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-local-fixture')
  })
  await expect(page.getByRole('alert')).toContainText('Format not supported')
})

test('consent → account name → fake QR → scan → ready', async ({ page }) => {
  await openHome(page)
  await page.goto('/guard/setup')
  await page.getByRole('link', { name: 'Start setup' }).click()
  await page.getByRole('link', { name: 'Continue to consent' }).click()
  const checkboxes = page.getByRole('checkbox')
  await checkboxes.nth(0).check()
  await checkboxes.nth(1).check()
  await page.getByRole('button', { name: 'Continue setup' }).click()
  await page.getByLabel('Connection name').fill('Mum safety line')
  await page.getByRole('button', { name: /create QR code/i }).click()
  await expect(page.getByRole('img', { name: /Linked Devices QR code/ })).toBeVisible()
  await page.getByRole('button', { name: /simulate QR scan/ }).click()
  await expect(page.getByRole('heading', { name: 'WhatsApp Guard is on.' })).toBeVisible()
  await page.getByRole('link', { name: 'Open the Guard dashboard' }).click()
  await expect(page.getByRole('heading', { name: 'Listening for new messages' })).toBeVisible()
})

test('safe incoming fixture never creates an alert', async ({ page }) => {
  await setupLinkedGuard(page)
  await page.getByRole('button', { name: 'Inject safe message' }).click()
  await expect(page.getByText(/Demo message injected/)).toBeVisible()
  await page.waitForTimeout(800)
  const body = await jsonRequest<{ alerts: unknown[] }>(page, 'GET', '/api/v1/alerts')
  expect(body.alerts).toHaveLength(0)
  await expect(page.getByText(/Nothing medium or high risk has been detected/)).toBeVisible()
})

test('scam text creates a realtime alert that can be resolved', async ({ page }) => {
  await setupLinkedGuard(page)
  await injectAndOpenAlert(page, 'scam_text')
  await expect(page.getByLabel('High risk')).toBeVisible()
  await page.getByRole('button', { name: 'Mark as resolved' }).click()
  await expect(page.locator('.notice__title').filter({ hasText: /^Resolved$/ })).toBeVisible()
})

test('scam image creates a realtime alert that can be marked false', async ({ page }) => {
  await setupLinkedGuard(page)
  await injectAndOpenAlert(page, 'scam_image')
  await page.getByRole('button', { name: 'Mark as false alarm' }).click()
  await expect(page.locator('.notice__title').filter({ hasText: /^False alarm$/ })).toBeVisible()
})

test('pause and resume persist after refresh', async ({ page }) => {
  await setupLinkedGuard(page)
  await page.getByRole('button', { name: 'Pause monitoring' }).click()
  await expect(page.getByRole('heading', { name: 'Monitoring is paused' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Monitoring is paused' })).toBeVisible()
  await page.getByRole('button', { name: 'Resume monitoring' }).click()
  await expect(page.getByRole('heading', { name: 'Listening for new messages' })).toBeVisible()

  await page.goto('/settings')
  await page.getByRole('link', { name: 'Review my consents' }).click()
  await expect(page.getByRole('checkbox').nth(0)).toBeChecked()
  await expect(page.getByRole('checkbox').nth(1)).toBeChecked()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page).toHaveURL(/\/settings$/)
})

test('dashboard renders reconnecting, disconnected, and re-authorisation states', async ({
  page
}) => {
  await setupLinkedGuard(page)
  const states = [
    ['reconnecting', 'Restoring the WhatsApp connection…'],
    ['disconnected', 'The connection is currently unavailable'],
    ['reauth', 'A new QR scan is needed']
  ] as const

  for (const [state, heading] of states) {
    await page.goto(`/guard?designState=${state}`)
    await expect(page.getByRole('heading', { name: heading })).toBeVisible()
    await expect(page.locator('.status')).toContainText(
      state === 'reauth'
        ? 'Re-authorisation needed'
        : state === 'reconnecting'
          ? 'Reconnecting'
          : 'Disconnected'
    )
  }
})

test('QR expiry clears the old image and a fresh connection replaces it', async ({ page }) => {
  const wallClockNow = Date.now()
  await page.clock.install()
  await openHome(page)
  await jsonRequest(page, 'POST', '/api/v1/session/consent', { version: 1 })
  await jsonRequest(page, 'POST', '/api/v1/whatsapp/accounts', { label: 'QR expiry check' })
  await page.goto('/guard/setup/qr')
  const qr = page.getByRole('img', { name: /Linked Devices QR code/ })
  await expect(qr).toBeVisible()

  // QR payloads are memory-only. A page refresh recovers through the account
  // status + connect contract and asks the backend to emit a fresh QR.
  await page.reload()
  await expect(qr).toBeVisible()
  const firstImage = await qr.elementHandle()
  expect(firstImage).not.toBeNull()

  await page.clock.fastForward(120_000)
  await expect(page.getByRole('heading', { name: 'This QR code has expired' })).toBeVisible()
  await expect(qr).toHaveCount(0)
  expect(await firstImage?.evaluate((element) => element.isConnected)).toBe(false)
  await page.clock.setSystemTime(wallClockNow)
  await page.getByRole('button', { name: 'Generate a new QR code' }).click()
  await expect(qr).toBeVisible()
  await expect(page.getByRole('timer')).toContainText('stays valid')
  await expect(page.getByRole('timer')).not.toContainText('0:00')
})

test('trusted contact add, masking, and confirmed delete work', async ({ page }) => {
  await setupLinkedGuard(page)
  await page.goto('/settings/trusted-contacts')
  await expect(page.getByRole('heading', { name: 'Trusted Contacts', exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Add contact' }).click()
  await page.getByLabel('Label').fill('Daughter')
  await page.getByLabel('Phone number with country code').fill('+65 9123 4567')
  await page.getByRole('button', { name: 'Save contact' }).click()
  await expect(page.getByText('Daughter')).toBeVisible()
  await expect(page.getByText('+65****4567')).toBeVisible()
  await expect(page.getByText('91234567')).toHaveCount(0)
  await page.getByRole('link', { name: 'Delete' }).click()
  await page.getByRole('button', { name: 'Yes, delete this contact' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Yes, delete this contact' }).click()
  await expect(page.getByRole('heading', { name: 'No Trusted Contacts yet' })).toBeVisible()
})

test('alert filters use stable URLs and keep handled alerts available', async ({ page }) => {
  await setupLinkedGuard(page)
  await jsonRequest(page, 'POST', '/api/v1/dev/inject-message', { fixture: 'scam_text' })
  await jsonRequest(page, 'POST', '/api/v1/dev/inject-message', { fixture: 'scam_image' })
  await expect
    .poll(async () => {
      const body = await jsonRequest<{ alerts: unknown[] }>(page, 'GET', '/api/v1/alerts')
      return body.alerts.length
    })
    .toBe(2)

  await page.goto('/guard/alerts')
  await expect(page.locator('.alert-row')).toHaveCount(2)
  await page.getByRole('button', { name: 'High risk' }).click()
  await expect(page).toHaveURL(/filter=high/)
  await expect(page.locator('.alert-row')).toHaveCount(2)
  await page.getByRole('button', { name: 'Medium risk' }).click()
  await expect(page).toHaveURL(/filter=medium/)
  await expect(page.getByRole('heading', { name: 'No alerts' })).toBeVisible()

  await page.getByRole('button', { name: 'All' }).click()
  await page.locator('.alert-row').first().click()
  await page.getByRole('button', { name: 'Mark as resolved' }).click()
  await page.goto('/guard/alerts?filter=handled')
  await expect(page.locator('.alert-row')).toHaveCount(1)
})

test('English and Chinese choice persists through a full refresh', async ({ page }) => {
  await openHome(page)
  await expect(page.getByRole('button', { name: '中文' })).toHaveCount(0)
  await page.goto('/settings')
  await page.getByRole('radio', { name: '简体中文' }).click()
  await expect(page.getByRole('heading', { level: 1, name: '设置' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: '设置' })).toBeVisible()
  await expect(page.getByRole('radio', { name: '简体中文' })).toBeChecked()
  await expect(page.getByRole('button', { name: 'English' })).toHaveCount(0)
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
  await page.goto('/analyse/demo')
  await expect(page.getByRole('heading', { name: '选择一个样本体验完整流程' })).toBeVisible()
  await expect(page.getByRole('button', { name: /诊所预约信/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /可疑消息/ })).toBeVisible()
})

test('web app metadata exposes a standalone, camera-first install experience', async ({ page }) => {
  const manifestResponse = await page.request.get('/manifest.webmanifest')
  expect(manifestResponse.ok()).toBe(true)
  const manifest = (await manifestResponse.json()) as {
    display: string
    start_url: string
    icons: Array<{ sizes: string; purpose: string }>
    shortcuts: Array<{ url: string }>
  }
  expect(manifest.display).toBe('standalone')
  expect(manifest.start_url).toBe('/')
  expect(manifest.icons.some((icon) => icon.sizes === '512x512')).toBe(true)
  expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true)
  expect(manifest.shortcuts[0]?.url).toBe('/analyse/camera')

  const serviceWorkerResponse = await page.request.get('/sw.js')
  expect(serviceWorkerResponse.ok()).toBe(true)
  expect(await serviceWorkerResponse.text()).toContain("url.pathname.startsWith('/api/')")

  await page.goto('/')
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    'href',
    '/manifest.webmanifest'
  )
  await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute(
    'content',
    'yes'
  )
})

test('mobile account memory, child email, result delivery, logout, and login work end to end', async ({
  page
}, testInfo) => {
  await openHome(page)
  const dock = page.locator('.mobile-dock')
  if (testInfo.project.name === 'mobile') {
    await expect(dock).toBeVisible()
    await expect(dock.getByRole('link', { name: 'Camera' })).toHaveAttribute(
      'href',
      '/analyse/camera'
    )
    await expect(dock.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings')
    await expect(dock.getByRole('link', { name: 'Account' })).toHaveCount(0)
  } else await expect(dock).toBeHidden()

  await page.goto('/account/register')
  const accountEmail = `parent-${testInfo.project.name}@example.com`
  await page.getByLabel('Email address').fill(accountEmail)
  await page.getByLabel('Password', { exact: true }).fill('long-e2e-password-42')
  await page.getByLabel('Confirm password').fill('long-e2e-password-42')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { name: 'Your safety home' })).toBeVisible()
  await expect(page.getByRole('heading', { name: /One message or photo/ })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /Take a photo/ })).toHaveAttribute(
    'href',
    '/analyse/camera'
  )
  await expect(page.getByRole('button', { name: 'Open navigation' })).toHaveCount(0)

  await page.goto('/account')
  await expect(page.getByRole('heading', { name: 'Your KakiSteps account' })).toBeVisible()

  await page.getByLabel('Child or caregiver email').fill('daughter@example.net')
  await page.getByRole('button', { name: 'Save family email' }).click()
  await expect(page.getByText('Family email saved.')).toBeVisible()

  await page.goto('/analyse/result?designState=high')
  await page.getByRole('button', { name: 'Email child / caregiver' }).click()
  await expect(page.getByText('Demo email created successfully.')).toBeVisible()

  await page.goto('/account')
  await page.reload()
  await expect(page.getByText(accountEmail)).toBeVisible()
  await expect(page.getByLabel('Child or caregiver email')).toHaveValue('daughter@example.net')
  await page.getByRole('button', { name: 'Log out on this device' }).click()
  await expect(page).toHaveURL(/\/account\/login/)

  await page.getByLabel('Email address').fill(accountEmail)
  await page.getByLabel('Password', { exact: true }).fill('long-e2e-password-42')
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.getByRole('heading', { name: 'Your safety home' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Your safety home' })).toBeVisible()
  await expect(page.getByRole('heading', { name: /One message or photo/ })).toHaveCount(0)

  await page.goto('/account')
  await expect(page.getByRole('heading', { name: 'Your KakiSteps account' })).toBeVisible()
  await expect(page.getByLabel('Child or caregiver email')).toHaveValue('daughter@example.net')
})

test('all five manual-result presentations remain explicit and non-colour-only', async ({
  page
}) => {
  await openHome(page)
  const states = [
    ['low', 'Low risk'],
    ['medium', 'Medium risk'],
    ['high', 'High risk'],
    ['uncertain', 'Can’t confirm'],
    ['failed', 'Not analysed']
  ] as const
  for (const [state, label] of states) {
    await page.goto(`/analyse/result?designState=${state}`)
    await expect(page.getByLabel(label)).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  }
})

test('purge, unlink, and double-confirmed erase complete destructive flows', async ({ page }) => {
  await setupLinkedGuard(page)
  await jsonRequest(page, 'POST', '/api/v1/dev/inject-message', { fixture: 'scam_text' })
  await expect
    .poll(async () => {
      const body = await jsonRequest<{ alerts: unknown[] }>(page, 'GET', '/api/v1/alerts')
      return body.alerts.length
    })
    .toBe(1)

  await page.goto('/settings/clear-alerts')
  await page.getByRole('button', { name: 'Yes, clear all alerts' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete the alerts' }).click()
  await expect(page.getByRole('heading', { name: 'No alerts' })).toBeVisible()

  await page.goto('/settings/disconnect')
  await page.getByRole('radio', { name: /Keep my .* saved alerts/ }).check()
  await page.getByRole('button', { name: 'Disconnect WhatsApp' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Yes, disconnect' }).click()
  await expect(
    page.getByRole('heading', { name: 'Quiet protection for new WhatsApp messages.' })
  ).toBeVisible()

  await page.getByRole('link', { name: 'Start setup' }).click()
  await page.getByRole('link', { name: 'Continue to consent' }).click()
  await page.getByRole('checkbox').nth(0).check()
  await page.getByRole('checkbox').nth(1).check()
  await page.getByRole('button', { name: 'Continue setup' }).click()
  await expect(page.getByRole('heading', { name: 'Reconnect “My safety line”' })).toBeVisible()
  await expect(page.getByLabel('Connection name')).toHaveValue('My safety line')
  await expect(page.getByLabel('Connection name')).toHaveAttribute('readonly', '')
  await page.getByRole('button', { name: /create QR code/i }).click()
  await expect(page.getByRole('img', { name: /Linked Devices QR code/ })).toBeVisible()

  await page.goto('/settings/erase')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Erase everything' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Yes — erase all data' }).click()
  await expect(
    page.getByRole('heading', {
      name: /One message or photo\. One clear and safe next step\./
    })
  ).toBeVisible()
  const accounts = await jsonRequest<unknown[]>(page, 'GET', '/api/v1/whatsapp/accounts')
  expect(accounts).toHaveLength(0)
})

test('keyboard skip link works and core routes have no horizontal overflow', async ({ page }) => {
  await openHome(page)
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#content')).toBeFocused()

  for (const path of ['/', '/analyse', '/guard/setup', '/settings']) {
    await page.goto(path)
    await expect(page.locator('main')).toBeVisible()
    const overflow = await page.evaluate(() => ({
      client: document.documentElement.clientWidth,
      scroll: document.documentElement.scrollWidth
    }))
    expect(overflow.scroll, `${path} horizontal overflow`).toBeLessThanOrEqual(overflow.client)
  }
})

test('destructive dialog starts on the safe action and traps keyboard focus', async ({ page }) => {
  await openHome(page)
  await page.goto('/settings/erase')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Erase everything' }).click()
  const dialog = page.getByRole('dialog')
  const safeAction = dialog.getByRole('button', { name: 'Keep my data' })
  await expect(safeAction).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(dialog.getByRole('button', { name: 'Yes — erase all data' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(safeAction).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Erase everything' })).toBeFocused()
})

test('core pages have no horizontal overflow at all nine required viewports', async ({
  page
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'The viewport matrix runs once in desktop.')
  await setupLinkedGuard(page)
  const viewports = [
    { width: 360, height: 800 },
    { width: 390, height: 844 },
    { width: 430, height: 932 },
    { width: 600, height: 960 },
    { width: 820, height: 1180 },
    { width: 1024, height: 768 },
    { width: 1366, height: 768 },
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 }
  ]
  const paths = ['/', '/analyse', '/analyse/result?designState=high', '/guard']

  for (const viewport of viewports) {
    await page.setViewportSize(viewport)
    for (const path of paths) {
      await page.goto(path)
      await expect(page.locator('main')).toBeVisible()
      const dimensions = await page.evaluate(() => ({
        clientWidth: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth
      }))
      expect(
        dimensions.scrollWidth,
        `${path} at ${viewport.width}x${viewport.height}`
      ).toBeLessThanOrEqual(dimensions.clientWidth)
    }
  }
})
