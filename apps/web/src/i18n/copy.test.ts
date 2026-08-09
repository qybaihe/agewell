import { describe, expect, it } from 'vitest'
import { translate } from './copy'

describe('bilingual copy mapping', () => {
  it('maps the same semantic keys in English and Simplified Chinese', () => {
    expect(translate('en', 'result.high')).toBe('High risk')
    expect(translate('zh-CN', 'result.high')).toBe('高风险')
    expect(translate('zh-CN', 'settings.keepAlerts', { count: 3 })).toContain('3')
  })

  it('states passive WhatsApp behavior in both languages', () => {
    expect(translate('en', 'guard.successBody')).toMatch(/nothing is ever sent or replied/i)
    expect(translate('zh-CN', 'guard.successBody')).toMatch(/不会发送或回复/)
  })
})
