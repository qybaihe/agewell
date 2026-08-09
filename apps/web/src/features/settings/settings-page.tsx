import { Link } from 'react-router-dom'
import { useMutation, useQueries, useQueryClient } from '@tanstack/react-query'
import type { SessionSummary, WhatsAppConnectionStatus } from '@kakisteps/domain'
import { AppShell } from '../../components/layout/app-shell'
import { SwitchControl } from '../../components/ui/forms'
import {
  Button,
  ButtonLink,
  Card,
  Container,
  InfoList,
  LoadingPage,
  PageSection
} from '../../components/ui/primitives'
import { StatusBadge } from '../../components/ui/status'
import { useToast } from '../../app/toast-provider'
import { useOwnerSession } from '../../hooks/use-owner-session'
import { useSpeech } from '../../hooks/use-speech'
import { useI18n } from '../../i18n/i18n-provider'
import { api } from '../../lib/api-client'
import { queryKeys } from '../../lib/query-client'

function statusLabel(status: WhatsAppConnectionStatus, t: ReturnType<typeof useI18n>['t']): string {
  if (status === 'ready') return t('guard.ready')
  if (status === 'paused') return t('guard.paused')
  if (status === 'auth_failure') return t('guard.reauth')
  if (status === 'disconnected') return t('guard.disconnected')
  if (status === 'idle') return t('guard.notConnected')
  return t('guard.reconnecting')
}

export function SettingsPage() {
  const session = useOwnerSession()
  const { t, language, setLanguage, isSaving } = useI18n()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [accounts, alerts] = useQueries({
    queries: [
      { queryKey: queryKeys.accounts, queryFn: api.listAccounts },
      {
        queryKey: queryKeys.alerts({ settings: 'true' }),
        queryFn: () => api.listAlerts({ limit: 100 })
      }
    ]
  })
  const account = accounts.data?.[0]
  const status = account?.status ?? 'idle'
  const guardConfigured = Boolean(account && status !== 'idle')
  const voice = useSpeech(t('settings.voiceSample'), language)

  const speechSetting = useMutation({
    mutationFn: (enabled: boolean) => api.updateSettings({ speechEnabled: enabled }),
    onMutate: async (enabled) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.session })
      const previous = queryClient.getQueryData<SessionSummary>(queryKeys.session)
      if (previous)
        queryClient.setQueryData(queryKeys.session, { ...previous, speechEnabled: enabled })
      return { previous }
    },
    onError: (_error, _enabled, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.session, context.previous)
      toast.showToast({ title: t('common.errorTitle'), message: t('common.errorBody') })
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.session })
  })

  const accountAction = useMutation({
    mutationFn: async (action: 'pause' | 'resume' | 'connect') => {
      if (!account) throw new Error('missing account')
      if (action === 'pause') return api.pauseAccount(account.id)
      if (action === 'resume') return api.resumeAccount(account.id)
      return api.connectAccount(account.id)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.accounts }),
    onError: () =>
      toast.showToast({ title: t('common.errorTitle'), message: t('common.errorBody') })
  })

  if (session.isPending || accounts.isPending || alerts.isPending)
    return <LoadingPage label={t('common.loading')} />
  const alertCount = alerts.data?.alerts.length ?? 0
  const alertCountLabel = alerts.data?.nextCursor ? `${alertCount}+` : alertCount
  const consentDate = session.data?.consentAt
    ? new Intl.DateTimeFormat(language === 'zh-CN' ? 'zh-CN' : 'en-SG', {
        dateStyle: 'medium',
        timeStyle: 'short'
      }).format(new Date(session.data.consentAt))
    : t('common.notAvailable')

  return (
    <AppShell>
      <PageSection id="settings-head" className="settings-page-head">
        <Container reading>
          <p className="eyebrow">{t('settings.eyebrow')}</p>
          <h1>{t('settings.title')}</h1>
          <p className="muted">{t('settings.lead')}</p>
        </Container>
      </PageSection>

      <PageSection id="settings-account" className="settings-section">
        <Container reading>
          <h2>{t('account.profileTitle')}</h2>
          <p className="muted">
            {session.data?.userAccount ? t('account.signedInLead') : t('account.lead')}
          </p>
          <Card className="mt-3 settings-card">
            {session.data?.userAccount ? (
              <InfoList
                items={[
                  { label: t('account.emailLabel'), value: session.data.userAccount.email },
                  {
                    label: t('account.childEmailLabel'),
                    value: session.data.userAccount.childEmail ?? t('common.notAvailable')
                  }
                ]}
              />
            ) : (
              <p>{t('account.memoryBody')}</p>
            )}
            <div className="btn-row mt-3">
              <ButtonLink variant="secondary" small to="/account">
                {session.data?.userAccount
                  ? t('account.childEmailTitle')
                  : t('account.registerButton')}
              </ButtonLink>
              {!session.data?.userAccount ? (
                <ButtonLink variant="ghost" small to="/account/login">
                  {t('account.loginButton')}
                </ButtonLink>
              ) : null}
            </div>
          </Card>
        </Container>
      </PageSection>

      <PageSection id="settings-language" className="settings-section">
        <Container reading>
          <h2>{t('settings.language')}</h2>
          <p className="muted">{t('settings.languageBody')}</p>
          <div
            className="settings-language-picker mt-3"
            role="radiogroup"
            aria-label={t('settings.language')}
            aria-busy={isSaving || undefined}
          >
            <label className="settings-language-option">
              <input
                type="radio"
                name="language"
                checked={language === 'en'}
                onChange={() => setLanguage('en')}
              />
              <span>{t('settings.english')}</span>
            </label>
            <label className="settings-language-option">
              <input
                type="radio"
                name="language"
                checked={language === 'zh-CN'}
                onChange={() => setLanguage('zh-CN')}
              />
              <span>{t('settings.chinese')}</span>
            </label>
          </div>
        </Container>
      </PageSection>

      <PageSection id="settings-voice" className="settings-section">
        <Container reading>
          <h2>{t('settings.voice')}</h2>
          <p className="muted">{t('settings.voiceBody')}</p>
          <Card className="mt-3">
            <SwitchControl
              checked={session.data?.speechEnabled ?? false}
              disabled={speechSetting.isPending}
              label={t('settings.voiceAuto')}
              onChange={(enabled) => speechSetting.mutate(enabled)}
            />
            <div className="btn-row mt-3">
              <Button
                variant="ghost"
                small
                disabled={!voice.supported}
                aria-pressed={voice.state === 'playing'}
                onClick={voice.toggle}
              >
                {voice.state === 'playing' ? t('result.pause') : t('settings.voiceTest')}
              </Button>
            </div>
          </Card>
        </Container>
      </PageSection>

      <PageSection id="settings-whatsapp" className="settings-section">
        <Container reading>
          <h2>{t('settings.whatsapp')}</h2>
          <Card className="mt-3">
            <div className="status-layout">
              <div>
                <p className="strong-label mb-0">{account?.label ?? t('guard.notConnected')}</p>
                <p className="muted mb-0 ui-copy">
                  {account?.maskedNumber ?? t('common.notAvailable')}
                </p>
              </div>
              <StatusBadge
                status={status}
                label={statusLabel(status, t)}
                pulse={status === 'reconnecting'}
              />
            </div>
            <div className="btn-row mt-3">
              <ButtonLink
                variant="secondary"
                small
                to={guardConfigured ? '/guard' : '/guard/setup'}
              >
                {guardConfigured ? t('settings.openDashboard') : t('guard.start')}
              </ButtonLink>
              {account && status === 'ready' ? (
                <Button
                  variant="ghost"
                  small
                  loading={accountAction.isPending}
                  onClick={() => accountAction.mutate('pause')}
                >
                  {t('guard.pause')}
                </Button>
              ) : account && status === 'paused' ? (
                <Button
                  variant="ghost"
                  small
                  loading={accountAction.isPending}
                  onClick={() => accountAction.mutate('resume')}
                >
                  {t('guard.resume')}
                </Button>
              ) : account && status !== 'idle' ? (
                <Button
                  variant="ghost"
                  small
                  loading={accountAction.isPending}
                  onClick={() => accountAction.mutate('connect')}
                >
                  {t('guard.reconnect')}
                </Button>
              ) : null}
              {account ? (
                <ButtonLink variant="ghost" small to="/settings/trusted-contacts">
                  {t('contacts.title')}
                </ButtonLink>
              ) : null}
              {account && status !== 'idle' ? (
                <ButtonLink variant="ghost" small to="/settings/disconnect">
                  {t('guard.disconnect')}
                </ButtonLink>
              ) : null}
            </div>
          </Card>
        </Container>
      </PageSection>

      <PageSection id="settings-data" className="settings-section">
        <Container reading>
          <h2>{t('settings.data')}</h2>
          <Card className="mt-3">
            <InfoList
              items={[
                {
                  label: t('settings.cloud'),
                  value: session.data?.consentGiven
                    ? t('settings.allowed')
                    : t('settings.notAllowed')
                },
                { label: t('settings.consentGiven'), value: consentDate },
                { label: t('settings.history'), value: t('settings.never') },
                { label: t('settings.alertCount'), value: alertCountLabel }
              ]}
            />
            <div className="btn-row mt-3">
              <ButtonLink variant="ghost" small to="/guard/setup/how">
                {t('settings.readHandling')}
              </ButtonLink>
              <ButtonLink variant="ghost" small to="/guard/setup/consent?return=settings">
                {t('settings.reviewConsent')}
              </ButtonLink>
            </div>
          </Card>
        </Container>
      </PageSection>

      <PageSection id="settings-danger" className="settings-section">
        <Container reading>
          <h2>{t('settings.careful')}</h2>
          <p className="muted">{t('settings.carefulBody')}</p>
          <div className="stack mt-3">
            <Link className="choice" to="/settings/clear-alerts">
              <span className="choice__body">
                <span className="choice__title">{t('settings.clearTitle')}</span>
                <span className="choice__desc">{t('settings.clearDesc')}</span>
              </span>
              <span className="choice__go" aria-hidden="true">
                →
              </span>
            </Link>
            <Link className="choice" to="/settings/disconnect" aria-disabled={!account}>
              <span className="choice__body">
                <span className="choice__title">{t('settings.disconnectTitle')}</span>
                <span className="choice__desc">{t('settings.disconnectDesc')}</span>
              </span>
              <span className="choice__go" aria-hidden="true">
                →
              </span>
            </Link>
            <Link className="choice" to="/settings/erase">
              <span className="choice__body">
                <span className="choice__title">{t('settings.eraseTitle')}</span>
                <span className="choice__desc">{t('settings.eraseDesc')}</span>
              </span>
              <span className="choice__go" aria-hidden="true">
                →
              </span>
            </Link>
          </div>
        </Container>
      </PageSection>
    </AppShell>
  )
}
