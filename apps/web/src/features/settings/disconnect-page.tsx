import { useState } from 'react'
import { useMutation, useQueries, useQueryClient } from '@tanstack/react-query'
import { Navigate, useNavigate } from 'react-router-dom'
import { AppShell } from '../../components/layout/app-shell'
import { ConfirmSheet } from '../../components/ui/confirm-sheet'
import { RadioCardGroup } from '../../components/ui/forms'
import {
  BackLink,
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
import { api } from '../../lib/api-client'
import { queryKeys } from '../../lib/query-client'

type AlertChoice = 'keep' | 'clear'

export function DisconnectPage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [choice, setChoice] = useState<AlertChoice | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [partialError, setPartialError] = useState<string | null>(null)
  const [accounts, alerts] = useQueries({
    queries: [
      { queryKey: queryKeys.accounts, queryFn: api.listAccounts },
      {
        queryKey: queryKeys.alerts({ disconnect: 'true' }),
        queryFn: () => api.listAlerts({ limit: 100 })
      }
    ]
  })
  const account = accounts.data?.[0]
  const count = alerts.data?.alerts.length ?? 0
  const countLabel = alerts.data?.nextCursor ? `${count}+` : count
  const disconnect = useMutation({
    mutationFn: async () => {
      if (!account || !choice) throw new Error('missing selection')
      await api.unlinkAccount(account.id)
      if (choice === 'clear') {
        try {
          await api.purgeAlerts()
        } catch (error) {
          setPartialError(t('settings.disconnectPartial'))
          throw error
        }
      }
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.accounts }),
        queryClient.invalidateQueries({ queryKey: queryKeys.session }),
        queryClient.invalidateQueries({ queryKey: ['alerts'] })
      ])
      navigate('/guard/setup', { replace: true })
    },
    onError: () => setConfirming(false)
  })

  if (accounts.isPending || alerts.isPending) return <LoadingPage label={t('common.loading')} />
  if (!account) return <Navigate to="/settings" replace />
  return (
    <AppShell>
      <PageSection id="disconnect-main">
        <Container reading>
          <BackLink to="/settings">{t('settings.back')}</BackLink>
          <p className="eyebrow mt-2">{t('settings.confirmEyebrow')}</p>
          <h1>{t('settings.disconnectQuestion', { label: account.label })}</h1>
          <p className="muted">{t('settings.disconnectBody')}</p>
          {disconnect.isError ? (
            <Notice className="mt-3" variant="accent" title={t('common.errorTitle')} role="alert">
              {partialError ?? t('common.errorBody')}
            </Notice>
          ) : null}
          <Card className="mt-4">
            <InfoList
              items={[
                {
                  label: t('guard.connection'),
                  value: `${account.label} · ${account.maskedNumber ?? '—'}`
                },
                { label: t('settings.authorization'), value: t('settings.deleted') },
                { label: t('settings.guardAgain'), value: t('settings.newQrNeeded') },
                { label: t('settings.contactsKept'), value: t('settings.kept') }
              ]}
            />
          </Card>
          <h3 className="mt-4">{t('settings.alertChoice')}</h3>
          <p className="muted">{t('settings.chooseOne')}</p>
          <div className="mt-2">
            <RadioCardGroup<AlertChoice>
              label={t('settings.alertChoice')}
              name="alerts"
              value={choice}
              onChange={setChoice}
              options={[
                {
                  value: 'keep',
                  label: t('settings.keepAlerts', { count: countLabel }),
                  description: t('settings.keepAlertsSub')
                },
                {
                  value: 'clear',
                  label: t('settings.deleteAlertsToo'),
                  description: t('settings.deleteAlertsSub')
                }
              ]}
            />
          </div>
          <div className="btn-row mt-4">
            <Button block disabled={!choice} onClick={() => setConfirming(true)}>
              {t('settings.disconnectTitle')}
            </Button>
            <ButtonLink variant="secondary" block to="/settings">
              {t('common.cancel')}
            </ButtonLink>
          </div>
        </Container>
      </PageSection>
      <ConfirmSheet
        open={confirming}
        title={t('settings.disconnectFinalTitle')}
        confirmLabel={t('settings.disconnectConfirm')}
        cancelLabel={t('settings.stayConnected')}
        busy={disconnect.isPending}
        onClose={() => setConfirming(false)}
        onConfirm={() => disconnect.mutate()}
      >
        <p>{t('settings.disconnectFinalBody')}</p>
      </ConfirmSheet>
    </AppShell>
  )
}
