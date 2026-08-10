import { useEffect } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import type { CopyKey } from '../../i18n/copy'
import { AppShell } from '../../components/layout/app-shell'
import {
  BackLink,
  Button,
  ButtonLink,
  Card,
  Container,
  ExternalButtonLink,
  Notice,
  PageSection
} from '../../components/ui/primitives'
import { useRealtime } from '../../hooks/use-realtime'
import { useI18n } from '../../i18n/i18n-provider'
import { api } from '../../lib/api-client'

type SystemKind = 'offline' | 'reconnecting' | 'model' | 'rate' | 'image' | 'session'
const stateCopy: Record<SystemKind, { eyebrow: CopyKey; title: CopyKey; body: CopyKey }> = {
  offline: {
    eyebrow: 'system.offlineEyebrow',
    title: 'system.offlineTitle',
    body: 'system.offlineBody'
  },
  reconnecting: {
    eyebrow: 'system.reconnectingEyebrow',
    title: 'system.reconnectingTitle',
    body: 'system.reconnectingBody'
  },
  model: { eyebrow: 'system.modelEyebrow', title: 'system.modelTitle', body: 'system.modelBody' },
  rate: { eyebrow: 'system.rateEyebrow', title: 'system.rateTitle', body: 'system.rateBody' },
  image: { eyebrow: 'system.imageEyebrow', title: 'system.imageTitle', body: 'system.imageBody' },
  session: {
    eyebrow: 'system.sessionEyebrow',
    title: 'system.sessionTitle',
    body: 'system.sessionBody'
  }
}

function isSystemKind(value: string | undefined): value is SystemKind {
  return Boolean(value && value in stateCopy)
}

function resolveSystemKind(value: string | undefined): SystemKind {
  if (value === 'rate-limit') return 'rate'
  return isSystemKind(value) ? value : 'reconnecting'
}

export default function SystemStatePage() {
  const { kind: rawKind } = useParams()
  const kind = resolveSystemKind(rawKind)
  const copy = stateCopy[kind]
  const { t } = useI18n()
  const navigate = useNavigate()
  const realtime = useRealtime()
  const queryClient = useQueryClient()
  const retry = useMutation({
    mutationFn: async () => {
      if (kind === 'session') await api.createSession()
      else if (kind === 'reconnecting') realtime.reconnect()
      else await api.getHealth()
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries()
      navigate(kind === 'image' ? '/analyse/upload' : kind === 'rate' ? '/analyse/progress' : '/', {
        replace: true
      })
    }
  })

  useEffect(() => {
    if (kind !== 'offline') return
    const onOnline = () => {
      void queryClient.invalidateQueries()
      navigate(-1)
    }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [kind, navigate, queryClient])

  const imageReason = new URLSearchParams(window.location.search).get('reason')
  const imageReasonKey: CopyKey =
    imageReason === 'format'
      ? 'system.imageFormat'
      : imageReason === 'read'
        ? 'system.imageRead'
        : 'system.imageSize'

  return (
    <AppShell showNav={kind !== 'session'}>
      <PageSection id={`system-${kind}`}>
        <Container reading className="center">
          {kind === 'image' ? (
            <BackLink to="/analyse/upload">{t('system.backUpload')}</BackLink>
          ) : null}
          <div className="system-icon mt-3" aria-hidden="true">
            {kind === 'offline' ? '×' : kind === 'rate' ? 'Ⅱ' : kind === 'image' ? '!' : '•'}
          </div>
          <p className="eyebrow">{t(copy.eyebrow)}</p>
          <h1>{t(copy.title)}</h1>
          <p className="muted">{t(copy.body)}</p>

          {kind === 'image' ? (
            <Card className="mt-4 text-left">
              <h4>{t('system.reason')}</h4>
              <p>{t(imageReasonKey)}</p>
            </Card>
          ) : kind === 'model' ? (
            <Notice
              className="mt-4 text-left"
              variant="strong"
              title={t('system.modelMeaningTitle')}
            >
              {t('system.modelMeaningBody')}
            </Notice>
          ) : kind === 'session' ? (
            <Card className="mt-4 text-left">
              <h4>{t('system.sessionNextTitle')}</h4>
              <p>{t('system.sessionNextBody')}</p>
            </Card>
          ) : null}

          {kind === 'reconnecting' ? (
            <div
              className="spinner mt-4 mb-4"
              role="status"
              aria-label={t('system.statusReconnecting')}
            />
          ) : null}
          {retry.isError ? (
            <Notice
              className="mt-3 text-left"
              variant="accent"
              title={t('common.errorTitle')}
              role="alert"
            >
              {t('common.errorBody')}
            </Notice>
          ) : null}
          <div className="btn-row mt-4 centered-actions">
            {kind === 'image' ? (
              <>
                <ButtonLink variant="accent" to="/analyse/upload">
                  {t('system.chooseImage')}
                </ButtonLink>
                <ButtonLink variant="secondary" to="/analyse/text">
                  {t('system.typeInstead')}
                </ButtonLink>
              </>
            ) : kind === 'rate' ? (
              <ButtonLink variant="accent" to="/analyse/progress">
                {t('system.tryMinute')}
              </ButtonLink>
            ) : (
              <Button variant="accent" loading={retry.isPending} onClick={() => retry.mutate()}>
                {kind === 'session' ? t('system.startFresh') : t('system.tryAgain')}
              </Button>
            )}
            {kind !== 'session' && kind !== 'image' && kind !== 'rate' ? (
              <ButtonLink variant="secondary" to="/guard/alerts">
                {t('system.readAlerts')}
              </ButtonLink>
            ) : null}
            <ButtonLink variant="quiet" to="/">
              {t('common.backHome')}
            </ButtonLink>
          </div>
          {kind === 'model' ? (
            <p className="muted mt-4 ui-copy">
              {t('system.modelHelp')}{' '}
              <ExternalButtonLink href="tel:1799" variant="quiet" small>
                {t('result.call')}
              </ExternalButtonLink>
            </p>
          ) : null}
        </Container>
      </PageSection>
    </AppShell>
  )
}
