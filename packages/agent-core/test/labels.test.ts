import { describe, expect, it } from 'vitest'
import { riskLabel, categoryLabel } from '../src/i18n/labels.js'

describe('bilingual labels', () => {
  it('renders risk labels in both languages', () => {
    expect(riskLabel('high', 'en')).toBe('High risk')
    expect(riskLabel('high', 'zh-CN')).toBe('高风险')
    expect(riskLabel('low', 'en')).toBe('Low risk')
  })

  it('renders category labels in both languages', () => {
    expect(categoryLabel('otp_account_takeover', 'en')).toContain('OTP')
    expect(categoryLabel('otp_account_takeover', 'zh-CN')).toContain('验证码')
    expect(categoryLabel('none', 'zh-CN')).toBe('未发现诈骗')
  })

  it('falls back to other for unknown categories', () => {
    expect(categoryLabel('nope', 'en')).toBe('Other scam pattern')
  })
})
