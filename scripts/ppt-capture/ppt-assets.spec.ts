import {
  expect,
  test,
  type Browser,
  type BrowserContext,
  type Page,
  type Route
} from '@playwright/test'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const APP_URL = 'http://127.0.0.1:5210'
const OUTPUT_ROOT = join(process.cwd(), 'docs/ppt-assets/kakisteps-ui')

interface AssetRecord {
  index: number
  slug: string
  title: string
  route: string
  viewport: string
  file: string
}

interface AccountSummary {
  id: string
  label: string
  status: string
  [key: string]: unknown
}

const records: AssetRecord[] = []

async function apiJson<T>(
  page: Page,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  data?: unknown
): Promise<T> {
  const response = await page.request.fetch(`${APP_URL}${path}`, { method, data })
  expect(response.ok(), `${method} ${path}: ${response.status()}`).toBe(true)
  return (await response.json()) as T
}

async function createContext(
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
        email: { mode: 'mock', configured: true },
        whatsapp: 'ready',
        demoControls: false
      })
    })
  })
  const page = await context.newPage()
  return { context, page }
}

async function settle(page: Page): Promise<void> {
  await expect(page.locator('main')).toBeVisible()
  await page.evaluate(async () => await document.fonts.ready)
  await page.waitForTimeout(100)
}

async function shot(
  page: Page,
  folder: string,
  index: number,
  slug: string,
  title: string,
  route: string
): Promise<void> {
  await settle(page)
  const filename = `${String(index).padStart(2, '0')}-${slug}.png`
  const directory = join(OUTPUT_ROOT, folder)
  await mkdir(directory, { recursive: true })
  await page.screenshot({ path: join(directory, filename), fullPage: false })
  records.push({
    index,
    slug,
    title,
    route,
    viewport: folder,
    file: `${folder}/${filename}`
  })
}

async function scrollShot(
  page: Page,
  folder: string,
  index: number,
  slug: string,
  title: string,
  route: string,
  selector: string
): Promise<void> {
  const target = page.locator(selector).first()
  await expect(target).toBeAttached()
  await target.evaluate((element) => element.scrollIntoView({ block: 'start' }))
  await page.evaluate(() => window.scrollBy(0, -72))
  await shot(page, folder, index, slug, title, route)
}

async function routeShot(
  page: Page,
  folder: string,
  index: number,
  slug: string,
  title: string,
  route: string,
  recordedRoute = route
): Promise<void> {
  await page.goto(route)
  await expect(page.locator('main h1').first()).toBeVisible()
  await shot(page, folder, index, slug, title, recordedRoute)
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

async function captureQrMockState(
  page: Page,
  folder: string,
  index: number,
  slug: string,
  title: string,
  account: AccountSummary,
  status: string
): Promise<void> {
  const handler = async (route: Route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([{ ...account, status }])
      })
    } else await route.continue()
  }
  await page.route('**/api/v1/whatsapp/accounts', handler)
  await routeShot(page, folder, index, slug, title, '/guard/setup/qr')
  await page.unroute('**/api/v1/whatsapp/accounts', handler)
}

async function captureJourney(
  browser: Browser,
  folder: 'mobile-390x844' | 'desktop-1440x900',
  viewport: { width: number; height: number },
  accountEmail: string
): Promise<void> {
  const { context, page } = await createContext(browser, viewport)
  let index = 1

  await page.goto('/')
  await expect(page.getByRole('link', { name: /Take a photo/ })).toBeVisible()
  await shot(page, folder, index++, 'home', '拍照优先首页', '/')

  await routeShot(page, folder, index++, 'analyse-choose', '选择检查方式', '/analyse')
  await routeShot(page, folder, index++, 'analyse-camera', '拍照', '/analyse/camera')
  await routeShot(page, folder, index++, 'analyse-upload', '上传图片', '/analyse/upload')
  await routeShot(page, folder, index++, 'analyse-text', '粘贴文字', '/analyse/text')
  await page.goto('/analyse/demo')
  await expect(page.getByRole('button', { name: /Suspicious message/ })).toBeVisible()
  await shot(page, folder, index++, 'analyse-demo', 'Demo 样本', '/analyse/demo')

  await page.goto('/analyse/text')
  await page
    .getByLabel('Message text')
    .fill('URGENT: Send your OTP immediately or your bank account will be suspended.')
  await page.getByRole('button', { name: 'Review and analyse' }).click()
  await expect(page.getByRole('heading', { name: 'Check this is the right content' })).toBeVisible()
  await shot(page, folder, index++, 'analyse-confirm', '确认分析内容', '/analyse/confirm')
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
  await shot(page, folder, index++, 'analyse-progress', '分析进度', '/analyse/progress')
  await page.waitForURL('**/analyse/result')
  await page.unroute('**/api/v1/analyse/text')

  const resultStates = [
    ['low', '低风险结果'],
    ['medium', '中风险结果'],
    ['high', '高风险结果'],
    ['uncertain', '低置信度结果'],
    ['failed', '未完成分析结果']
  ] as const
  for (const [state, title] of resultStates) {
    await routeShot(
      page,
      folder,
      index++,
      `result-${state}`,
      title,
      `/analyse/result?designState=${state}`
    )
    if (state === 'high') {
      await scrollShot(
        page,
        folder,
        index++,
        'result-high-actions',
        '高风险结果操作区',
        '/analyse/result?designState=high#actions',
        '.result-grid aside'
      )
    }
  }

  await routeShot(page, folder, index++, 'guard-overview', 'WhatsApp 防护介绍', '/guard/setup')
  await routeShot(page, folder, index++, 'guard-how', '数据处理说明', '/guard/setup/how')
  await routeShot(
    page,
    folder,
    index++,
    'guard-consent',
    'WhatsApp 防护同意',
    '/guard/setup/consent'
  )
  await routeShot(page, folder, index++, 'guard-name', '连接命名', '/guard/setup/name')

  const account = await apiJson<AccountSummary>(page, 'POST', '/api/v1/whatsapp/accounts', {
    label: folder.startsWith('mobile') ? 'Mum safety line' : 'Family safety line'
  })
  await page.goto('/guard/setup/qr?designState=ready')
  await expect(page.getByRole('img', { name: /Linked Devices QR code/ })).toBeVisible()
  await shot(page, folder, index++, 'guard-qr-ready', '扫码连接', '/guard/setup/qr')
  await routeShot(
    page,
    folder,
    index++,
    'guard-qr-expired',
    '二维码过期',
    '/guard/setup/qr?designState=expired'
  )
  const [accountState] = await apiJson<AccountSummary[]>(page, 'GET', '/api/v1/whatsapp/accounts')
  await captureQrMockState(
    page,
    folder,
    index++,
    'guard-qr-preparing',
    '准备二维码',
    accountState!,
    'initializing'
  )
  await captureQrMockState(
    page,
    folder,
    index++,
    'guard-connecting',
    '正在连接 WhatsApp',
    accountState!,
    'connecting'
  )
  await captureQrMockState(
    page,
    folder,
    index++,
    'guard-connect-failed',
    '连接失败',
    accountState!,
    'disconnected'
  )

  await apiJson(page, 'POST', '/api/v1/dev/simulate-scan')
  await expect
    .poll(async () => {
      const accounts = await apiJson<AccountSummary[]>(page, 'GET', '/api/v1/whatsapp/accounts')
      return accounts[0]?.status
    })
    .toBe('ready')
  await routeShot(
    page,
    folder,
    index++,
    'guard-success',
    'WhatsApp 防护开启成功',
    '/guard/setup/success'
  )
  await routeShot(page, folder, index++, 'guard-dashboard', '防护主页', '/guard')
  await apiJson(page, 'POST', `/api/v1/whatsapp/accounts/${account.id}/pause`)
  await routeShot(page, folder, index++, 'guard-dashboard-paused', '防护暂停', '/guard')
  await apiJson(page, 'POST', `/api/v1/whatsapp/accounts/${account.id}/resume`)
  for (const [state, title] of [
    ['reconnecting', '防护重连中'],
    ['disconnected', '防护连接中断'],
    ['reauth', '防护需要重新扫码']
  ] as const) {
    await routeShot(
      page,
      folder,
      index++,
      `guard-dashboard-${state}`,
      title,
      `/guard?designState=${state}`
    )
  }

  await routeShot(page, folder, index++, 'alerts-empty', '暂无提醒', '/guard/alerts')
  await routeShot(
    page,
    folder,
    index++,
    'contacts-empty',
    '暂无可信联系人',
    '/settings/trusted-contacts'
  )
  await routeShot(
    page,
    folder,
    index++,
    'contacts-add',
    '添加可信联系人',
    '/settings/trusted-contacts/add'
  )
  const contact = await apiJson<{ id: string }>(
    page,
    'POST',
    `/api/v1/whatsapp/accounts/${account.id}/trusted-contacts`,
    { label: 'Mei (daughter)', number: '+65 9123 4567' }
  )
  await routeShot(
    page,
    folder,
    index++,
    'contacts-list',
    '可信联系人列表',
    '/settings/trusted-contacts'
  )
  await routeShot(
    page,
    folder,
    index++,
    'contacts-delete',
    '删除可信联系人',
    `/settings/trusted-contacts/delete/${contact.id}`,
    '/settings/trusted-contacts/delete/:contactId'
  )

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
  await routeShot(page, folder, index++, 'alerts-list', '风险提醒列表', '/guard/alerts')
  await routeShot(
    page,
    folder,
    index++,
    'alert-detail',
    '风险提醒详情',
    `/guard/alerts/${alertId}`,
    '/guard/alerts/:alertId'
  )
  await scrollShot(
    page,
    folder,
    index++,
    'alert-detail-actions',
    '风险提醒操作区',
    '/guard/alerts/:alertId#actions',
    '.result-grid aside'
  )

  await routeShot(page, folder, index++, 'settings', '设置', '/settings')
  await scrollShot(
    page,
    folder,
    index++,
    'settings-whatsapp',
    'WhatsApp 设置',
    '/settings#whatsapp',
    '[data-od-id="settings-whatsapp"]'
  )
  await scrollShot(
    page,
    folder,
    index++,
    'settings-data',
    '隐私与数据设置',
    '/settings#data',
    '[data-od-id="settings-data"]'
  )
  await scrollShot(
    page,
    folder,
    index++,
    'settings-careful-actions',
    '谨慎操作设置',
    '/settings#careful-actions',
    '[data-od-id="settings-danger"]'
  )
  await routeShot(
    page,
    folder,
    index++,
    'settings-clear-alerts',
    '清空提醒确认',
    '/settings/clear-alerts'
  )
  await routeShot(
    page,
    folder,
    index++,
    'settings-disconnect',
    '断开 WhatsApp',
    '/settings/disconnect'
  )
  await routeShot(page, folder, index++, 'settings-erase', '清除全部数据', '/settings/erase')

  await routeShot(page, folder, index++, 'account-anonymous', '账号入口', '/account')
  await routeShot(page, folder, index++, 'account-login', '登录', '/account/login')
  await routeShot(page, folder, index++, 'account-register', '注册', '/account/register')

  for (const [slug, title, path] of [
    ['error-image', '图片错误', '/error/image?reason=size'],
    ['error-model', '模型暂不可用', '/error/model'],
    ['error-offline', '离线状态', '/error/offline'],
    ['error-rate-limit', '频率限制', '/error/rate-limit'],
    ['error-reconnecting', '系统重连中', '/error/reconnecting'],
    ['error-session', '会话恢复', '/error/session'],
    ['error-not-found', '页面不存在', '/not-a-real-page']
  ] as const) {
    await routeShot(page, folder, index++, slug, title, path)
  }

  await apiJson(page, 'POST', '/api/v1/auth/register', {
    email: accountEmail,
    password: 'Presentation-pass-42'
  })
  await apiJson(page, 'PUT', '/api/v1/auth/child-email', {
    childEmail: 'daughter@example.com'
  })
  await routeShot(page, folder, index++, 'home-signed-in', '登录后的首页', '/')
  await routeShot(page, folder, index++, 'account-signed-in', '账号与家庭邮箱', '/account')
  await scrollShot(
    page,
    folder,
    index++,
    'account-family-email',
    '家庭邮箱设置',
    '/account#family-email',
    '[data-od-id="account-child-email"]'
  )
  await routeShot(page, folder, index++, 'settings-signed-in', '登录后的设置', '/settings')
  await routeShot(
    page,
    folder,
    index++,
    'result-high-family-email',
    '可发给家人的高风险结果',
    '/analyse/result?designState=high'
  )
  await scrollShot(
    page,
    folder,
    index++,
    'result-high-family-email-actions',
    '家庭邮箱结果操作区',
    '/analyse/result?designState=high#actions',
    '.result-grid aside'
  )
  await routeShot(
    page,
    folder,
    index++,
    'alert-detail-family-email',
    '可发给家人的风险提醒',
    `/guard/alerts/${alertId}`,
    '/guard/alerts/:alertId'
  )
  await scrollShot(
    page,
    folder,
    index++,
    'alert-detail-family-email-actions',
    '家庭邮箱提醒操作区',
    '/guard/alerts/:alertId#actions',
    '.result-grid aside'
  )

  await context.close()
}

function galleryHtml(items: AssetRecord[]): string {
  const cards = items
    .map(
      (item) => `<article data-viewport="${item.viewport}">
  <a target="_blank" href="${item.file}"><img loading="lazy" src="${item.file}" alt="${item.title}">
  <div><strong>${String(item.index).padStart(2, '0')} · ${item.title}</strong><code>${item.route}</code></div></a>
</article>`
    )
    .join('\n')
  return `<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="icon" href="data:,">
<title>KakiSteps SG · PPT 截图资产</title>
<style>
body{margin:0;background:#f5f5f5;color:#000;font:15px/1.5 Inter,system-ui,sans-serif}header{position:sticky;top:0;z-index:2;padding:16px 24px;border-bottom:1px solid #dbdbdb;background:#fff}h1{margin:0;font-size:24px}p{margin:4px 0 0;color:#666}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:20px;padding:24px}article{overflow:hidden;border:1px solid #dbdbdb;border-radius:8px;background:#fff}article a{display:block;color:inherit;text-decoration:none}img{display:block;width:100%;height:360px;object-fit:contain;object-position:top;background:#f5f5f5}article div{display:grid;gap:4px;padding:12px}code{overflow:hidden;color:#666;font-size:12px;text-overflow:ellipsis;white-space:nowrap}
</style>
<header><h1>KakiSteps SG · PPT 截图资产</h1><p>${items.length} 张 PNG · 手机与桌面双尺寸 · 点击图片可打开原图</p></header>
<main class="grid">${cards}</main>
</html>\n`
}

function assetReadme(items: AssetRecord[]): string {
  const perViewport = new Map<string, number>()
  for (const item of items)
    perViewport.set(item.viewport, (perViewport.get(item.viewport) ?? 0) + 1)
  return `# KakiSteps SG · PPT 截图资产

- PNG 总数：${items.length}
- 手机：${perViewport.get('mobile-390x844') ?? 0} 张，390×844 真实视口
- 桌面：${perViewport.get('desktop-1440x900') ?? 0} 张，1440×900 真实视口
- 数据：固定 mock/fake 演示数据；二维码为合成码；无真实账号、凭证或消息
- 完整索引：[manifest.json](./manifest.json)
- 可视化画廊：[index.html](./index.html)

## PPT 优先推荐

| 用途 | 手机图 |
| --- | --- |
| 产品首页 | \`mobile-390x844/01-home.png\` |
| 拍照入口 | \`mobile-390x844/03-analyse-camera.png\` |
| 高风险判断 | \`mobile-390x844/11-result-high.png\` |
| 安全操作 | \`mobile-390x844/12-result-high-actions.png\` |
| WhatsApp 防护 | \`mobile-390x844/25-guard-dashboard.png\` |
| 风险提醒 | \`mobile-390x844/36-alert-detail.png\` |
| 家庭邮箱 | \`mobile-390x844/57-account-family-email.png\` |
| 主动发件 | \`mobile-390x844/60-result-high-family-email-actions.png\` |

同名桌面图位于 \`desktop-1440x900/\`。重新生成：\`pnpm assets:ppt\`。
`
}

test('captures the complete PPT-ready product screen pack', async ({ browser }) => {
  test.setTimeout(300_000)
  records.length = 0
  await rm(OUTPUT_ROOT, { recursive: true, force: true })
  await mkdir(OUTPUT_ROOT, { recursive: true })

  await captureJourney(
    browser,
    'mobile-390x844',
    { width: 390, height: 844 },
    'ppt-mobile@example.com'
  )
  await captureJourney(
    browser,
    'desktop-1440x900',
    { width: 1440, height: 900 },
    'ppt-desktop@example.com'
  )

  await writeFile(join(OUTPUT_ROOT, 'manifest.json'), `${JSON.stringify(records, null, 2)}\n`)
  await writeFile(join(OUTPUT_ROOT, 'index.html'), galleryHtml(records))
  await writeFile(join(OUTPUT_ROOT, 'README.md'), assetReadme(records))
})
