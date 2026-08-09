import type { ActionAnalysisResult, Alert, Language, RiskLevel } from '@kakisteps/domain'

export interface RenderedEmail {
  subject: string
  text: string
  html: string
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function riskLabel(risk: RiskLevel, language: Language): string {
  if (language === 'zh-CN') {
    return risk === 'high' ? '高风险' : risk === 'medium' ? '中风险' : '低风险'
  }
  return risk === 'high' ? 'High risk' : risk === 'medium' ? 'Medium risk' : 'Low risk'
}

function shell(title: string, body: string, language: Language): string {
  const footer =
    language === 'zh-CN'
      ? '这封邮件由您的家人主动通过 KakiSteps SG 发出。'
      : 'A family member actively sent this through KakiSteps SG.'
  return `<!doctype html>
<html lang="${language}">
  <body style="margin:0;background:#f5f5f5;color:#000;font-family:Arial,sans-serif">
    <div style="max-width:640px;margin:0 auto;padding:24px 16px">
      <div style="background:#fff;border:1px solid #dbdbdb;border-radius:8px;padding:24px">
        <p style="margin:0 0 12px;color:#653aff;font-size:14px;font-weight:700">KakiSteps SG</p>
        <h1 style="margin:0 0 24px;font-size:28px;line-height:1.2">${escapeHtml(title)}</h1>
        ${body}
        <p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #dbdbdb;color:#666;font-size:14px">${escapeHtml(footer)}</p>
      </div>
    </div>
  </body>
</html>`
}

function paragraph(label: string, value: string, accent = false): string {
  return `<div style="margin:0 0 20px${accent ? ';border-left:4px solid #653aff;padding-left:16px' : ''}">
    <p style="margin:0 0 6px;font-size:14px;font-weight:700;color:#555">${escapeHtml(label)}</p>
    <p style="margin:0;font-size:18px;line-height:1.55"><strong>${escapeHtml(value)}</strong></p>
  </div>`
}

export function buildAnalysisEmail(
  result: ActionAnalysisResult,
  language: Language
): RenderedEmail {
  const zh = language === 'zh-CN'
  const risk = riskLabel(result.risk, language)
  const subject = zh
    ? `KakiSteps 分析结果：${risk} — ${result.title}`
    : `KakiSteps result: ${risk} — ${result.title}`
  const evidence = result.evidence.slice(0, 4)
  const evidenceHtml = evidence.length
    ? `<div style="margin-top:20px"><p style="font-size:14px;font-weight:700;color:#555">${zh ? '判断依据' : 'Why it was read this way'}</p><ul style="padding-left:24px;font-size:17px;line-height:1.5">${evidence.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul></div>`
    : ''
  const body = [
    paragraph(zh ? '风险等级' : 'Risk level', risk),
    paragraph(zh ? '内容说明' : 'What it is', `${result.title} ${result.simpleSummary}`),
    paragraph(zh ? '建议下一步' : 'Recommended next step', result.nextStep, true),
    evidenceHtml
  ].join('')
  const text = [
    'KakiSteps SG',
    `${zh ? '风险等级' : 'Risk level'}: ${risk}`,
    `${zh ? '内容说明' : 'What it is'}: ${result.title} ${result.simpleSummary}`,
    `${zh ? '建议下一步' : 'Recommended next step'}: ${result.nextStep}`,
    evidence.length ? `${zh ? '判断依据' : 'Why'}:\n- ${evidence.join('\n- ')}` : ''
  ]
    .filter(Boolean)
    .join('\n\n')
  return { subject, text, html: shell(subject, body, language) }
}

export function buildAlertEmail(alert: Alert, language: Language): RenderedEmail {
  const zh = language === 'zh-CN'
  const risk = riskLabel(alert.risk, language)
  const subject = zh ? `KakiSteps WhatsApp 提醒：${risk}` : `KakiSteps WhatsApp alert: ${risk}`
  const body = [
    paragraph(zh ? '风险等级' : 'Risk level', risk),
    paragraph(zh ? '消息来源' : 'Message from', alert.senderDisplayName || '—'),
    paragraph(zh ? '提醒原因' : 'Why this was flagged', alert.plainReason),
    paragraph(zh ? '建议下一步' : 'Recommended next step', alert.recommendedAction, true)
  ].join('')
  const text = [
    'KakiSteps SG',
    `${zh ? '风险等级' : 'Risk level'}: ${risk}`,
    `${zh ? '消息来源' : 'Message from'}: ${alert.senderDisplayName || '—'}`,
    `${zh ? '提醒原因' : 'Why this was flagged'}: ${alert.plainReason}`,
    `${zh ? '建议下一步' : 'Recommended next step'}: ${alert.recommendedAction}`
  ].join('\n\n')
  return { subject, text, html: shell(subject, body, language) }
}
