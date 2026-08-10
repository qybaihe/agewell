import { useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import type {
  ActionAnalysisResult,
  AnalysisOutcome,
  ArtifactKind,
  RiskLevel
} from '@kakisteps/domain'
import { AppShell } from '../../components/layout/app-shell'
import { ReadAloudBar } from '../../components/ui/read-aloud-bar'
import { AnswerBlock, EvidenceList, ResultHero } from '../../components/ui/result-blocks'
import {
  Button,
  ButtonLink,
  Card,
  Container,
  EmptyState,
  ExternalButtonLink,
  InfoList,
  Notice,
  PageSection
} from '../../components/ui/primitives'
import { RiskBadge } from '../../components/ui/status'
import { useToast } from '../../app/toast-provider'
import { useOwnerSession } from '../../hooks/use-owner-session'
import type { CopyKey } from '../../i18n/copy'
import { useI18n } from '../../i18n/i18n-provider'
import { buildIcs, downloadIcs, parseCalendarDate } from '../../lib/ics'
import { shareSafeSummary } from '../../lib/share'
import { api } from '../../lib/api-client'
import { useAnalyse } from './analyse-context'

function kindLabel(kind: ArtifactKind, t: ReturnType<typeof useI18n>['t']): string {
  const labels: Record<ArtifactKind, CopyKey> = {
    appointment: 'result.kind.appointment',
    notice: 'result.kind.notice',
    suspicious_message: 'result.kind.suspicious',
    medication_label: 'result.kind.medication',
    unknown: 'result.kind.unknown'
  }
  return t(labels[kind])
}

function designOutcome(): AnalysisOutcome | null {
  if (import.meta.env.VITE_ENABLE_DESIGN_STATES !== 'true') return null
  const state = new URLSearchParams(window.location.search).get('designState')
  if (state === 'failed') return { status: 'not_analyzed', reason: 'provider_error' }
  const risk: RiskLevel = state === 'medium' ? 'medium' : state === 'high' ? 'high' : 'low'
  const uncertain = state === 'uncertain'
  return {
    status: 'ok',
    result: {
      kind: uncertain ? 'unknown' : risk === 'low' ? 'appointment' : 'suspicious_message',
      risk,
      title: uncertain
        ? 'The content is too unclear to identify.'
        : risk === 'low'
          ? 'This looks like a real clinic appointment.'
          : risk === 'medium'
            ? 'This delivery message needs checking.'
            : 'This message is pretending to be your bank.',
      simpleSummary: uncertain
        ? 'Important words could not be read reliably, so no safety judgement was made.'
        : risk === 'low'
          ? 'Your appointment is on 1 September 2026 at 10:00 AM at Ang Mo Kio Polyclinic.'
          : 'The message creates urgency and asks for money or an OTP through an unverified channel.',
      nextStep: uncertain
        ? 'Submit a clearer image or ask a trusted person for help.'
        : risk === 'low'
          ? 'Save the appointment date and bring your NRIC and clinic card.'
          : risk === 'medium'
            ? 'Do not pay through the message; check in the courier’s official app.'
            : 'Delete the message and call your bank using the number on your card.',
      deadline: risk === 'low' ? '2026-09-01T10:00:00+08:00' : null,
      location: risk === 'low' ? '100 Ang Mo Kio Avenue 8, Singapore 569996' : null,
      evidence: uncertain
        ? ['The image is blurred and key words are incomplete.']
        : risk === 'low'
          ? [
              'A specific clinic, date and location are stated.',
              'No payment, OTP or suspicious link is requested.'
            ]
          : [
              'The message uses urgent pressure.',
              'It requests an OTP or payment.',
              'The link is not an official domain.'
            ],
      actions: risk === 'low' ? ['create_reminder', 'share_family'] : ['share_family', 'call_1799'],
      officialUrl: null,
      confidence: uncertain ? 0.34 : 0.94
    }
  }
}

function ResultActions({ result }: { result: ActionAnalysisResult }) {
  const { t, language } = useI18n()
  const toast = useToast()
  const session = useOwnerSession()
  const date = parseCalendarDate(result.deadline)
  const actions = result.actions.filter((action) => {
    if (action === 'create_reminder') return date !== null
    if (action === 'open_official_link')
      return result.officialUrl !== null && result.risk !== 'high'
    return true
  })
  const summary = `${result.title}\n\n${result.simpleSummary}\n\n${result.nextStep}`
  const email = useMutation({
    mutationFn: () => api.emailAnalysis(result, language),
    onSuccess: (delivery) =>
      toast.showToast({
        title:
          delivery.provider === 'mock'
            ? t('result.emailDemoSent')
            : t('result.emailSent', { recipient: delivery.recipientMasked })
      }),
    onError: () =>
      toast.showToast({ title: t('common.errorTitle'), message: t('result.emailFailed') })
  })
  const userAccount = session.data?.userAccount

  const addCalendar = () => {
    if (!date) return
    downloadIcs(
      buildIcs({
        title: result.title,
        start: date,
        location: result.location,
        description: result.nextStep
      })
    )
    toast.showToast({ title: t('result.calendarReady') })
  }

  const share = async () => {
    try {
      const shareResult = await shareSafeSummary('KakiSteps SG', summary)
      if (shareResult === 'copied') toast.showToast({ title: t('result.shareCopied') })
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        toast.showToast({ title: t('common.errorTitle'), message: t('common.errorBody') })
      }
    }
  }

  return (
    <Card surface>
      <h4>{t('result.actions')}</h4>
      <div className="stack mt-2">
        {userAccount?.childEmail ? (
          <Button block loading={email.isPending} onClick={() => email.mutate()}>
            {t('result.emailChild')}
          </Button>
        ) : (
          <ButtonLink
            block
            variant="secondary"
            to={
              userAccount
                ? '/account?return=%2Fanalyse%2Fresult'
                : '/account/register?return=%2Fanalyse%2Fresult'
            }
          >
            {userAccount ? t('result.addChildEmail') : t('result.loginToEmail')}
          </ButtonLink>
        )}
        {actions.map((action) => {
          if (action === 'create_reminder') {
            return (
              <Button block key={action} onClick={addCalendar}>
                {t('result.calendar')}
              </Button>
            )
          }
          if (action === 'share_family') {
            return (
              <Button block variant="secondary" key={action} onClick={() => void share()}>
                {t('result.share')}
              </Button>
            )
          }
          if (action === 'call_1799') {
            return (
              <ExternalButtonLink block variant="accent" key={action} href="tel:1799">
                {t('result.call')}
              </ExternalButtonLink>
            )
          }
          if (action === 'open_official_link' && result.officialUrl) {
            return (
              <ExternalButtonLink block variant="secondary" key={action} href={result.officialUrl}>
                {t('result.official')}
              </ExternalButtonLink>
            )
          }
          return null
        })}
      </div>
      {!date && result.actions.includes('create_reminder') ? (
        <p className="muted mt-2" style={{ fontSize: 'var(--fs-caption)' }}>
          {t('result.noCalendar')}
        </p>
      ) : null}
      {result.risk === 'high' ? (
        <p className="muted mt-2" style={{ fontSize: 'var(--fs-caption)' }}>
          {t('result.highBoundary')}
        </p>
      ) : null}
    </Card>
  )
}

function UncertainActions({ speechText, canRetake }: { speechText: string; canRetake: boolean }) {
  const { t } = useI18n()
  const toast = useToast()
  const share = async () => {
    try {
      const result = await shareSafeSummary('KakiSteps SG', speechText)
      if (result === 'copied') toast.showToast({ title: t('result.shareCopied') })
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        toast.showToast({ title: t('common.errorTitle'), message: t('common.errorBody') })
      }
    }
  }

  return (
    <Card surface>
      <h4>{t('result.actions')}</h4>
      <div className="stack mt-2">
        {canRetake ? (
          <ButtonLink block to="/analyse/camera">
            {t('result.retake')}
          </ButtonLink>
        ) : null}
        <Button block variant="secondary" onClick={() => void share()}>
          {t('result.share')}
        </Button>
      </div>
    </Card>
  )
}

function FailedResult({
  outcome
}: {
  outcome: Extract<AnalysisOutcome, { status: 'not_analyzed' }>
}) {
  const { t } = useI18n()
  const reasonKeys = {
    timeout: 'result.reason.timeout',
    provider_error: 'result.reason.provider_error',
    parse_failure: 'result.reason.parse_failure',
    invalid_input: 'result.reason.invalid_input'
  } satisfies Record<typeof outcome.reason, CopyKey>
  return (
    <AppShell showNav={false}>
      <ResultHero>
        <Container reading>
          <p className="eyebrow">{t('result.failed')}</p>
          <RiskBadge risk="failed" label={t('result.failed')} large />
          <h1>{t('result.failedTitle')}</h1>
          <p className="muted">{t('result.failedBody')}</p>
        </Container>
      </ResultHero>
      <PageSection>
        <Container reading>
          <Card>
            <h4>{t('common.errorTitle')}</h4>
            <p>{t(reasonKeys[outcome.reason])}</p>
          </Card>
          <div className="btn-row mt-4">
            <ButtonLink variant="accent" block to="/analyse/progress">
              {t('common.retry')}
            </ButtonLink>
            <ButtonLink variant="secondary" block to="/analyse">
              {t('analyse.chooseTitle')}
            </ButtonLink>
            <ButtonLink variant="quiet" to="/">
              {t('result.home')}
            </ButtonLink>
          </div>
        </Container>
      </PageSection>
    </AppShell>
  )
}

export function ResultPage() {
  const { t, language } = useI18n()
  const session = useOwnerSession()
  const analyse = useAnalyse()
  const navigate = useNavigate()
  const outcome = analyse.outcome ?? designOutcome()

  if (!outcome) {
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
  if (outcome.status === 'not_analyzed') return <FailedResult outcome={outcome} />

  const result = outcome.result
  const uncertain = result.kind === 'unknown' || result.confidence < 0.55
  const badgeRisk = uncertain ? 'unknown' : result.risk
  const badgeLabel = uncertain
    ? t('result.uncertain')
    : t(
        result.risk === 'high'
          ? 'result.high'
          : result.risk === 'medium'
            ? 'result.medium'
            : 'result.low'
      )
  const headline = uncertain
    ? t('result.uncertainTitle')
    : result.risk === 'high'
      ? t('result.highIntro')
      : result.risk === 'medium'
        ? t('result.mediumIntro')
        : result.title
  const intro = uncertain
    ? t('result.uncertainBody')
    : result.risk === 'low'
      ? t('result.lowIntro')
      : result.simpleSummary
  const speechText = [
    headline,
    result.simpleSummary,
    t('result.next'),
    result.nextStep,
    ...result.evidence
  ].join('. ')
  const factItems = [
    result.deadline ? { label: t('result.deadline'), value: result.deadline } : null,
    result.location ? { label: t('result.location'), value: result.location } : null
  ].filter((item): item is { label: string; value: string } => item !== null)

  return (
    <AppShell showNav={false}>
      <ResultHero>
        <Container reading>
          <p className="eyebrow">{t('result.eyebrow', { kind: kindLabel(result.kind, t) })}</p>
          <RiskBadge risk={badgeRisk} label={badgeLabel} large />
          <h1>{headline}</h1>
          <p className="muted">{intro}</p>
        </Container>
      </ResultHero>

      <PageSection id="result-read">
        <Container>
          <div className="result-grid">
            <div className="stack-lg">
              {result.risk === 'high' && !uncertain ? (
                <Notice variant="alert" title={t('result.highImmediateTitle')}>
                  {t('result.highImmediateBody')}
                </Notice>
              ) : null}
              <AnswerBlock title={t('result.what')}>
                <p>
                  <strong>{result.title}</strong> {result.simpleSummary}
                </p>
              </AnswerBlock>
              <AnswerBlock title={t('result.next')} accent>
                <p>
                  <strong>{result.nextStep}</strong>
                </p>
              </AnswerBlock>
              {factItems.length > 0 ? (
                <Card>
                  <h4>{t('result.details')}</h4>
                  <InfoList items={factItems} />
                </Card>
              ) : null}
              {result.evidence.length > 0 ? (
                <Card>
                  <h4>{t('result.evidence')}</h4>
                  <EvidenceList items={result.evidence} />
                </Card>
              ) : null}
            </div>

            <aside className="stack-lg">
              <ReadAloudBar
                text={speechText}
                language={language}
                auto={session.data?.speechEnabled ?? false}
              />
              {uncertain ? (
                <UncertainActions
                  speechText={speechText}
                  canRetake={analyse.input?.kind === 'image'}
                />
              ) : (
                <ResultActions result={result} />
              )}
              <Card>
                <h4>{t('result.again')}</h4>
                <div className="stack mt-2">
                  <Button
                    variant="ghost"
                    block
                    small
                    onClick={() => {
                      analyse.reset()
                      navigate('/analyse')
                    }}
                  >
                    {t('result.again')}
                  </Button>
                  <ButtonLink variant="quiet" small to="/">
                    {t('result.home')}
                  </ButtonLink>
                </div>
              </Card>
            </aside>
          </div>
        </Container>
      </PageSection>
    </AppShell>
  )
}
