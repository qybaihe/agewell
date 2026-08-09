import { readFile, readdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const fixturesDir = join(root, 'fixtures')
const files = (await readdir(fixturesDir)).filter((name) => name.endsWith('.json'))
const risks = new Set(['low', 'medium', 'high'])
const categories = new Set([
  'none', 'urgency_money', 'gift_card_crypto_wire', 'fake_friend_new_number',
  'fake_government_or_bank', 'otp_account_takeover', 'phishing_link',
  'parcel_delivery', 'investment', 'romance', 'other'
])
const kinds = new Set(['appointment', 'notice', 'suspicious_message', 'medication_label', 'unknown'])

for (const name of files) {
  const fixture = JSON.parse(await readFile(join(fixturesDir, name), 'utf8'))
  if (!['text', 'image'].includes(fixture.input?.type)) throw new Error(`${name}: invalid input type`)
  if (!['en', 'zh-CN'].includes(fixture.input?.language)) throw new Error(`${name}: invalid language`)
  if (!risks.has(fixture.expected?.risk)) throw new Error(`${name}: invalid risk`)
  if (fixture.expected.contract === 'ScamVerdict' && !categories.has(fixture.expected.category)) {
    throw new Error(`${name}: invalid category`)
  }
  if (fixture.expected.contract === 'ActionAnalysisResult' && !kinds.has(fixture.expected.kind)) {
    throw new Error(`${name}: invalid kind`)
  }
  if (fixture.input.type === 'image') {
    const image = await readFile(join(fixturesDir, fixture.input.path), 'utf8')
    if (!image.startsWith('<svg')) throw new Error(`${name}: image fixture is not SVG`)
  }
}

const secretPattern = /(sk-[A-Za-z0-9]{16,}|BEGIN (?:RSA |EC )?PRIVATE KEY|kakisteps_session=)/
for (const name of await readdir(root, { recursive: true })) {
  const path = join(root, String(name))
  if (/\.(?:zip|svg)$/.test(path) || path === fileURLToPath(import.meta.url)) continue
  try {
    const text = await readFile(path, 'utf8')
    if (secretPattern.test(text)) throw new Error(`${name}: possible bundled secret`)
  } catch (error) {
    if (error instanceof Error && error.message.includes('possible bundled secret')) throw error
  }
}

console.log(`Validated ${files.length} KakiSteps WorkBuddy fixtures; no bundled secrets found.`)
