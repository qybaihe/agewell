import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useParams } from 'react-router-dom'
import { AppShell } from '../../components/layout/app-shell'
import { ReadAloudBar } from '../../components/ui/read-aloud-bar'
import {
  BackLink,
  Button,
  ButtonLink,
  Card,
  Container,
  EmptyState,
  ExternalButtonLink,
  InfoList,
  LoadingPage,
  Notice,
  PageSection
} from '../../components/ui/primitives'
import { RiskBadge } from '../../components/ui/status'
import { useToast } from '../../app/toast-provider'
import { useOwnerSession } from '../../hooks/use-owner-session'
import { useI18n } from '../../i18n/i18n-provider'
import { api } from '../../lib/api-client'
import { queryKeys } from '../../lib/query-client'
import { shareSafeSummary } from '../../lib/share'
import { useAlertLabels } from './alert-view'

function parseEvidence(value: string): string[] {
  try {
    const parsed: unknown = JSON.parse(value)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is string => typeof item === 'string').slice(0, 4)
  } catch {
    return []
  }
}

export function AlertDetailPage() {
  const { alertId = '' } = useParams()
  const { t, language } = useI18n()
  const labels = useAlertLabels()
  const toast = useToast()
  const queryClient = useQueryClient()
  const session = useOwnerSession()
  const alertQuery = useQuery({
    queryKey: queryKeys.alert(alertId),
    queryFn: () => api.getAlert(alertId),
    enabled: Boolean(alertId)
  })
  const dismiss = useMutation({
    mutationFn: (falsePositive: boolean) => api.dismissAlert(alertId, falsePositive),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.alert(alertId) }),
        queryClient.invalidateQueries({ queryKey: ['alerts'] })
      ])
      toast.showToast({ title: t('common.saved') })
    },
    onError: () =>
      toast.showToast({ title: t('common.errorTitle'), message: t('common.errorBody') })
  })
  const email = useMutation({
    mutationFn: () => api.emailAlert(alertId, language),
    onSuccess: (delivery) =>
      toast.showToast({
        title:
          delivery.provider === 'mock'
            ? t('result.emailDemoSent')
            : t('result.emailSent', { recipient: delivery.recipientMasked })
      }),
    onError: () =>
      toast.showToast({ title: t('common.errorTitle'), message: t('result.emailFailed') })
  })

  if (alertQuery.isPending) return <LoadingPage label={t('common.loading')} />
  if (!alertQuery.data) {
    return (
      <AppShell>
        <PageSection>
          <Container reading>
            <EmptyState title={t('common.errorTitle')} body={t('common.errorBody')}>
              <Button variant="secondary" onClick={() => alertQuery.refetch()}>
                {t('common.retry')}
              </Button>
            </EmptyState>
          </Container>
        </PageSection>
      </AppShell>
    )
  }

  const alert = alertQuery.data
  const evidence = parseEvidence(alert.evidenceJson)
  const speechText = [alert.plainReason, alert.trigger, alert.recommendedAction, ...evidence]
    .filter(Boolean)
    .join('. ')
  const safeSummary = `${labels.risk(alert.risk)} — ${labels.category(alert.category)}\n\n${alert.plainReason}\n\n${alert.recommendedAction}`

  const share = async () => {
    try {
      const result = await shareSafeSummary('KakiSteps SG', safeSummary)
      if (result === 'copied') toast.showToast({ title: t('result.shareCopied') })
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        toast.showToast({ title: t('common.errorTitle'), message: t('common.errorBody') })
      }
    }
  }

  return (
    <AppShell>
      <section className="result-hero" data-od-id="alert-hero">
        <Container reading>
          <BackLink to="/guard/alerts">{t('alerts.backAll')}</BackLink>
          <p className="eyebrow mt-2">
            {t('alerts.detailEyebrow', { category: labels.category(alert.category) })}
          </p>
          <RiskBadge risk={alert.risk} label={labels.risk(alert.risk)} large />
          <h1>{alert.plainReason}</h1>
          <InfoList
            items={[
              { label: t('alerts.from'), value: alert.senderDisplayName || '—' },
              { label: t('alerts.received'), value: labels.time(alert.messageTimestamp) },
              { label: t('alerts.status'), value: labels.status(alert) }
            ]}
          />
        </Container>
      </section>

      <PageSection className="pt-0" id="alert-body">
        <Container>
          <div className="result-grid">
            <div className="stack-lg">
              <Card>
                <h4>{t('alerts.excerpt')}</h4>
                <p className="preview-text">{alert.excerpt}</p>
                <p className="muted caption-copy">{t('alerts.excerptNote')}</p>
              </Card>
              <Card>
                <h4>{t('alerts.trigger')}</h4>
                {evidence.length > 0 ? (
                  <ul className="evidence">
                    {evidence.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p>{alert.trigger}</p>
                )}
              </Card>
              <div className="answer-block answer-block--accent">
                <h3>{t('alerts.next')}</h3>
                <p>
                  <strong>{alert.recommendedAction}</strong>
                </p>
              </div>
            </div>

            <aside className="stack-lg">
              <ReadAloudBar
                text={speechText}
                language={language}
                auto={session.data?.speechEnabled ?? false}
              />
              <Card surface>
                <h4>{t('alerts.actions')}</h4>
                <div className="stack mt-2">
                  {session.data?.userAccount?.childEmail ? (
                    <Button block loading={email.isPending} onClick={() => email.mutate()}>
                      {t('result.emailChild')}
                    </Button>
                  ) : (
                    <ButtonLink
                      block
                      variant="secondary"
                      to={
                        session.data?.userAccount
                          ? `/account?return=${encodeURIComponent(`/guard/alerts/${alert.id}`)}`
                          : `/account/register?return=${encodeURIComponent(`/guard/alerts/${alert.id}`)}`
                      }
                    >
                      {session.data?.userAccount
                        ? t('result.addChildEmail')
                        : t('result.loginToEmail')}
                    </ButtonLink>
                  )}
                  <Button block onClick={() => void share()}>
                    {t('alerts.share')}
                  </Button>
                  <ExternalButtonLink block variant="accent" href="tel:1799">
                    {t('result.call')}
                  </ExternalButtonLink>
                </div>
                <p className="muted mt-2 caption-copy">{t('alerts.sharePrivacy')}</p>
              </Card>
              <Card>
                <h4>{t('alerts.mark')}</h4>
                {alert.dismissedAt ? (
                  <Notice title={labels.status(alert)}>{t('alerts.alreadyHandled')}</Notice>
                ) : (
                  <div className="stack mt-2">
                    <Button
                      variant="secondary"
                      block
                      small
                      loading={dismiss.isPending}
                      onClick={() => dismiss.mutate(false)}
                    >
                      {t('alerts.markResolved')}
                    </Button>
                    <Button
                      variant="ghost"
                      block
                      small
                      loading={dismiss.isPending}
                      onClick={() => dismiss.mutate(true)}
                    >
                      {t('alerts.markFalse')}
                    </Button>
                  </div>
                )}
              </Card>
            </aside>
          </div>
          <Notice className="mt-4" title={t('alerts.boundaryTitle')}>
            {t('alerts.boundaryBody')}
          </Notice>
        </Container>
      </PageSection>
    </AppShell>
  )
}
