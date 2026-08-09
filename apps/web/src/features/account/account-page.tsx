import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AppShell } from '../../components/layout/app-shell'
import { TextInput } from '../../components/ui/forms'
import {
  Button,
  ButtonLink,
  Card,
  Container,
  InfoList,
  LoadingPage,
  Notice,
  PageSection
} from '../../components/ui/primitives'
import { useOwnerSession } from '../../hooks/use-owner-session'
import { useI18n } from '../../i18n/i18n-provider'
import { api } from '../../lib/api-client'
import { queryKeys } from '../../lib/query-client'

function validEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

export function AccountPage() {
  const { t, language } = useI18n()
  const session = useOwnerSession()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [childEmail, setChildEmail] = useState('')
  const [emailError, setEmailError] = useState<string | null>(null)
  const account = session.data?.userAccount
  const requestedReturn = searchParams.get('return')
  const returnTo =
    requestedReturn?.startsWith('/') && !requestedReturn.startsWith('//') ? requestedReturn : null

  useEffect(() => {
    setChildEmail(account?.childEmail ?? '')
  }, [account?.childEmail])

  const saveChild = useMutation({
    mutationFn: (value: string | null) => api.updateChildEmail(value),
    onSuccess: async () => {
      setEmailError(null)
      await queryClient.invalidateQueries({ queryKey: queryKeys.session })
      if (returnTo) navigate(returnTo, { replace: true })
    }
  })
  const logout = useMutation({
    mutationFn: api.logout,
    onSuccess: () => {
      queryClient.clear()
      navigate('/account/login', { replace: true })
    }
  })

  if (session.isPending) return <LoadingPage label={t('common.loading')} />

  const submitChildEmail = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const value = childEmail.trim()
    if (!validEmail(value)) {
      setEmailError(t('account.childEmailInvalid'))
      return
    }
    saveChild.mutate(value)
  }

  const joined = account
    ? new Intl.DateTimeFormat(language === 'zh-CN' ? 'zh-CN' : 'en-SG', {
        dateStyle: 'medium'
      }).format(new Date(account.createdAt))
    : ''

  return (
    <AppShell>
      <PageSection id="account-head">
        <Container reading>
          <p className="eyebrow">{t('account.eyebrow')}</p>
          <h1>{account ? t('account.titleSignedIn') : t('account.title')}</h1>
          <p className="muted">{account ? t('account.signedInLead') : t('account.lead')}</p>
        </Container>
      </PageSection>

      {!account ? (
        <PageSection id="account-start">
          <Container reading>
            <Card surface className="account-memory-card">
              <p className="eyebrow">{t('account.memoryEyebrow')}</p>
              <h2>{t('account.memoryTitle')}</h2>
              <p>{t('account.memoryBody')}</p>
              <div className="stack mt-3">
                <ButtonLink block to="/account/register">
                  {t('account.registerButton')}
                </ButtonLink>
                <ButtonLink block variant="secondary" to="/account/login">
                  {t('account.loginButton')}
                </ButtonLink>
              </div>
            </Card>
            <Notice className="mt-3" title={t('account.currentSessionTitle')}>
              {t('account.currentSessionBody')}
            </Notice>
          </Container>
        </PageSection>
      ) : (
        <>
          <PageSection id="account-profile">
            <Container reading>
              <h2>{t('account.profileTitle')}</h2>
              <Card className="mt-3">
                <InfoList
                  items={[
                    { label: t('account.emailLabel'), value: account.email },
                    { label: t('account.joined'), value: joined },
                    { label: t('account.loginMemory'), value: t('account.loginMemoryValue') }
                  ]}
                />
              </Card>
            </Container>
          </PageSection>

          <PageSection id="account-child-email">
            <Container reading>
              <p className="eyebrow">{t('account.familyEyebrow')}</p>
              <h2>{t('account.childEmailTitle')}</h2>
              <p className="muted">{t('account.childEmailBody')}</p>
              <Card className="mt-3">
                <form onSubmit={submitChildEmail} noValidate>
                  <TextInput
                    id="child-email"
                    type="email"
                    inputMode="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    autoComplete="email"
                    label={t('account.childEmailLabel')}
                    hint={t('account.childEmailHint')}
                    placeholder={t('account.childEmailPlaceholder')}
                    value={childEmail}
                    error={emailError}
                    onChange={(event) => {
                      setChildEmail(event.target.value)
                      setEmailError(null)
                    }}
                  />
                  {saveChild.isError ? (
                    <Notice variant="accent" role="alert">
                      {t('account.childEmailFailed')}
                    </Notice>
                  ) : null}
                  {saveChild.isSuccess ? (
                    <Notice variant="strong" role="status">
                      {t('account.childEmailSaved')}
                    </Notice>
                  ) : null}
                  <div className="btn-row mt-3">
                    <Button type="submit" loading={saveChild.isPending}>
                      {t('account.saveChildEmail')}
                    </Button>
                    {account.childEmail ? (
                      <Button
                        type="button"
                        variant="ghost"
                        loading={saveChild.isPending}
                        onClick={() => saveChild.mutate(null)}
                      >
                        {t('account.removeChildEmail')}
                      </Button>
                    ) : null}
                  </div>
                </form>
              </Card>
              <Notice className="mt-3" title={t('account.sendPrivacyTitle')}>
                {t('account.sendPrivacyBody')}
              </Notice>
              {returnTo && account.childEmail ? (
                <div className="btn-row mt-3">
                  <ButtonLink to={returnTo}>{t('account.returnToResult')}</ButtonLink>
                </div>
              ) : null}
            </Container>
          </PageSection>

          <PageSection id="account-controls">
            <Container reading>
              <h2>{t('account.controlsTitle')}</h2>
              {logout.isError ? (
                <Notice className="mt-3" variant="accent" role="alert">
                  {t('account.logoutFailed')}
                </Notice>
              ) : null}
              <div className="stack mt-3">
                <ButtonLink block variant="secondary" to="/settings">
                  {t('account.openSettings')}
                </ButtonLink>
                <Button
                  block
                  variant="ghost"
                  loading={logout.isPending}
                  onClick={() => logout.mutate()}
                >
                  {t('account.logoutButton')}
                </Button>
              </div>
            </Container>
          </PageSection>
        </>
      )}
    </AppShell>
  )
}
