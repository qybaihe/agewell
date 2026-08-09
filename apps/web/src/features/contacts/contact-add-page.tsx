import { useId, useMemo, useRef, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { AddTrustedContactRequestSchema } from '@kakisteps/domain'
import { AppShell } from '../../components/layout/app-shell'
import {
  BackLink,
  Button,
  ButtonLink,
  Container,
  Notice,
  PageSection
} from '../../components/ui/primitives'
import { useI18n } from '../../i18n/i18n-provider'
import { ApiClientError, api } from '../../lib/api-client'
import { queryKeys } from '../../lib/query-client'

function maskedPreview(input: string): string | null {
  const digits = input.replace(/\D/g, '')
  if (digits.length < 8) return null
  const countryLength = digits.startsWith('65') ? 2 : Math.min(3, Math.max(1, digits.length - 8))
  const country = digits.slice(0, countryLength)
  const tail = digits.slice(-4)
  return `+${country} •••• ••${tail}`
}

export function ContactAddPage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const labelId = useId()
  const phoneId = useId()
  const labelRef = useRef<HTMLInputElement>(null)
  const [label, setLabel] = useState('')
  const [number, setNumber] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const accounts = useQuery({ queryKey: queryKeys.accounts, queryFn: api.listAccounts })
  const account = accounts.data?.[0]
  const parsed = useMemo(
    () => AddTrustedContactRequestSchema.safeParse({ label: label.trim(), number: number.trim() }),
    [label, number]
  )
  const labelError = submitted && !label.trim() ? t('contacts.labelRequired') : null
  const phoneError =
    submitted && !parsed.success && number.trim()
      ? t('contacts.phoneInvalid')
      : submitted && !number.trim()
        ? t('contacts.phoneInvalid')
        : null
  const preview = maskedPreview(number)

  const save = useMutation({
    mutationFn: () =>
      api.addTrustedContact(account!.id, { label: label.trim(), number: number.trim() }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.contacts(account!.id) })
      navigate('/settings/trusted-contacts', { replace: true })
    },
    onError: (error) => {
      setServerError(
        error instanceof ApiClientError &&
          (error.status === 409 || error.code.includes('duplicate'))
          ? t('contacts.duplicate')
          : t('contacts.saveFailed')
      )
    }
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setSubmitted(true)
    setServerError(null)
    if (!parsed.success || !account) {
      if (!label.trim()) labelRef.current?.focus()
      return
    }
    save.mutate()
  }

  return (
    <AppShell>
      <PageSection id="add-main">
        <Container reading>
          <BackLink to="/settings/trusted-contacts">{t('contacts.back')}</BackLink>
          <p className="eyebrow mt-2">{t('contacts.addEyebrow')}</p>
          <h1>{t('contacts.addTitle')}</h1>
          <p className="muted">{t('contacts.addLead')}</p>
          {serverError ? (
            <Notice className="mt-3" variant="accent" title={t('common.errorTitle')} role="alert">
              {serverError}
            </Notice>
          ) : null}
          <form className="mt-4" noValidate onSubmit={submit}>
            <div className="field">
              <label htmlFor={labelId}>{t('contacts.label')}</label>
              <input
                ref={labelRef}
                className="input"
                id={labelId}
                type="text"
                value={label}
                placeholder={t('contacts.labelPlaceholder')}
                maxLength={60}
                autoComplete="off"
                aria-describedby={`${labelId}-hint${labelError ? ` ${labelId}-error` : ''}`}
                aria-invalid={Boolean(labelError)}
                onChange={(event) => setLabel(event.target.value)}
              />
              <p className="hint" id={`${labelId}-hint`}>
                {t('contacts.labelHint')}
              </p>
              {labelError ? (
                <p className="error" id={`${labelId}-error`}>
                  {labelError}
                </p>
              ) : null}
            </div>
            <div className="field">
              <label htmlFor={phoneId}>{t('contacts.phone')}</label>
              <input
                className="input"
                id={phoneId}
                type="tel"
                value={number}
                placeholder="+65 9123 4567"
                maxLength={40}
                inputMode="tel"
                autoComplete="tel"
                aria-describedby={`${phoneId}-hint ${phoneId}-preview${phoneError ? ` ${phoneId}-error` : ''}`}
                aria-invalid={Boolean(phoneError)}
                onChange={(event) => setNumber(event.target.value)}
              />
              <p className="hint" id={`${phoneId}-hint`}>
                {t('contacts.phoneHint')}
              </p>
              <p className="hint" id={`${phoneId}-preview`} aria-live="polite">
                {preview ? t('contacts.phonePreview', { number: preview }) : ''}
              </p>
              {phoneError ? (
                <p className="error" id={`${phoneId}-error`}>
                  {phoneError}
                </p>
              ) : null}
            </div>
            <div className="btn-row mt-4">
              <Button
                variant="accent"
                block
                type="submit"
                loading={save.isPending || accounts.isPending}
              >
                {t('contacts.save')}
              </Button>
              <ButtonLink variant="quiet" to="/settings/trusted-contacts">
                {t('common.cancel')}
              </ButtonLink>
            </div>
          </form>
        </Container>
      </PageSection>
    </AppShell>
  )
}
