import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import type { SessionSummary, WhatsAppConnectionStatus } from '@kakisteps/domain'
import { AppShell } from '../../components/layout/app-shell'
import {
  ButtonLink,
  Card,
  Checklist,
  Container,
  LoadingPage,
  PageSection
} from '../../components/ui/primitives'
import { Chip, StatusBadge } from '../../components/ui/status'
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

function MemberHome({
  session,
  state,
  guardTarget,
  openCount,
  openCountLabel,
  latestSender,
  alertsPending
}: {
  session: SessionSummary
  state: WhatsAppConnectionStatus
  guardTarget: string
  openCount: number
  openCountLabel: string | number
  latestSender: string | null
  alertsPending: boolean
}) {
  const { t } = useI18n()
  const user = session.userAccount!
  const hasGuard = Boolean(session.whatsappAccount && state !== 'idle')
  const alertSummary = alertsPending
    ? t('common.loading')
    : openCount > 0
      ? t('home.dashboardAlertsOpen', { count: openCountLabel })
      : t('home.dashboardAlertsClear')

  return (
    <AppShell>
      <PageSection id="member-home" className="member-home">
        <Container reading>
          <div className="member-home__head">
            <div>
              <p className="eyebrow">{t('home.dashboardEyebrow')}</p>
              <h1>{t('home.dashboardTitle')}</h1>
              <p className="member-home__lead">{t('home.dashboardLead')}</p>
            </div>
            <p className="member-home__identity">
              {t('home.dashboardSignedInAs', { email: user.email })}
            </p>
          </div>

          <section className="dashboard-check" aria-labelledby="dashboard-check-title">
            <p className="eyebrow dashboard-check__eyebrow">{t('home.checkEyebrow')}</p>
            <h2 id="dashboard-check-title">{t('home.dashboardCheckTitle')}</h2>
            <p className="dashboard-check__lead">{t('home.cameraPrimaryBody')}</p>
            <Link to="/analyse/camera" className="dashboard-camera-action">
              <span className="dashboard-camera-action__icon">
                <CameraGlyph />
              </span>
              <span className="dashboard-camera-action__body">
                <span className="dashboard-camera-action__eyebrow">
                  {t('home.cameraPrimaryEyebrow')}
                </span>
                <strong>{t('home.cameraPrimaryTitle')}</strong>
              </span>
              <span className="dashboard-camera-action__go" aria-hidden="true">
                →
              </span>
            </Link>
            <div className="dashboard-secondary-actions" aria-label={t('home.moreWays')}>
              <Link to="/analyse/upload" className="dashboard-secondary-action">
                <span aria-hidden="true">▣</span>
                {t('home.quickUpload')}
              </Link>
              <Link to="/analyse/text" className="dashboard-secondary-action">
                <span aria-hidden="true">T</span>
                {t('home.quickText')}
              </Link>
            </div>
          </section>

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
              <StatusBadge
                status={state}
                label={statusLabel(state, t)}
                pulse={state === 'reconnecting'}
              />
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

            <Link className="dashboard-row" to="/account">
              <span className="dashboard-row__icon" aria-hidden="true">
                @
              </span>
              <span className="dashboard-row__body">
                <span className="dashboard-row__label">{t('account.familyEyebrow')}</span>
                <strong>
                  {user.childEmail
                    ? t('home.dashboardFamilyReady')
                    : t('home.dashboardFamilyMissing')}
                </strong>
              </span>
              <span className="dashboard-row__go" aria-hidden="true">
                →
              </span>
            </Link>
          </nav>
        </Container>
      </PageSection>
    </AppShell>
  )
}

function LandingHome({
  whatsappAccount,
  state,
  guardTarget,
  guardConfigured,
  monitoring,
  openCount,
  openCountLabel,
  alerts
}: {
  whatsappAccount: SessionSummary['whatsappAccount']
  state: WhatsAppConnectionStatus
  guardTarget: string
  guardConfigured: boolean
  monitoring: string
  openCount: number
  openCountLabel: string | number
  alerts: Awaited<ReturnType<typeof api.listAlerts>> | undefined
}) {
  const { t } = useI18n()

  return (
    <AppShell>
      <PageSection id="home-hero" className="landing-hero">
        <Container reading>
          <p className="eyebrow">{t('home.eyebrow')}</p>
          <h1>{t('home.title')}</h1>
          <p>{t('home.lead')}</p>
        </Container>
      </PageSection>

      <PageSection id="home-entries" className="landing-entries">
        <Container>
          <div className="grid-2">
            <article className="card landing-camera-card">
              <div className="landing-camera-card__head">
                <span className="landing-camera-card__icon">
                  <CameraGlyph />
                </span>
                <div>
                  <p className="eyebrow card__eyebrow">{t('home.checkEyebrow')}</p>
                  <h2>{t('home.cameraPrimaryTitle')}</h2>
                </div>
              </div>
              <p>{t('home.checkBody')}</p>
              <div className="btn-row mt-3">
                <ButtonLink variant="accent" to="/analyse/camera">
                  {t('home.checkCta')}
                </ButtonLink>
                <ButtonLink variant="quiet" to="/analyse">
                  {t('home.moreWays')}
                </ButtonLink>
              </div>
            </article>
            <Link className="card card--action" to={guardTarget}>
              <p className="eyebrow card__eyebrow">{t('home.guardEyebrow')}</p>
              <h2>{t('home.guardTitle')}</h2>
              <p>{t('home.guardBody')}</p>
              <p className="card__cta">
                {guardConfigured ? t('home.guardOpen') : t('home.guardSetup')}
              </p>
            </Link>
          </div>
        </Container>
      </PageSection>

      {whatsappAccount ? (
        <PageSection id="home-status">
          <Container>
            <div className="grid-2">
              <Card>
                <div className="alert-row__top">
                  <h3 style={{ margin: 0 }}>{t('home.guardStatus')}</h3>
                  <span style={{ marginLeft: 'auto' }}>
                    <StatusBadge
                      status={state}
                      label={statusLabel(state, t)}
                      pulse={state === 'reconnecting'}
                    />
                  </span>
                </div>
                <ul className="infolist mt-2">
                  <li>
                    <span className="k">{t('home.connection')}</span>
                    <span className="v">{statusLabel(state, t)}</span>
                  </li>
                  <li>
                    <span className="k">{t('home.monitoring')}</span>
                    <span className="v">{monitoring}</span>
                  </li>
                  <li>
                    <span className="k">{t('home.unhandled')}</span>
                    <span className="v">{openCountLabel}</span>
                  </li>
                </ul>
                <div className="btn-row mt-3">
                  <ButtonLink variant="secondary" to={guardTarget}>
                    {guardConfigured ? t('settings.openDashboard') : t('guard.start')}
                  </ButtonLink>
                </div>
              </Card>

              <Card>
                <div className="alert-row__top">
                  <h3 style={{ margin: 0 }}>{t('home.recentAlerts')}</h3>
                  <Chip variant={openCount > 0 ? 'accent' : 'muted'} className="ml-auto">
                    {openCount > 0
                      ? t('guard.unhandledCount', { count: openCountLabel })
                      : t('home.noneUnhandled')}
                  </Chip>
                </div>
                {openCount === 0 ? (
                  <p className="muted mt-2">{t('home.noAlerts')}</p>
                ) : (
                  <div className="stack mt-2">
                    {alerts?.alerts.slice(0, 2).map((alert) => (
                      <Link className="alert-row" key={alert.id} to={`/guard/alerts/${alert.id}`}>
                        <span className="alert-row__from">{alert.senderDisplayName}</span>
                        <p className="alert-row__excerpt">{alert.excerpt}</p>
                      </Link>
                    ))}
                  </div>
                )}
                <div className="btn-row mt-3">
                  <ButtonLink variant="ghost" to="/guard/alerts">
                    {t('home.viewAlerts')}
                  </ButtonLink>
                </div>
              </Card>
            </div>
          </Container>
        </PageSection>
      ) : null}

      <PageSection id="home-demo">
        <Container reading>
          <Card surface>
            <p className="eyebrow">{t('home.demoEyebrow')}</p>
            <h3>{t('home.demoTitle')}</h3>
            <p>{t('home.demoBody')}</p>
            <div className="btn-row mt-3">
              <ButtonLink variant="accent" to="/analyse/demo">
                {t('home.demoCta')}
              </ButtonLink>
            </div>
          </Card>
        </Container>
      </PageSection>

      <PageSection id="home-boundaries">
        <Container reading>
          <h3>{t('home.boundariesTitle')}</h3>
          <Checklist
            negative
            items={[
              t('home.boundary1'),
              t('home.boundary2'),
              t('home.boundary3'),
              t('home.boundary4')
            ]}
          />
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
  const guardConfigured = Boolean(whatsappAccount && state !== 'idle')
  const guardTarget = guardConfigured ? '/guard' : '/guard/setup'
  const monitoring =
    state === 'ready' ? t('guard.on') : state === 'paused' ? t('guard.paused') : t('guard.off')

  if (!data) return <LoadingPage label={t('common.loading')} />

  if (data.userAccount) {
    return (
      <MemberHome
        session={data}
        state={state}
        guardTarget={guardTarget}
        openCount={openCount}
        openCountLabel={openCountLabel}
        latestSender={alerts.data?.alerts[0]?.senderDisplayName ?? null}
        alertsPending={Boolean(whatsappAccount) && alerts.isPending}
      />
    )
  }

  return (
    <LandingHome
      whatsappAccount={whatsappAccount}
      state={state}
      guardTarget={guardTarget}
      guardConfigured={guardConfigured}
      monitoring={monitoring}
      openCount={openCount}
      openCountLabel={openCountLabel}
      alerts={alerts.data}
    />
  )
}
