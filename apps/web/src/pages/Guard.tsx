import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { RealtimeEvent } from '@kakisteps/domain'
import { riskLabel, categoryLabel } from '@kakisteps/agent-core'
import { useI18n, type StringKey } from '../i18n.js'
import { useSession } from '../session.js'
import { useRealtime } from '../api/ws.js'
import {
  connectAccount,
  injectMessage,
  listAlerts,
  listTrustedContacts,
  pauseAccount,
  purgeAlerts,
  resumeAccount,
  simulateScan,
  unlinkAccount
} from '../api/client.js'
import { Page, Header, Card, Button, StatusPill, RiskBadge, ConfirmDialog } from '../components/ui.js'

export default function Guard() {
  const { t, language } = useI18n()
  const { account, consentGiven, refresh } = useSession()
  const queryClient = useQueryClient()
  const [confirmClear, setConfirmClear] = useState(false)
  const [confirmDisconnect, setConfirmDisconnect] = useState(false)
  const [filter, setFilter] = useState<'all' | 'high' | 'medium'>('all')

  const accountId = account?.id ?? null
  const status = account?.state.status ?? 'idle'

  const alertsQuery = useQuery({
    queryKey: ['alerts', 'guard'],
    queryFn: () => listAlerts(50),
    enabled: !!accountId,
    retry: false
  })

  const contactsQuery = useQuery({
    queryKey: ['trusted-contacts', accountId],
    queryFn: () => listTrustedContacts(accountId as string),
    enabled: !!accountId,
    retry: false
  })

  const onEvent = useCallback(
    (ev: RealtimeEvent) => {
      if (ev.type === 'alert.created' || ev.type === 'whatsapp.state') {
        void queryClient.invalidateQueries({ queryKey: ['alerts'] })
        void refresh()
      }
    },
    [queryClient, refresh]
  )
  useRealtime(onEvent)

  const pauseMut = useMutation({ mutationFn: () => pauseAccount(accountId as string), onSuccess: () => void refresh() })
  const resumeMut = useMutation({ mutationFn: () => resumeAccount(accountId as string), onSuccess: () => void refresh() })
  const reconnectMut = useMutation({ mutationFn: () => connectAccount(accountId as string), onSuccess: () => void refresh() })

  const alerts = alertsQuery.data?.alerts ?? []
  const filtered = alerts.filter((a) => filter === 'all' || a.risk === filter)
  const monitoring = account ? (status !== 'paused' && status !== 'idle') : false

  if (!account) {
    return (
      <Page>
        <Header title={t('whatsappGuard')} backTo="/" />
        <div className="grid gap-4">
          <Card>
            <h2 className="m-0 text-xl font-bold">{t('guardIntroTitle')}</h2>
            <p className="mt-2">{t('guardDoes')}</p>
            <p className="text-[var(--color-muted)]">{t('guardDoesNot')}</p>
          </Card>
          <Link to="/guard/setup">
            <Button full>{t('startSetup')}</Button>
          </Link>
        </div>
      </Page>
    )
  }

  return (
    <Page>
      <Header title={t('whatsappGuard')} backTo="/" />
      <div className="grid gap-4">
        <Card>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="m-0 font-bold">{account.label}</p>
              <p className="m-0 text-[var(--color-muted)]">{account.maskedNumber ?? ''}</p>
            </div>
            <StatusPill text={statusText(status, t)} tone={statusTone(status)} />
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            {status === 'paused' || !monitoring ? (
              <Button onClick={() => resumeMut.mutate()}>{t('resumeMonitoring')}</Button>
            ) : (
              <Button variant="secondary" onClick={() => pauseMut.mutate()}>{t('pauseMonitoring')}</Button>
            )}
            {(status === 'disconnected' || status === 'auth_failure') && (
              <Button variant="secondary" onClick={() => reconnectMut.mutate()}>{t('retry')}</Button>
            )}
            <Button variant="ghost" onClick={() => setConfirmDisconnect(true)}>{t('disconnectWhatsapp')}</Button>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between gap-3">
            <h2 className="m-0 text-lg font-bold">{t('alerts')}</h2>
            <Link to="/settings" className="text-[var(--color-primary)] underline">
              {t('trustedContacts')} ({(contactsQuery.data ?? []).length})
            </Link>
          </div>

          <div className="mt-3 flex gap-2" role="tablist" aria-label={t('alerts')}>
            {(['all', 'high', 'medium'] as const).map((f) => (
              <button
                key={f}
                role="tab"
                aria-selected={filter === f}
                onClick={() => setFilter(f)}
                className={`touch-target rounded-full px-4 py-1.5 text-sm font-semibold ${
                  filter === f ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)]' : 'bg-[#eef1f4] text-[var(--color-muted)]'
                }`}
              >
                {f === 'all' ? t('all') : f === 'high' ? t('riskHigh') : t('riskMedium')}
              </button>
            ))}
          </div>

          <div className="mt-3 grid gap-3">
            {filtered.length === 0 ? (
              <p className="text-[var(--color-muted)]">{t('noAlerts')}</p>
            ) : (
              filtered.map((a) => (
                <Link key={a.id} to={`/guard/alerts/${a.id}`} className="block focus-visible:outline-none">
                  <div className="rounded-[var(--radius)] border border-[var(--color-border)] p-4 hover:bg-[#f4f8f5]">
                    <div className="flex items-center justify-between gap-3">
                      <RiskBadge risk={a.risk} />
                      <span className="text-sm text-[var(--color-muted)]">
                        {new Date(a.createdAt).toLocaleString(language === 'zh-CN' ? 'zh-CN' : 'en-SG')}
                      </span>
                    </div>
                    <p className="m-0 mt-2 font-semibold">{a.senderDisplayName}</p>
                    <p className="m-0 text-[var(--color-muted)]">{a.excerpt}</p>
                    <p className="m-0 mt-1 text-sm text-[var(--color-muted)]">
                      {categoryLabel(a.category, language)} · {a.dismissedAt ? t('handled') : ''}
                    </p>
                  </div>
                </Link>
              ))
            )}
          </div>

          {alerts.length > 0 ? (
            <Button variant="ghost" className="mt-3" onClick={() => setConfirmClear(true)}>
              {t('clearAlerts')}
            </Button>
          ) : null}
        </Card>

        <Card>
          <h3 className="m-0 font-semibold">{t('demoControls')}</h3>
          <p className="text-sm text-[var(--color-muted)]">{t('demoControlsDesc')}</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => void simulateScan().catch(() => undefined)}>{t('simulateScan')}</Button>
            <Button
              variant="secondary"
              onClick={() => void injectMessage({ body: 'Dinner on Sunday at 6pm at the usual place. See you there!', senderName: 'Ah Ma' }).catch(() => undefined)}
            >
              {t('injectSafe')}
            </Button>
            <Button
              variant="secondary"
              onClick={() => void injectMessage({ body: 'URGENT: send your OTP now or your bank account will be suspended', senderName: 'DBS Bank' }).catch(() => undefined)}
            >
              {t('injectScamText')}
            </Button>
            <Button
              variant="secondary"
              onClick={() => void injectMessage({ body: 'URGENT: verify your bank account now, send your OTP code to avoid suspension', senderName: 'Unknown', type: 'image' }).catch(() => undefined)}
            >
              {t('injectScamImage')}
            </Button>
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmClear}
        title={t('clearAlerts')}
        body={t('clearAlertsConfirm')}
        confirmLabel={t('confirm')}
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          setConfirmClear(false)
          void purgeAlerts().then(() => {
            void queryClient.invalidateQueries({ queryKey: ['alerts'] })
            void refresh()
          })
        }}
      />
      <ConfirmDialog
        open={confirmDisconnect}
        title={t('disconnectWhatsapp')}
        body={t('disconnectConfirm')}
        confirmLabel={t('disconnectWhatsapp')}
        danger
        onCancel={() => setConfirmDisconnect(false)}
        onConfirm={() => {
          setConfirmDisconnect(false)
          void unlinkAccount(accountId).then(() => void refresh())
        }}
      />
    </Page>
  )
}

function statusText(status: string, t: (k: StringKey) => string): string {
  switch (status) {
    case 'ready': return t('connected')
    case 'connecting': case 'initializing': case 'qr': return t('connecting')
    case 'paused': return t('paused')
    case 'reconnecting': return t('reconnecting')
    case 'disconnected': return t('disconnected')
    case 'auth_failure': return t('needReauth')
    default: return t('status')
  }
}
function statusTone(status: string): 'ok' | 'warn' | 'bad' | 'neutral' {
  if (status === 'ready') return 'ok'
  if (status === 'paused' || status === 'reconnecting' || status === 'connecting' || status === 'qr' || status === 'initializing') return 'warn'
  if (status === 'auth_failure' || status === 'disconnected') return 'bad'
  return 'neutral'
}
