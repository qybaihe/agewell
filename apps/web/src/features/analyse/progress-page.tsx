import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AppShell } from '../../components/layout/app-shell'
import { ConfirmSheet } from '../../components/ui/confirm-sheet'
import { ProgressSteps, Spinner } from '../../components/ui/progress'
import {
  Button,
  ButtonLink,
  Card,
  Container,
  EmptyState,
  PageSection
} from '../../components/ui/primitives'
import { useOwnerSession } from '../../hooks/use-owner-session'
import { useI18n } from '../../i18n/i18n-provider'
import { api, ApiClientError } from '../../lib/api-client'
import { useAnalyse } from './analyse-context'

function fileAsDataUrl(file: File, signal: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    const abort = () => {
      reader.abort()
      reject(new DOMException('Analysis cancelled', 'AbortError'))
    }
    signal.addEventListener('abort', abort, { once: true })
    reader.onload = () => {
      signal.removeEventListener('abort', abort)
      if (typeof reader.result === 'string') resolve(reader.result)
      else reject(new Error('Image could not be read'))
    }
    reader.onerror = () => {
      signal.removeEventListener('abort', abort)
      reject(reader.error ?? new Error('Image could not be read'))
    }
    reader.readAsDataURL(file)
  })
}

export function ProgressPage() {
  const { t, language } = useI18n()
  const session = useOwnerSession()
  const analyse = useAnalyse()
  const navigate = useNavigate()
  const [stage, setStage] = useState(0)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const cancelledRef = useRef(false)

  useEffect(() => {
    if (!analyse.input || !session.data) return
    const controller = new AbortController()
    abortRef.current = controller
    cancelledRef.current = false
    const timers = [
      window.setTimeout(() => setStage(1), 450),
      window.setTimeout(() => setStage(2), 1_100),
      window.setTimeout(() => setStage(3), 2_000)
    ]
    const run = async () => {
      try {
        const outcome =
          analyse.input?.kind === 'text'
            ? await api.analyseText(analyse.input.text, language, controller.signal)
            : analyse.input?.kind === 'image'
              ? await api.analyseImage(
                  analyse.input.imageDataUrl ??
                    (analyse.input.file
                      ? await fileAsDataUrl(analyse.input.file, controller.signal)
                      : ''),
                  analyse.input.caption,
                  language,
                  controller.signal
                )
              : null
        if (!outcome || cancelledRef.current || controller.signal.aborted) return
        analyse.setOutcome(outcome)
        navigate('/analyse/result', { replace: true })
      } catch (error) {
        if (cancelledRef.current || controller.signal.aborted) return
        if (error instanceof ApiClientError && error.status === 429) {
          navigate('/error/rate-limit', { replace: true })
          return
        }
        if (error instanceof ApiClientError && error.code === 'consent_required') {
          navigate('/analyse/confirm', { replace: true })
          return
        }
        if (!navigator.onLine) {
          navigate('/error/offline', { replace: true })
          return
        }
        analyse.setOutcome({ status: 'not_analyzed', reason: 'provider_error' })
        navigate('/analyse/result', { replace: true })
      }
    }
    const startTimer = window.setTimeout(() => void run(), 0)
    return () => {
      window.clearTimeout(startTimer)
      timers.forEach(window.clearTimeout)
      controller.abort()
    }
  }, [analyse.input, analyse.setOutcome, language, navigate, session.data])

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

  const steps = [
    t('analyse.stageUpload'),
    t('analyse.stageRead'),
    t('analyse.stageRisk'),
    t('analyse.stageAnswer')
  ]
  const cancel = () => {
    cancelledRef.current = true
    abortRef.current?.abort()
    analyse.reset()
    navigate('/analyse', { replace: true })
  }

  return (
    <AppShell showNav={false}>
      <PageSection id="progress-main">
        <Container reading className="center">
          <p className="eyebrow">{t('analyse.progressStep')}</p>
          <h1>{t('analyse.progressTitle')}</h1>
          <p className="muted">{t('analyse.progressLead')}</p>
          <div className="mt-4 mb-4">
            <Spinner label={t('analyse.progressTitle')} />
          </div>
          <Card className="text-left">
            <ProgressSteps steps={steps} active={stage} />
          </Card>
          <div className="btn-row mt-4" style={{ justifyContent: 'center' }}>
            <Button variant="ghost" onClick={() => setConfirmOpen(true)}>
              {t('analyse.cancelAnalysis')}
            </Button>
          </div>
        </Container>
      </PageSection>
      <ConfirmSheet
        open={confirmOpen}
        title={t('analyse.cancelTitle')}
        confirmLabel={t('analyse.cancelConfirm')}
        cancelLabel={t('analyse.keepWaiting')}
        onConfirm={cancel}
        onClose={() => setConfirmOpen(false)}
      >
        <p>{t('analyse.cancelBody')}</p>
      </ConfirmSheet>
    </AppShell>
  )
}
