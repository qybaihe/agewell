import type { Alert, Language, ScamCategory } from '@kakisteps/domain'
import { Link } from 'react-router-dom'
import type { CopyKey } from '../../i18n/copy'
import { useI18n } from '../../i18n/i18n-provider'
import { Chip, RiskBadge } from '../../components/ui/status'

const categoryKeys: Record<ScamCategory, CopyKey> = {
  none: 'alerts.category.none',
  urgency_money: 'alerts.category.urgency',
  gift_card_crypto_wire: 'alerts.category.payment',
  fake_friend_new_number: 'alerts.category.friend',
  fake_government_or_bank: 'alerts.category.impersonation',
  otp_account_takeover: 'alerts.category.otp',
  phishing_link: 'alerts.category.phishing',
  parcel_delivery: 'alerts.category.parcel',
  investment: 'alerts.category.investment',
  romance: 'alerts.category.romance',
  other: 'alerts.category.other'
}

export function formatAlertTime(value: number | string, language: Language): string {
  const date =
    typeof value === 'number'
      ? new Date(value < 1_000_000_000_000 ? value * 1_000 : value)
      : new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(language === 'zh-CN' ? 'zh-CN' : 'en-SG', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date)
}

export function useAlertLabels() {
  const { language, t } = useI18n()
  return {
    category: (category: ScamCategory) => t(categoryKeys[category]),
    risk: (risk: Alert['risk']) =>
      risk === 'high' ? t('result.high') : risk === 'medium' ? t('result.medium') : t('result.low'),
    status: (alert: Alert) =>
      alert.dismissedAt
        ? alert.falsePositive
          ? t('alerts.falseAlarm')
          : t('alerts.resolved')
        : t('alerts.new'),
    time: (value: number | string) => formatAlertTime(value, language)
  }
}

export function AlertRow({ alert }: { alert: Alert }) {
  const labels = useAlertLabels()
  return (
    <Link className="alert-row" to={`/guard/alerts/${alert.id}`} data-risk={alert.risk}>
      <span className="alert-row__top">
        <RiskBadge risk={alert.risk} label={labels.risk(alert.risk)} compact />
        <span className="alert-row__from">{alert.senderDisplayName || '—'}</span>
        <span className="alert-row__time">{labels.time(alert.messageTimestamp)}</span>
      </span>
      <p className="alert-row__excerpt">{alert.excerpt}</p>
      <span className="alert-row__meta">
        <Chip variant="muted">{labels.category(alert.category)}</Chip>
        <Chip variant={alert.dismissedAt ? 'muted' : 'default'}>{labels.status(alert)}</Chip>
      </span>
    </Link>
  )
}

export function AlertList({ alerts }: { alerts: Alert[] }) {
  return (
    <div>
      {alerts.map((alert) => (
        <AlertRow key={alert.id} alert={alert} />
      ))}
    </div>
  )
}
