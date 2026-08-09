import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { categoryLabel } from '@kakisteps/agent-core'
import type { Alert } from '@kakisteps/domain'
import { useI18n } from '../i18n.js'
import { useSession } from '../session.js'
import { dismissAlert, getAlert } from '../api/client.js'
import { Page, Header, Card, Button, RiskBadge, ConfirmDialog } from '../components/ui.js'
import { speak, stopSpeaking, speechSupported } from '../lib/speech.js'
import { shareWithFamily } from '../lib/share.js'

export default function AlertDetail() {
  const { id } = useParams<{ id: string }>()
  const { t, language } = useI18n()
  const { speechEnabled } = useSession()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [confirmFP, setConfirmFP] = useState(false)
  const [reading, setReading] = useState(false)

  const alertQuery = useQuery({
    queryKey: ['alert', id],
    queryFn: () => getAlert(id as string),
    enabled: !!id,
    retry: false
  })
  const alert = alertQuery.data as Alert | undefined

  const dismissMut = useMutation({
    mutationFn: (fp: boolean) => dismissAlert(id as string, fp),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['alerts'] })
      void queryClient.invalidateQueries({ queryKey: ['alert', id] })
      navigate('/guard')
    }
  })

  if (alertQuery.isLoading) {
    return (
      <Page>
        <Header title={t('alerts')} backTo="/guard" />
        <p className="text-[var(--color-muted)]">{t('loading')}</p>
      </Page>
    )
  }
  if (!alert) {
    return (
      <Page>
        <Header title={t('alerts')} backTo="/guard" />
        <p className="text-[var(--color-muted)]">{t('notFound')}</p>
      </Page>
    )
  }

  const evidence: string[] = (() => {
    try {
      return JSON.parse(alert.evidenceJson) as string[]
    } catch {
      return []
    }
  })()

  const readText = `${categoryLabel(alert.category, language)}. ${alert.plainReason}. ${t('whatToDo')}: ${alert.recommendedAction}`

  const toggleRead = () => {
    if (!speechSupported()) return
    if (reading) {
      stopSpeaking()
      setReading(false)
      return
    }
    speak(readText, language, () => setReading(false))
    setReading(true)
  }

  return (
    <Page>
      <Header title={t('alerts')} backTo="/guard" />
      <div className="grid gap-4">
        <Card>
          <div className="flex items-center justify-between gap-3">
            <RiskBadge risk={alert.risk} />
            <span className="text-sm text-[var(--color-muted)]">
              {alert.dismissedAt ? t('handled') : ''}
            </span>
          </div>
          {alert.risk === 'high' ? (
            <p className="mt-3 rounded-xl bg-[var(--color-risk-high-bg)] p-3 font-bold text-[var(--color-risk-high)]">
              {t('highStop')}
            </p>
          ) : null}
          <dl className="mt-4 space-y-2">
            <div>
              <dt className="text-sm font-semibold text-[var(--color-muted)]">{t('category')}</dt>
              <dd className="m-0 font-semibold">{categoryLabel(alert.category, language)}</dd>
            </div>
            <div>
              <dt className="text-sm font-semibold text-[var(--color-muted)]">{t('from')}</dt>
              <dd className="m-0">{alert.senderDisplayName}</dd>
            </div>
            <div>
              <dt className="text-sm font-semibold text-[var(--color-muted)]">{t('time')}</dt>
              <dd className="m-0">
                {new Date(alert.messageTimestamp * 1000).toLocaleString(language === 'zh-CN' ? 'zh-CN' : 'en-SG')}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-semibold text-[var(--color-muted)]">{t('messageExcerpt')}</dt>
              <dd className="m-0">{alert.excerpt}</dd>
            </div>
            {alert.trigger ? (
              <div>
                <dt className="text-sm font-semibold text-[var(--color-muted)]">{t('trigger')}</dt>
                <dd className="m-0">{alert.trigger}</dd>
              </div>
            ) : null}
          </dl>
        </Card>

        <Card>
          <h2 className="m-0 text-lg font-bold">{t('whatIsThis')}</h2>
          <p className="mt-1">{alert.plainReason}</p>
          <h2 className="m-0 mt-3 text-lg font-bold">{t('whatToDo')}</h2>
          <p className="mt-1 font-semibold">{alert.recommendedAction}</p>
          {evidence.length > 0 ? (
            <div className="mt-3">
              <h3 className="m-0 text-base font-bold">{t('evidence')}</h3>
              <ul className="mt-1 list-disc pl-6">
                {evidence.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>

        <Card>
          <div className="grid gap-3">
            {speechSupported() ? (
              <Button variant="secondary" onClick={toggleRead}>
                {reading ? `⏹ ${t('stopReading')}` : `🔊 ${t('readAloud')}`}
              </Button>
            ) : null}
            <Button
              variant="secondary"
              onClick={() => void shareWithFamily({ title: categoryLabel(alert.category, language), body: `${alert.plainReason}\n${alert.recommendedAction}` })}
            >
              👪 {t('shareFamily')}
            </Button>
            <a href="tel:1799">
              <Button variant="danger" full>
                📞 {t('call1799')}
              </Button>
            </a>
            {!alert.dismissedAt ? (
              <>
                <Button onClick={() => dismissMut.mutate(false)}>{t('markHandled')}</Button>
                <Button variant="ghost" onClick={() => setConfirmFP(true)}>
                  {t('markFalsePositive')}
                </Button>
              </>
            ) : null}
          </div>
        </Card>

        <Link to="/guard">
          <Button variant="ghost">{t('back')}</Button>
        </Link>
      </div>

      <ConfirmDialog
        open={confirmFP}
        title={t('markFalsePositive')}
        body={t('markFalsePositive')}
        confirmLabel={t('confirm')}
        onCancel={() => setConfirmFP(false)}
        onConfirm={() => {
          setConfirmFP(false)
          dismissMut.mutate(true)
        }}
      />
    </Page>
  )
}
