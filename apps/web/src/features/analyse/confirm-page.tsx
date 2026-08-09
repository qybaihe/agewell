import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { AppShell } from '../../components/layout/app-shell'
import {
  Button,
  ButtonLink,
  Card,
  Container,
  EmptyState,
  Notice,
  PageSection
} from '../../components/ui/primitives'
import { Chip } from '../../components/ui/status'
import { useOwnerSession } from '../../hooks/use-owner-session'
import { useI18n } from '../../i18n/i18n-provider'
import { api, ApiClientError } from '../../lib/api-client'
import { queryKeys } from '../../lib/query-client'
import { useAnalyse } from './analyse-context'

function formatBytes(bytes: number): string {
  if (bytes === 0) return '—'
  if (bytes < 1024 * 1024) return `${Math.ceil(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function ConfirmPage() {
  const { t } = useI18n()
  const analyse = useAnalyse()
  const session = useOwnerSession()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [agreed, setAgreed] = useState(session.data?.consentGiven ?? false)
  const [showConsentError, setShowConsentError] = useState(false)
  const consent = useMutation({
    mutationFn: api.saveConsent,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.session })
      navigate('/analyse/progress')
    }
  })

  if (!analyse.input) {
    return (
      <AppShell showNav={false}>
        <PageSection>
          <Container reading>
            <EmptyState title={t('analyse.noInputTitle')} body={t('analyse.noInputBody')}>
              <div className="btn-row mt-4" style={{ justifyContent: 'center' }}>
                <ButtonLink variant="accent" to="/analyse">
                  {t('analyse.chooseTitle')}
                </ButtonLink>
              </div>
            </EmptyState>
          </Container>
        </PageSection>
      </AppShell>
    )
  }

  const needsConsent = !session.data?.consentGiven
  const start = () => {
    if (needsConsent && !agreed) {
      setShowConsentError(true)
      return
    }
    if (needsConsent) consent.mutate(1)
    else navigate('/analyse/progress')
  }
  const editTarget = analyse.input.kind === 'text' ? '/analyse/text' : '/analyse/upload'

  return (
    <AppShell showNav={false}>
      <PageSection id="confirm-main">
        <Container reading>
          <Button
            variant="quiet"
            onClick={() => {
              analyse.reset()
              navigate('/analyse')
            }}
          >
            {t('analyse.startOver')}
          </Button>
          <p className="eyebrow mt-2">{t('analyse.confirmStep')}</p>
          <h1>{t('analyse.confirmTitle')}</h1>

          <Card className="mt-3">
            <div className="alert-row__top">
              <Chip>
                {analyse.input.kind === 'text'
                  ? t('analyse.pastedText')
                  : t('analyse.selectedImage')}
              </Chip>
              {analyse.input.demoLabel ? (
                <Chip variant="muted">{t('analyse.demoSample')}</Chip>
              ) : null}
            </div>
            {analyse.input.kind === 'text' ? (
              <p className="preview-text mt-2">{analyse.input.text}</p>
            ) : (
              <div className="image-preview mt-2">
                <img src={analyse.input.previewUrl} alt={analyse.input.fileName} />
                <div className="image-preview__meta">
                  <strong>{analyse.input.fileName}</strong> · {formatBytes(analyse.input.size)}
                </div>
              </div>
            )}
          </Card>

          <div className="btn-row mt-3">
            <ButtonLink variant="ghost" small to={editTarget}>
              {analyse.input.kind === 'text' ? t('analyse.editText') : t('analyse.replace')}
            </ButtonLink>
          </div>

          <Notice variant="accent" className="mt-4" title={t('analyse.cloudTitle')}>
            {t('analyse.cloudBody')}
          </Notice>

          {needsConsent ? (
            <div className="mt-3">
              <label className="consent">
                <input
                  type="checkbox"
                  checked={agreed}
                  aria-invalid={showConsentError && !agreed}
                  onChange={(event) => {
                    setAgreed(event.target.checked)
                    setShowConsentError(false)
                  }}
                />
                <span className="box" aria-hidden="true" />
                <span>
                  <span className="consent__label">{t('analyse.consent')}</span>
                  <span className="consent__sub">{t('analyse.consentSub')}</span>
                </span>
              </label>
              {showConsentError && !agreed ? (
                <p className="error mt-2" role="alert">
                  {t('analyse.consentSub')}
                </p>
              ) : null}
            </div>
          ) : null}

          {consent.isError ? (
            <Notice variant="accent" role="alert" className="mt-3" title={t('common.errorTitle')}>
              {consent.error instanceof ApiClientError
                ? consent.error.message
                : t('common.errorBody')}
            </Notice>
          ) : null}

          <div className="btn-row mt-4">
            <Button variant="accent" block loading={consent.isPending} onClick={start}>
              {t('analyse.start')}
            </Button>
            <ButtonLink variant="quiet" to="/analyse">
              {t('common.cancel')}
            </ButtonLink>
          </div>
        </Container>
      </PageSection>
    </AppShell>
  )
}
