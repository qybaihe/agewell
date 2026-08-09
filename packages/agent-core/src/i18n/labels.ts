import type { Language } from '@kakisteps/domain'

/**
 * Bilingual presentation mapping for shared labels. The web app also carries
 * its own copy, but server-generated fields (risk labels, category names) use
 * these so API responses and alerts render consistently.
 */

export interface BilingualLabels {
  risk: Record<'low' | 'medium' | 'high', { en: string; 'zh-CN': string }>
  category: Record<string, { en: string; 'zh-CN': string }>
}

export const LABELS: BilingualLabels = {
  risk: {
    low: { en: 'Low risk', 'zh-CN': '低风险' },
    medium: { en: 'Medium risk', 'zh-CN': '中风险' },
    high: { en: 'High risk', 'zh-CN': '高风险' }
  },
  category: {
    none: { en: 'No scam detected', 'zh-CN': '未发现诈骗' },
    urgency_money: { en: 'Urgent money request', 'zh-CN': '紧急索要钱财' },
    gift_card_crypto_wire: { en: 'Gift card / crypto / wire transfer', 'zh-CN': '礼品卡/加密货币/电汇' },
    fake_friend_new_number: { en: 'Fake friend with new number', 'zh-CN': '假冒亲友新号码' },
    fake_government_or_bank: { en: 'Fake government or bank', 'zh-CN': '假冒政府或银行' },
    otp_account_takeover: { en: 'OTP / account takeover', 'zh-CN': '验证码/账户盗用' },
    phishing_link: { en: 'Phishing link', 'zh-CN': '钓鱼链接' },
    parcel_delivery: { en: 'Fake parcel delivery', 'zh-CN': '假冒包裹快递' },
    investment: { en: 'Investment scam', 'zh-CN': '投资诈骗' },
    romance: { en: 'Romance scam', 'zh-CN': '婚恋诈骗' },
    other: { en: 'Other scam pattern', 'zh-CN': '其他诈骗模式' }
  }
}

export function riskLabel(risk: 'low' | 'medium' | 'high', language: Language): string {
  return LABELS.risk[risk][language]
}

export function categoryLabel(category: string, language: Language): string {
  const fallback = LABELS.category.other?.[language] ?? category
  return LABELS.category[category]?.[language] ?? fallback
}

/** App name and tagline in both languages. */
export const APP_LABELS = {
  en: {
    name: 'KakiSteps SG',
    tagline: 'One message or photo. One clear and safe next step.'
  },
  'zh-CN': {
    name: 'KakiSteps SG',
    tagline: '一条消息或一张照片，一个清晰安全的下一步。'
  }
}
