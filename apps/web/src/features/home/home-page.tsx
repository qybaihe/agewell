import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import type { SessionSummary, WhatsAppConnectionStatus } from '@kakisteps/domain'
import { AppShell } from '../../components/layout/app-shell'
import { Container, LoadingPage, PageSection } from '../../components/ui/primitives'
import { StatusBadge } from '../../components/ui/status'
import { useOwnerSession } from '../../hooks/use-owner-session'
import { useI18n } from '../../i18n/i18n-provider'
import { api } from '../../lib/api-client'
import { queryKeys } from '../../lib/query-client'

function statusLabel(status: WhatsAppConnectionStatus, t: ReturnType<typeof useI18n>['t']): string {
  switch (status) {
    case 'ready':
      return t('guard.ready')
    case 'paused':
      return t('guard.paused')
    case 'reconnecting':
    case 'initializing':
    case 'connecting':
    case 'qr':
      return t('guard.reconnecting')
    case 'disconnected':
      return t('guard.disconnected')
    case 'auth_failure':
      return t('guard.reauth')
    case 'idle':
      return t('guard.notConnected')
  }
}

function CameraGlyph() {
  return (
    <svg
      viewBox="0 0 32 32"
      width="32"
      height="32"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 10h4l2-3h10l2 3h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V12a2 2 0 0 1 2-2Z" />
      <circle cx="16" cy="18" r="5" />
    </svg>
  )
}

function CompactHome({
  user,
  state,
  guardTarget,
  openCount,
  openCountLabel,
  latestSender,
  alertsPending
}: {
  user: SessionSummary['userAccount']
  state: WhatsAppConnectionStatus
  guardTarget: string
  openCount: number
  openCountLabel: string | number
  latestSender: string | null
  alertsPending: boolean
}) {
  const { t } = useI18n()
  const hasGuard = state !== 'idle'
  const alertSummary = alertsPending
    ? t('common.loading')
    : openCount > 0
      ? t('home.dashboardAlertsOpen', { count: openCountLabel })
      : t('home.dashboardAlertsClear')

  return (
    <AppShell>
      <PageSection id="home" className="compact-home">
        <Container reading>
          <h1 className="sr-only">{t('home.cameraPrimaryTitle')}</h1>

          <Link to="/analyse/camera" className="home-camera-action">
            <span className="home-camera-action__icon">
              <CameraGlyph />
            </span>
            <span className="home-camera-action__body">
              <strong>{t('home.cameraPrimaryTitle')}</strong>
              <span>{t('home.cameraKinds')}</span>
            </span>
            <span className="home-camera-action__go" aria-hidden="true">
              →
            </span>
          </Link>

          <div className="home-secondary-actions" aria-label={t('home.moreWays')}>
            <Link to="/analyse/upload" className="home-secondary-action">
              <span aria-hidden="true">▣</span>
              {t('home.quickUpload')}
            </Link>
            <Link to="/analyse/text" className="home-secondary-action">
              <span aria-hidden="true">T</span>
              {t('home.quickText')}
            </Link>
          </div>

          <nav className="dashboard-rows" aria-label={t('home.dashboardOverview')}>
            <Link className="dashboard-row" to={guardTarget}>
              <span className="dashboard-row__icon" aria-hidden="true">
                ◇
              </span>
              <span className="dashboard-row__body">
                <span className="dashboard-row__label">{t('home.guardTitle')}</span>
                <strong>
                  {hasGuard ? statusLabel(state, t) : t('home.dashboardGuardMissing')}
                </strong>
              </span>
              {hasGuard ? (
                <StatusBadge
                  status={state}
                  label={statusLabel(state, t)}
                  pulse={state === 'reconnecting'}
                />
              ) : (
                <span className="dashboard-row__go" aria-hidden="true">
                  →
                </span>
              )}
            </Link>

            <Link className="dashboard-row" to="/guard/alerts">
              <span className="dashboard-row__icon" aria-hidden="true">
                !
              </span>
              <span className="dashboard-row__body">
                <span className="dashboard-row__label">{t('home.recentAlerts')}</span>
                <strong>{alertSummary}</strong>
                {latestSender ? (
                  <span className="dashboard-row__detail">
                    {t('home.dashboardLatestFrom', { sender: latestSender })}
                  </span>
                ) : null}
              </span>
              <span className="dashboard-row__go" aria-hidden="true">
                →
              </span>
            </Link>

            <Link className="dashboard-row" to={user ? '/account' : '/account/login'}>
              <span className="dashboard-row__icon" aria-hidden="true">
                @
              </span>
              <span className="dashboard-row__body">
                <span className="dashboard-row__label">{t('home.accountTitle')}</span>
                <strong>{user?.email ?? t('home.accountSignIn')}</strong>
                {user ? (
                  <span className="dashboard-row__detail">
                    {user.childEmail
                      ? t('home.dashboardFamilyReady')
                      : t('home.dashboardFamilyMissing')}
                  </span>
                ) : null}
              </span>
              <span className="dashboard-row__go" aria-hidden="true">
                →
              </span>
            </Link>
          </nav>

          <div className="home-quiet-action">
            <Link to="/analyse/demo">{t('home.demoTitle')} →</Link>
          </div>
        </Container>
      </PageSection>
    </AppShell>
  )
}

export default function HomePage() {
  const { t } = useI18n()
  const session = useOwnerSession()
  const data = session.data
  const whatsappAccount = data?.whatsappAccount ?? null
  const alerts = useQuery({
    queryKey: queryKeys.alerts({ status: 'open', home: 'true' }),
    queryFn: () => api.listAlerts({ limit: 5, status: 'open' }),
    enabled: Boolean(whatsappAccount)
  })
  const openCount = alerts.data?.alerts.filter((alert) => !alert.dismissedAt).length ?? 0
  const openCountLabel = alerts.data?.nextCursor ? `${openCount}+` : openCount
  const state = whatsappAccount?.state.status ?? 'idle'
  const guardTarget = whatsappAccount && state !== 'idle' ? '/guard' : '/guard/setup'

  if (!data) return <LoadingPage label={t('common.loading')} />

  return (
    <CompactHome
      user={data.userAccount}
      state={state}
      guardTarget={guardTarget}
      openCount={openCount}
      openCountLabel={openCountLabel}
      latestSender={alerts.data?.alerts[0]?.senderDisplayName ?? null}
      alertsPending={Boolean(whatsappAccount) && alerts.isPending}
    />
  )
}
