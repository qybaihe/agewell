import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { AppShell } from '../../components/layout/app-shell'
import { ConfirmSheet } from '../../components/ui/confirm-sheet'
import {
  BackLink,
  Button,
  ButtonLink,
  Card,
  Container,
  InfoList,
  Notice,
  PageSection
} from '../../components/ui/primitives'
import { useI18n } from '../../i18n/i18n-provider'
import { api } from '../../lib/api-client'
import { queryKeys } from '../../lib/query-client'

export function ClearAlertsPage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const alerts = useQuery({
    queryKey: queryKeys.alerts({ clear: 'true' }),
    queryFn: () => api.listAlerts({ limit: 100 })
  })
  const count = alerts.data?.alerts.length ?? 0
  const countLabel = alerts.data?.nextCursor ? `${count}+` : count
  const clear = useMutation({
    mutationFn: api.purgeAlerts,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['alerts'] })
      navigate('/guard/alerts', { replace: true })
    }
  })
  return (
    <AppShell>
      <PageSection id="clear-main">
        <Container reading>
          <BackLink to="/settings">{t('settings.back')}</BackLink>
          <p className="eyebrow mt-2">{t('settings.confirmEyebrow')}</p>
          <h1>{t('settings.clearQuestion')}</h1>
          <p className="muted">{t('settings.clearBody')}</p>
          {clear.isError ? (
            <Notice className="mt-3" variant="accent" title={t('common.errorTitle')} role="alert">
              {t('common.errorBody')}
            </Notice>
          ) : null}
          <Card className="mt-4">
            <InfoList
              items={[
                {
                  label: t('settings.whatDeleted'),
                  value: t('settings.alertsCount', { count: countLabel })
                },
                { label: t('settings.connectionKept'), value: t('settings.staysConnected') },
                { label: t('settings.contactsKept'), value: t('settings.kept') },
                { label: t('settings.undo'), value: t('common.no') }
              ]}
            />
          </Card>
          <div className="btn-row mt-4">
            <Button block disabled={count === 0} onClick={() => setConfirming(true)}>
              {t('settings.clearConfirm')}
            </Button>
            <ButtonLink variant="secondary" block to="/settings">
              {t('common.cancel')}
            </ButtonLink>
          </div>
        </Container>
      </PageSection>
      <ConfirmSheet
        open={confirming}
        title={t('settings.clearFinalTitle')}
        confirmLabel={t('settings.deleteAlerts')}
        cancelLabel={t('settings.goBack')}
        busy={clear.isPending}
        onClose={() => setConfirming(false)}
        onConfirm={() => clear.mutate()}
      >
        <p>{t('settings.clearFinalBody')}</p>
      </ConfirmSheet>
    </AppShell>
  )
}
