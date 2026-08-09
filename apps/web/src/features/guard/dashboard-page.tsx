import { Navigate } from 'react-router-dom'
import { useMutation, useQueries, useQueryClient } from '@tanstack/react-query'
import type { WhatsAppConnectionStatus } from '@kakisteps/domain'
import { AppShell } from '../../components/layout/app-shell'
import {
  Button,
  ButtonLink,
  Card,
  Container,
  InfoList,
  LoadingPage,
  Notice,
  PageSection
} from '../../components/ui/primitives'
import { Chip, StatusBadge } from '../../components/ui/status'
import { AlertList } from '../alerts/alert-view'
import { useRealtime } from '../../hooks/use-realtime'
import { useI18n } from '../../i18n/i18n-provider'
import { api } from '../../lib/api-client'
import { queryKeys } from '../../lib/query-client'
import { useToast } from '../../app/toast-provider'

interface DashboardStateCopy {
  title:
    | 'guard.listeningTitle'
    | 'guard.pausedTitle'
    | 'guard.reconnectingTitle'
    | 'guard.disconnectedTitle'
    | 'guard.reauthTitle'
  body:
    | 'guard.listeningBody'
    | 'guard.pausedBody'
    | 'guard.reconnectingBody'
    | 'guard.disconnectedBody'
    | 'guard.reauthBody'
  label:
    | 'guard.ready'
    | 'guard.paused'
    | 'guard.reconnecting'
    | 'guard.disconnected'
    | 'guard.reauth'
}

function dashboardStateCopy(status: WhatsAppConnectionStatus): DashboardStateCopy {
  switch (status) {
    case 'paused':
      return { title: 'guard.pausedTitle', body: 'guard.pausedBody', label: 'guard.paused' }
    case 'reconnecting':
    case 'initializing':
    case 'connecting':
    case 'qr':
      return {
        title: 'guard.reconnectingTitle',
        body: 'guard.reconnectingBody',
        label: 'guard.reconnecting'
      }
    case 'disconnected':
      return {
        title: 'guard.disconnectedTitle',
        body: 'guard.disconnectedBody',
        label: 'guard.disconnected'
      }
    case 'auth_failure':
      return { title: 'guard.reauthTitle', body: 'guard.reauthBody', label: 'guard.reauth' }
    case 'ready':
    case 'idle':
      return { title: 'guard.listeningTitle', body: 'guard.listeningBody', label: 'guard.ready' }
  }
}

function designStatus(status: WhatsAppConnectionStatus): WhatsAppConnectionStatus {
  if (import.meta.env.VITE_ENABLE_DESIGN_STATES !== 'true') return status
  const requested = new URLSearchParams(window.location.search).get('designState')
  if (requested === 'reauth') return 'auth_failure'
  if (
    requested === 'ready' ||
    requested === 'paused' ||
    requested === 'reconnecting' ||
    requested === 'disconnected'
  ) {
    return requested
  }
  return status
}

export function GuardDashboardPage() {
  const { t, language } = useI18n()
  const toast = useToast()
  const queryClient = useQueryClient()
  const realtime = useRealtime()
  const [accounts, alerts, health] = useQueries({
    queries: [
      { queryKey: queryKeys.accounts, queryFn: api.listAccounts },
      {
        queryKey: queryKeys.alerts({ status: 'open', dashboard: 'true' }),
        queryFn: () => api.listAlerts({ limit: 5, status: 'open' })
      },
      { queryKey: queryKeys.health, queryFn: api.getHealth, staleTime: 30_000 }
    ]
  })
  const account = accounts.data?.[0]
  const liveState =
    realtime.whatsappState?.accountId === account?.id ? realtime.whatsappState : null
  const status = designStatus(liveState?.status ?? account?.status ?? 'idle')
  const stateCopy = dashboardStateCopy(status)
  const openAlerts = alerts.data?.alerts.filter((alert) => !alert.dismissedAt) ?? []
  const openAlertCount = alerts.data?.nextCursor ? `${openAlerts.length}+` : openAlerts.length
  const updatedAt = liveState?.updatedAt ?? account?.createdAt

  const refreshDashboard = async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.accounts })
  }

  const accountAction = useMutation({
    mutationFn: async (action: 'pause' | 'resume' | 'connect') => {
      if (!account) throw new Error('missing account')
      if (action === 'pause') return api.pauseAccount(account.id)
      if (action === 'resume') return api.resumeAccount(account.id)
      return api.connectAccount(account.id)
    },
    onSuccess: refreshDashboard,
    onError: () =>
      toast.showToast({ title: t('common.errorTitle'), message: t('common.errorBody') })
  })

  const inject = useMutation({
    mutationFn: api.injectFixture,
    onSuccess: async () => {
      toast.showToast({ title: t('common.demo'), message: t('guard.injectionSent') })
    },
    onError: () =>
      toast.showToast({ title: t('common.errorTitle'), message: t('common.errorBody') })
  })

  if (accounts.isPending || alerts.isPending || health.isPending)
    return <LoadingPage label={t('common.loading')} />
  if (!account) return <Navigate to="/guard/setup" replace />
  if (status === 'idle') return <Navigate to="/guard/setup" replace />

  const lastUpdated = updatedAt
    ? new Intl.DateTimeFormat(language === 'zh-CN' ? 'zh-CN' : 'en-SG', {
        dateStyle: 'medium',
        timeStyle: 'short'
      }).format(new Date(updatedAt))
    : t('common.justNow')
  const isConnecting = ['initializing', 'qr', 'connecting', 'reconnecting'].includes(status)
  const connectionValue =
    status === 'ready' || status === 'paused' ? t('guard.connected') : t(stateCopy.label)
  const monitoringValue =
    status === 'ready' ? t('guard.on') : status === 'paused' ? t('guard.paused') : t('guard.off')

  return (
    <AppShell>
      <PageSection id="dash-head">
        <Container>
          <div className="status-layout">
            <div>
              <p className="eyebrow mb-0">{t('guard.dashboardEyebrow')}</p>
              <h1 className="mb-0">{account.label}</h1>
              <p className="muted mb-0">
                {account.maskedNumber ?? t('common.notAvailable')} ·{' '}
                {t('guard.lastConnected', { time: lastUpdated })}
              </p>
            </div>
            <StatusBadge status={status} label={t(stateCopy.label)} pulse={isConnecting} />
          </div>
        </Container>
      </PageSection>

      <PageSection id="dash-grid">
        <Container>
          <div className="grid-2">
            <div className="stack-lg">
              {status === 'auth_failure' ? (
                <Notice variant="accent" title={t('guard.reauthTitle')}>
                  {t('guard.reauthBody')}
                </Notice>
              ) : null}
              <Card>
                <div className="alert-row__top">
                  <h3 className="mb-0">{t(stateCopy.title)}</h3>
                  {status === 'ready' ? (
                    <span className="pulse-dot ml-auto" aria-hidden="true" />
                  ) : null}
                </div>
                <p className="muted mt-2 ui-copy">{t(stateCopy.body)}</p>
                {isConnecting ? (
                  <div className="progressbar mt-3" aria-hidden="true">
                    <i style={{ width: '45%' }} />
                  </div>
                ) : null}
                <InfoList
                  items={[
                    { label: t('guard.connection'), value: connectionValue },
                    { label: t('guard.monitoring'), value: monitoringValue },
                    {
                      label: t('guard.currentlyAnalysing'),
                      value: realtime.analysingCount
                    }
                  ]}
                />
                <div className="btn-row mt-3">
                  {status === 'ready' ? (
                    <Button
                      variant="secondary"
                      small
                      loading={accountAction.isPending}
                      onClick={() => accountAction.mutate('pause')}
                    >
                      {t('guard.pause')}
                    </Button>
                  ) : status === 'paused' ? (
                    <Button
                      variant="accent"
                      small
                      loading={accountAction.isPending}
                      onClick={() => accountAction.mutate('resume')}
                    >
                      {t('guard.resume')}
                    </Button>
                  ) : status === 'auth_failure' ? (
                    <ButtonLink variant="accent" small to="/guard/setup/qr">
                      {t('guard.newQr')}
                    </ButtonLink>
                  ) : (
                    <Button
                      variant="accent"
                      small
                      loading={accountAction.isPending}
                      onClick={() => {
                        realtime.reconnect()
                        accountAction.mutate('connect')
                      }}
                    >
                      {t('guard.reconnect')}
                    </Button>
                  )}
                  <ButtonLink variant="ghost" small to="/settings/disconnect">
                    {t('guard.disconnect')}
                  </ButtonLink>
                </div>
              </Card>

              <Card>
                <h3 className="mb-0">{t('guard.contacts')}</h3>
                <p className="muted mt-2 ui-copy">{t('contacts.noteBody')}</p>
                <div className="btn-row mt-2">
                  <ButtonLink variant="ghost" small to="/settings/trusted-contacts">
                    {t('guard.manageContacts')}
                  </ButtonLink>
                </div>
              </Card>

              {health.data?.demoControls ? (
                <Card className="demo-panel">
                  <p className="eyebrow demo-panel__label">{t('guard.demoTools')}</p>
                  <p className="muted ui-copy">{t('guard.demoToolsBody')}</p>
                  <div className="btn-row mt-3">
                    <Button
                      small
                      variant="secondary"
                      loading={inject.isPending}
                      onClick={() => inject.mutate('safe')}
                    >
                      {t('guard.injectSafe')}
                    </Button>
                    <Button
                      small
                      variant="secondary"
                      loading={inject.isPending}
                      onClick={() => inject.mutate('scam_text')}
                    >
                      {t('guard.injectScam')}
                    </Button>
                    <Button
                      small
                      variant="secondary"
                      loading={inject.isPending}
                      onClick={() => inject.mutate('scam_image')}
                    >
                      {t('guard.injectScamImage')}
                    </Button>
                  </div>
                </Card>
              ) : null}
            </div>

            <Card>
              <div className="alert-row__top">
                <h3 className="mb-0">{t('guard.alerts')}</h3>
                <Chip variant={openAlerts.length > 0 ? 'accent' : 'muted'} className="ml-auto">
                  {t('guard.unhandledCount', { count: openAlertCount })}
                </Chip>
              </div>
              {openAlerts.length > 0 ? (
                <div className="mt-2">
                  <AlertList alerts={openAlerts.slice(0, 2)} />
                </div>
              ) : (
                <p className="muted mt-2 ui-copy">{t('alerts.noneBody')}</p>
              )}
              <div className="btn-row mt-3">
                <ButtonLink variant="secondary" small to="/guard/alerts">
                  {t('guard.viewAllAlerts')}
                </ButtonLink>
              </div>
            </Card>
          </div>
        </Container>
      </PageSection>
    </AppShell>
  )
}
