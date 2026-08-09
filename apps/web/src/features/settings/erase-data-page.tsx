import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { AppShell } from '../../components/layout/app-shell'
import { ConfirmSheet } from '../../components/ui/confirm-sheet'
import { ConsentCard } from '../../components/ui/forms'
import {
  BackLink,
  Button,
  ButtonLink,
  Card,
  Checklist,
  Container,
  Notice,
  PageSection
} from '../../components/ui/primitives'
import { useI18n } from '../../i18n/i18n-provider'
import { api } from '../../lib/api-client'

export function EraseDataPage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [acknowledged, setAcknowledged] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const erase = useMutation({
    mutationFn: api.eraseSession,
    onSuccess: () => {
      queryClient.clear()
      navigate('/', { replace: true })
    },
    onError: () => setConfirming(false)
  })
  return (
    <AppShell>
      <PageSection id="erase-main">
        <Container reading>
          <BackLink to="/settings">{t('settings.back')}</BackLink>
          <p className="eyebrow mt-2">{t('settings.eraseCareful')}</p>
          <h1>{t('settings.eraseQuestion')}</h1>
          <p className="muted">{t('settings.eraseBody')}</p>
          {erase.isError ? (
            <Notice className="mt-3" variant="accent" title={t('common.errorTitle')} role="alert">
              {t('common.errorBody')}
            </Notice>
          ) : null}
          <Card className="mt-4">
            <h4>{t('settings.eraseEverything')}</h4>
            <Checklist
              negative
              items={[
                t('settings.erase1'),
                t('settings.erase2'),
                t('settings.erase3'),
                t('settings.erase4'),
                t('settings.erase5')
              ]}
            />
            <p className="muted mt-2 caption-copy">{t('settings.whatsappUntouched')}</p>
          </Card>
          <div className="mt-3">
            <ConsentCard
              checked={acknowledged}
              label={t('settings.eraseAck')}
              description={t('settings.eraseAckSub')}
              onChange={setAcknowledged}
            />
          </div>
          <div className="btn-row mt-4">
            <Button block disabled={!acknowledged} onClick={() => setConfirming(true)}>
              {t('settings.eraseButton')}
            </Button>
            <ButtonLink variant="secondary" block to="/settings">
              {t('common.cancel')}
            </ButtonLink>
          </div>
        </Container>
      </PageSection>
      <ConfirmSheet
        open={confirming}
        title={t('settings.eraseFinalTitle')}
        confirmLabel={t('settings.eraseConfirm')}
        cancelLabel={t('settings.keepData')}
        busy={erase.isPending}
        onClose={() => setConfirming(false)}
        onConfirm={() => erase.mutate()}
      >
        <p>{t('settings.eraseFinalBody')}</p>
      </ConfirmSheet>
    </AppShell>
  )
}
