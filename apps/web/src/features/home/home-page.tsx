import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import type { WhatsAppConnectionStatus } from '@kakisteps/domain'
import { AppShell } from '../../components/layout/app-shell'
import { ButtonLink, Card, Checklist, Container, PageSection } from '../../components/ui/primitives'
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

export default function HomePage() {
  const { t } = useI18n()
  const session = useOwnerSession()
  const account = session.data?.whatsappAccount ?? null
  const alerts = useQuery({
    queryKey: queryKeys.alerts({ status: 'open', home: 'true' }),
    queryFn: () => api.listAlerts({ limit: 5, status: 'open' }),
    enabled: Boolean(account)
  })
  const openCount = alerts.data?.alerts.filter((alert) => !alert.dismissedAt).length ?? 0
  const state = account?.state.status ?? 'idle'
  const guardTarget = account ? '/guard' : '/guard/setup'
  const monitoring =
    state === 'ready' ? t('guard.on') : state === 'paused' ? t('guard.paused') : t('guard.off')

  return (
    <AppShell>
      <PageSection id="home-hero">
        <Container reading>
          <p className="eyebrow">{t('home.eyebrow')}</p>
          <h1>{t('home.title')}</h1>
          <p>{t('home.lead')}</p>
        </Container>
      </PageSection>

      <PageSection id="home-entries">
        <Container>
          <div className="grid-2">
            <Link className="card card--action" to="/analyse">
              <p className="eyebrow card__eyebrow">{t('home.checkEyebrow')}</p>
              <h2>{t('home.checkTitle')}</h2>
              <p>{t('home.checkBody')}</p>
              <p className="card__cta">{t('home.checkCta')}</p>
            </Link>
            <Link className="card card--action" to={guardTarget}>
              <p className="eyebrow card__eyebrow">{t('home.guardEyebrow')}</p>
              <h2>{t('home.guardTitle')}</h2>
              <p>{t('home.guardBody')}</p>
              <p className="card__cta">{account ? t('home.guardOpen') : t('home.guardSetup')}</p>
            </Link>
          </div>
        </Container>
      </PageSection>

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
                  <span className="v">{account ? openCount : '—'}</span>
                </li>
              </ul>
              <div className="btn-row mt-3">
                <ButtonLink variant="secondary" to={guardTarget}>
                  {account ? t('settings.openDashboard') : t('guard.start')}
                </ButtonLink>
              </div>
            </Card>

            <Card>
              <div className="alert-row__top">
                <h3 style={{ margin: 0 }}>{t('home.recentAlerts')}</h3>
                <Chip variant={openCount > 0 ? 'accent' : 'muted'} className="ml-auto">
                  {openCount > 0
                    ? t('guard.unhandledCount', { count: openCount })
                    : t('home.noneUnhandled')}
                </Chip>
              </div>
              {openCount === 0 ? (
                <p className="muted mt-2">{t('home.noAlerts')}</p>
              ) : (
                <div className="stack mt-2">
                  {alerts.data?.alerts.slice(0, 2).map((alert) => (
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

      <PageSection id="home-demo">
        <Container reading>
          <Card surface>
            <div className="split">
              <div>
                <p className="eyebrow">{t('home.demoEyebrow')}</p>
                <h3>{t('home.demoTitle')}</h3>
                <p>{t('home.demoBody')}</p>
                <div className="btn-row mt-3">
                  <ButtonLink variant="accent" to="/analyse/demo">
                    {t('home.demoCta')}
                  </ButtonLink>
                </div>
              </div>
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
