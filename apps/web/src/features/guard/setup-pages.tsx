import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { AppShell } from '../../components/layout/app-shell'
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
import { useOwnerSession } from '../../hooks/use-owner-session'
import { useI18n } from '../../i18n/i18n-provider'
import { api, ApiClientError } from '../../lib/api-client'
import { queryKeys } from '../../lib/query-client'

export function GuardOverviewPage() {
  const { t } = useI18n()
  const session = useOwnerSession()
  if (session.data?.whatsappAccount && session.data.whatsappAccount.state.status !== 'idle') {
    return <Navigate to="/guard" replace />
  }
  return (
    <AppShell>
      <PageSection id="guard-hero">
        <Container reading>
          <BackLink to="/">{t('common.backHome')}</BackLink>
          <p className="eyebrow mt-2">{t('guard.overviewEyebrow')}</p>
          <h1>{t('guard.overviewTitle')}</h1>
          <p>{t('guard.overviewLead')}</p>
          <div className="btn-row mt-3">
            <ButtonLink variant="accent" block to="/guard/setup/how">
              {t('guard.start')}
            </ButtonLink>
          </div>
        </Container>
      </PageSection>
      <PageSection id="guard-does">
        <Container>
          <div className="grid-2">
            <Card>
              <h3>{t('guard.does')}</h3>
              <Checklist items={[t('guard.does1'), t('guard.does2'), t('guard.does3')]} />
            </Card>
            <Card>
              <h3>{t('guard.never')}</h3>
              <Checklist
                negative
                items={[t('guard.never1'), t('guard.never2'), t('guard.never3')]}
              />
            </Card>
          </div>
        </Container>
      </PageSection>
      <PageSection>
        <Container reading>
          <Card surface>
            <h3>{t('guard.start')}</h3>
            <ol className="steps mt-2">
              <li className="is-active">{t('guard.howTitle')}</li>
              <li>{t('guard.consentTitle')}</li>
              <li>{t('guard.nameTitle')}</li>
              <li>{t('guard.readyTitle')}</li>
            </ol>
          </Card>
        </Container>
      </PageSection>
    </AppShell>
  )
}

export function GuardHowPage() {
  const { t } = useI18n()
  return (
    <AppShell showNav={false}>
      <PageSection id="how-main">
        <Container reading>
          <BackLink to="/guard/setup">{t('common.back')}</BackLink>
          <p className="eyebrow mt-2">{t('guard.howStep')}</p>
          <h1>{t('guard.howTitle')}</h1>
          <p className="muted">{t('guard.howLead')}</p>
          <div className="stack-lg mt-4">
            <div className="answer-block">
              <h3>{t('guard.sentTitle')}</h3>
              <p>{t('guard.sentBody')}</p>
            </div>
            <div className="answer-block">
              <h3>{t('guard.keptTitle')}</h3>
              <p>{t('guard.keptBody')}</p>
            </div>
            <div className="answer-block">
              <h3>{t('guard.controlsTitle')}</h3>
              <p>{t('guard.controlsBody')}</p>
            </div>
            <div className="answer-block">
              <h3>{t('guard.privateTitle')}</h3>
              <p>{t('guard.privateBody')}</p>
            </div>
          </div>
          <div className="btn-row mt-4">
            <ButtonLink variant="accent" block to="/guard/setup/consent">
              {t('guard.continueConsent')}
            </ButtonLink>
            <ButtonLink variant="quiet" to="/guard/setup">
              {t('common.back')}
            </ButtonLink>
          </div>
        </Container>
      </PageSection>
    </AppShell>
  )
}

export function GuardConsentPage() {
  const { t } = useI18n()
  const session = useOwnerSession()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const returnToSettings = params.get('return') === 'settings'
  const [monitoring, setMonitoring] = useState(session.data?.consentGiven ?? false)
  const [cloud, setCloud] = useState(session.data?.consentGiven ?? false)
  const [submitted, setSubmitted] = useState(false)
  const mutation = useMutation({
    mutationFn: api.saveConsent,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.session })
      navigate(returnToSettings ? '/settings' : '/guard/setup/name')
    }
  })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    setSubmitted(true)
    if (!monitoring || !cloud) return
    mutation.mutate(1)
  }
  return (
    <AppShell showNav={false}>
      <PageSection id="consent-main">
        <Container reading>
          <BackLink to="/guard/setup/how">{t('common.back')}</BackLink>
          <p className="eyebrow mt-2">{t('guard.consentStep')}</p>
          <h1>{t('guard.consentTitle')}</h1>
          <p className="muted">{t('guard.consentLead')}</p>
          <form className="mt-4" onSubmit={submit}>
            <ConsentCard
              checked={monitoring}
              invalid={submitted && !monitoring}
              label={t('guard.consentMonitor')}
              description={t('guard.consentMonitorSub')}
              onChange={setMonitoring}
            />
            <ConsentCard
              checked={cloud}
              invalid={submitted && !cloud}
              label={t('guard.consentCloud')}
              description={t('guard.consentCloudSub')}
              onChange={setCloud}
            />
            {submitted && (!monitoring || !cloud) ? (
              <p className="error mt-2" role="alert">
                {t('guard.consentLead')}
              </p>
            ) : null}
            {mutation.isError ? (
              <Notice variant="accent" role="alert" className="mt-3" title={t('common.errorTitle')}>
                {mutation.error instanceof ApiClientError
                  ? mutation.error.message
                  : t('common.errorBody')}
              </Notice>
            ) : null}
            <div className="btn-row mt-4">
              <Button type="submit" variant="accent" block loading={mutation.isPending}>
                {returnToSettings ? t('common.done') : t('guard.continue')}
              </Button>
              <ButtonLink variant="quiet" to={returnToSettings ? '/settings' : '/guard/setup'}>
                {t('common.cancel')}
              </ButtonLink>
            </div>
          </form>
        </Container>
      </PageSection>
    </AppShell>
  )
}

export function GuardNamePage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const session = useOwnerSession()
  const accounts = useQuery({ queryKey: queryKeys.accounts, queryFn: api.listAccounts })
  const existing = accounts.data?.[0]
  const [label, setLabel] = useState(t('guard.nameDefault'))
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    if (existing) setLabel(existing.label)
  }, [existing])

  const mutation = useMutation({
    mutationFn: async () => {
      const account = existing ?? (await api.createAccount(label.trim()))
      await api.connectAccount(account.id)
      return account
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.accounts }),
        queryClient.invalidateQueries({ queryKey: queryKeys.session })
      ])
      navigate('/guard/setup/qr')
    }
  })
  if (!session.data?.consentGiven) return <Navigate to="/guard/setup/consent" replace />
  const submit = (event: FormEvent) => {
    event.preventDefault()
    setSubmitted(true)
    if (!label.trim() || label.trim().length > 60) return
    mutation.mutate()
  }
  return (
    <AppShell showNav={false}>
      <PageSection id="name-main">
        <Container reading>
          <BackLink to="/guard/setup/consent">{t('common.back')}</BackLink>
          <p className="eyebrow mt-2">{t('guard.nameStep')}</p>
          <h1>
            {existing
              ? t('guard.relinkNameTitle', { label: existing.label })
              : t('guard.nameTitle')}
          </h1>
          <p className="muted">{existing ? t('guard.relinkNameLead') : t('guard.nameLead')}</p>
          <form className="mt-4" onSubmit={submit}>
            <div className="field">
              <label htmlFor="connection-name">{t('guard.nameLabel')}</label>
              <input
                className={`input${submitted && !label.trim() ? ' is-error' : ''}`}
                id="connection-name"
                value={label}
                maxLength={60}
                autoComplete="off"
                readOnly={Boolean(existing)}
                onChange={(event) => setLabel(event.target.value)}
              />
              <p className="hint">{existing ? t('guard.relinkNameHint') : t('guard.nameHint')}</p>
            </div>
            {mutation.isError ? (
              <Notice variant="accent" role="alert" title={t('common.errorTitle')}>
                {mutation.error instanceof ApiClientError
                  ? mutation.error.message
                  : t('common.errorBody')}
              </Notice>
            ) : null}
            <div className="btn-row mt-4">
              <Button
                type="submit"
                variant="accent"
                block
                loading={mutation.isPending || accounts.isPending}
              >
                {t('guard.createQr')}
              </Button>
              <ButtonLink variant="quiet" to="/guard/setup/consent">
                {t('common.back')}
              </ButtonLink>
            </div>
          </form>
        </Container>
      </PageSection>
    </AppShell>
  )
}
