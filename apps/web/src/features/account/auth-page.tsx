import { useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { AppShell } from '../../components/layout/app-shell'
import { TextInput } from '../../components/ui/forms'
import {
  BackLink,
  Button,
  ButtonLink,
  Card,
  Container,
  Notice,
  PageSection
} from '../../components/ui/primitives'
import { useOwnerSession } from '../../hooks/use-owner-session'
import { useI18n } from '../../i18n/i18n-provider'
import { api, ApiClientError } from '../../lib/api-client'

function authError(error: unknown, mode: 'login' | 'register', t: ReturnType<typeof useI18n>['t']) {
  if (error instanceof ApiClientError) {
    if (error.code === 'invalid_credentials') return t('account.invalidCredentials')
    if (error.code === 'email_exists') return t('account.emailExists')
    if (error.code === 'local_data_conflict') return t('account.localConflict')
    if (error.code === 'rate_limited') return t('account.rateLimited')
  }
  return mode === 'login' ? t('account.loginFailed') : t('account.registerFailed')
}

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { t } = useI18n()
  const session = useOwnerSession()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const mutation = useMutation({
    mutationFn: () =>
      mode === 'login' ? api.login(email, password) : api.register(email, password),
    onSuccess: () => {
      queryClient.clear()
      const requested = searchParams.get('return')
      const returnTo = requested?.startsWith('/') && !requested.startsWith('//') ? requested : null
      navigate(returnTo ? `/account?return=${encodeURIComponent(returnTo)}` : '/', {
        replace: true
      })
    }
  })

  if (session.data?.userAccount) {
    const requested = searchParams.get('return')
    const returnTo = requested?.startsWith('/') && !requested.startsWith('//') ? requested : null
    return (
      <Navigate to={returnTo ? `/account?return=${encodeURIComponent(returnTo)}` : '/'} replace />
    )
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFieldError(null)
    if (!email.trim() || !email.includes('@')) {
      setFieldError(t('account.emailInvalid'))
      return
    }
    if (password.length < 10) {
      setFieldError(t('account.passwordShort'))
      return
    }
    if (mode === 'register' && password !== confirmPassword) {
      setFieldError(t('account.passwordMismatch'))
      return
    }
    mutation.mutate()
  }

  return (
    <AppShell showNav={false}>
      <PageSection id={`account-${mode}`}>
        <Container reading>
          <BackLink to="/account">{t('account.back')}</BackLink>
          <p className="eyebrow mt-2">
            {mode === 'login' ? t('account.loginEyebrow') : t('account.registerEyebrow')}
          </p>
          <h1>{mode === 'login' ? t('account.loginTitle') : t('account.registerTitle')}</h1>
          <p className="muted">
            {mode === 'login' ? t('account.loginLead') : t('account.registerLead')}
          </p>

          <Card className="mt-4 auth-card">
            <form onSubmit={submit} noValidate>
              <TextInput
                id={`${mode}-email`}
                type="email"
                inputMode="email"
                autoCapitalize="none"
                autoCorrect="off"
                autoComplete="email"
                label={t('account.emailLabel')}
                placeholder={t('account.emailPlaceholder')}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              <TextInput
                id={`${mode}-password`}
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                label={t('account.passwordLabel')}
                hint={mode === 'register' ? t('account.passwordHint') : undefined}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              {mode === 'register' ? (
                <TextInput
                  id="register-password-confirm"
                  type="password"
                  autoComplete="new-password"
                  label={t('account.confirmPasswordLabel')}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                />
              ) : null}
              {fieldError ? (
                <Notice variant="accent" role="alert">
                  {fieldError}
                </Notice>
              ) : null}
              {mutation.isError ? (
                <Notice className="mt-2" variant="accent" role="alert">
                  {authError(mutation.error, mode, t)}
                </Notice>
              ) : null}
              <Button className="mt-3" type="submit" block loading={mutation.isPending}>
                {mode === 'login' ? t('account.loginButton') : t('account.registerButton')}
              </Button>
            </form>
          </Card>

          <div className="account-switch mt-3">
            <p className="mb-0">
              {mode === 'login' ? t('account.noAccount') : t('account.haveAccount')}
            </p>
            <ButtonLink
              variant="ghost"
              small
              to={mode === 'login' ? '/account/register' : '/account/login'}
            >
              {mode === 'login' ? t('account.createInstead') : t('account.loginInstead')}
            </ButtonLink>
          </div>
          <p className="muted caption-copy mt-3">{t('account.securityNote')}</p>
        </Container>
      </PageSection>
    </AppShell>
  )
}
