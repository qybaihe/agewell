import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Navigate, useNavigate } from 'react-router-dom'
import { useRealtime } from '../../app/realtime-provider'
import { AppShell } from '../../components/layout/app-shell'
import { Spinner } from '../../components/ui/progress'
import { QrCountdown, QrFrame } from '../../components/ui/qr'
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
import { useI18n } from '../../i18n/i18n-provider'
import { api, ApiClientError } from '../../lib/api-client'
import { queryKeys } from '../../lib/query-client'

function remainingSeconds(expiresAt: string): number {
  return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000))
}

function countdown(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const rest = String(seconds % 60).padStart(2, '0')
  return `${minutes}:${rest}`
}

const DESIGN_QR_DATA_URL = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 21 21"><rect width="21" height="21" fill="white"/><g fill="black"><path d="M0 0h7v7H0zM14 0h7v7h-7zM0 14h7v7H0z"/><path d="M2 2h3v3H2zM16 2h3v3h-3zM2 16h3v3H2z" fill="white"/><path d="M3 3h1v1H3zM17 3h1v1h-1zM3 17h1v1H3zM9 1h2v2H9zM11 3h2v2h-2zM9 5h2v2H9zM9 9h2v2H9zM13 9h2v2h-2zM17 9h2v2h-2zM9 13h2v2H9zM11 15h2v2h-2zM15 13h2v2h-2zM13 17h2v2h-2zM17 15h2v2h-2zM19 19h2v2h-2zM9 19h2v2H9zM19 11h2v2h-2z"/></g></svg>`)}`

export function GuardQrPage() {
  const { t } = useI18n()
  const realtime = useRealtime()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const accounts = useQuery({ queryKey: queryKeys.accounts, queryFn: api.listAccounts })
  const health = useQuery({ queryKey: queryKeys.health, queryFn: api.getHealth, retry: false })
  const account = accounts.data?.[0]
  const liveState =
    realtime.whatsappState?.accountId === account?.id ? realtime.whatsappState : null
  const status = liveState?.status ?? account?.status ?? 'idle'
  const qr = realtime.qr?.accountId === account?.id ? realtime.qr : null
  const [seconds, setSeconds] = useState(qr ? remainingSeconds(qr.expiresAt) : 0)
  const [expired, setExpired] = useState(false)
  const requestedRef = useRef(false)

  const connect = useMutation({
    mutationFn: async () => {
      if (!account) throw new Error('No WhatsApp account')
      realtime.clearQr()
      setExpired(false)
      await api.connectAccount(account.id)
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.accounts })
    }
  })
  const simulate = useMutation({ mutationFn: api.simulateScan })

  useEffect(() => {
    if (!qr) return
    setExpired(false)
    setSeconds(remainingSeconds(qr.expiresAt))
    const timer = window.setInterval(() => {
      const next = remainingSeconds(qr.expiresAt)
      setSeconds(next)
      if (next <= 0) {
        setExpired(true)
        realtime.clearQr()
        window.clearInterval(timer)
      }
    }, 1_000)
    return () => window.clearInterval(timer)
  }, [qr, realtime.clearQr])

  useEffect(() => {
    if (status === 'ready') navigate('/guard/setup/success', { replace: true })
  }, [navigate, status])

  useEffect(() => {
    const needsInitialConnection = status === 'idle'
    const needsQrRecovery = status === 'qr' && !qr && !expired
    if (!account || requestedRef.current || (!needsInitialConnection && !needsQrRecovery)) return
    requestedRef.current = true
    connect.mutate()
  }, [account, connect.mutate, expired, qr, status])

  if (accounts.isPending) return <LoadingPage label={t('common.loading')} />
  if (!account) return <Navigate to="/guard/setup/name" replace />

  const error = connect.error ?? simulate.error
  const errorMessage =
    error instanceof ApiClientError
      ? error.message
      : (liveState?.detail ?? t('guard.failedUnknown'))
  const showFailed =
    status === 'auth_failure' || status === 'disconnected' || connect.isError || simulate.isError
  const showConnecting = status === 'connecting'
  const designExpired =
    import.meta.env.VITE_ENABLE_DESIGN_STATES === 'true' &&
    new URLSearchParams(window.location.search).get('designState') === 'expired'
  const designReady =
    import.meta.env.VITE_ENABLE_DESIGN_STATES === 'true' &&
    new URLSearchParams(window.location.search).get('designState') === 'ready'
  const showExpired = expired || designExpired
  const showReady = Boolean(qr) && status === 'qr' && !showExpired

  return (
    <AppShell showNav={false}>
      <PageSection id="qr-state">
        <Container reading className={showReady || showExpired ? '' : 'center'}>
          <p className="eyebrow center">{t('guard.qrStep')}</p>

          {showReady && qr ? (
            <>
              <h1 className="center">{t('guard.readyTitle')}</h1>
              <p className="muted center">{t('guard.readyBody')}</p>
              <div className="mt-4">
                <QrFrame
                  dataUrl={designReady ? DESIGN_QR_DATA_URL : qr.dataUrl}
                  alt={t('guard.qrAlt')}
                />
                <QrCountdown>{t('guard.qrValid', { time: countdown(seconds) })}</QrCountdown>
              </div>
              <Notice className="mt-4" title={t('guard.autoTitle')}>
                {t('guard.autoBody')}
              </Notice>
              {health.data?.demoControls ? (
                <Card className="demo-panel mt-3">
                  <p className="eyebrow demo-panel__label">{t('common.demo')}</p>
                  <p style={{ fontSize: 'var(--fs-ui)' }}>{t('guard.demoToolsBody')}</p>
                  <Button
                    variant="accent"
                    loading={simulate.isPending}
                    onClick={() => simulate.mutate()}
                  >
                    {t('guard.simulate')}
                  </Button>
                </Card>
              ) : null}
            </>
          ) : null}

          {showExpired ? (
            <>
              <h1>{t('guard.qrExpired')}</h1>
              <p className="muted">{t('guard.qrExpiredBody')}</p>
              <div className="mt-4">
                <QrFrame
                  alt={t('guard.qrAlt')}
                  expired
                  overlay={<strong>{t('guard.qrExpired')}</strong>}
                />
              </div>
            </>
          ) : null}

          {showConnecting ? (
            <>
              <h1>{t('guard.connectingTitle')}</h1>
              <p className="muted">{t('guard.connectingBody')}</p>
              <div className="mt-4 mb-4">
                <Spinner label={t('guard.connectingTitle')} />
              </div>
              <Card className="text-left">
                <InfoList
                  items={[
                    { label: t('guard.nameLabel'), value: account.label },
                    { label: t('alerts.status'), value: t('guard.reconnecting') },
                    { label: t('common.justNow'), value: t('common.justNow') }
                  ]}
                />
              </Card>
            </>
          ) : null}

          {!showReady && !showExpired && !showConnecting && !showFailed ? (
            <>
              <h1>{t('guard.preparingTitle')}</h1>
              <p className="muted">{t('guard.preparingBody')}</p>
              <div className="mt-4 mb-4">
                <Spinner label={t('guard.preparingTitle')} />
              </div>
              <Card className="text-left">
                <InfoList
                  items={[
                    { label: t('guard.nameLabel'), value: account.label },
                    { label: t('alerts.status'), value: t('guard.preparingTitle') }
                  ]}
                />
              </Card>
            </>
          ) : null}

          {showFailed ? (
            <>
              <h1>{t('guard.failedTitle')}</h1>
              <p className="muted">{t('guard.failedBody')}</p>
              <Card className="mt-4 text-left">
                <h4>{t('guard.failedCause')}</h4>
                <p>{errorMessage}</p>
              </Card>
            </>
          ) : null}

          <div className="btn-row mt-4" style={{ justifyContent: 'center' }}>
            {showExpired || showFailed || (!showReady && status === 'qr' && !qr) ? (
              <Button
                variant="accent"
                block
                loading={connect.isPending}
                onClick={() => connect.mutate()}
              >
                {t('guard.newQr')}
              </Button>
            ) : null}
            <ButtonLink variant="quiet" to="/guard/setup">
              {t('common.cancel')}
            </ButtonLink>
          </div>
        </Container>
      </PageSection>
    </AppShell>
  )
}

export function GuardSuccessPage() {
  const { t } = useI18n()
  const accounts = useQuery({ queryKey: queryKeys.accounts, queryFn: api.listAccounts })
  const account = accounts.data?.[0]
  if (accounts.isPending) return <LoadingPage label={t('common.loading')} />
  if (!account) return <Navigate to="/guard/setup" replace />
  return (
    <AppShell showNav={false}>
      <PageSection id="qr-success">
        <Container reading className="center">
          <p className="eyebrow">{t('guard.successEyebrow')}</p>
          <div className="system-icon" aria-hidden="true">
            ✓
          </div>
          <h1>{t('guard.successTitle')}</h1>
          <p className="muted">{t('guard.successBody')}</p>
          <Card className="mt-4 text-left">
            <InfoList
              items={[
                { label: t('guard.nameLabel'), value: account.label },
                { label: t('guard.connection'), value: account.maskedNumber ?? '—' },
                { label: t('alerts.status'), value: t('guard.ready') },
                { label: t('common.justNow'), value: t('common.justNow') }
              ]}
            />
          </Card>
          <div className="btn-row mt-4" style={{ justifyContent: 'center' }}>
            <ButtonLink variant="accent" block to="/guard">
              {t('guard.openDashboard')}
            </ButtonLink>
            <ButtonLink variant="secondary" to="/settings/trusted-contacts">
              {t('guard.addContacts')}
            </ButtonLink>
          </div>
        </Container>
      </PageSection>
    </AppShell>
  )
}
