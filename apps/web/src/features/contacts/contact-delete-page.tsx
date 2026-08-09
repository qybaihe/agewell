import { useState } from 'react'
import { useMutation, useQueries, useQueryClient } from '@tanstack/react-query'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { AppShell } from '../../components/layout/app-shell'
import { ConfirmSheet } from '../../components/ui/confirm-sheet'
import {
  BackLink,
  Button,
  ButtonLink,
  Card,
  Container,
  InfoList,
  LoadingPage,
  Notice,
  PageSection
} from '../../components/ui/primitives'
import { useI18n } from '../../i18n/i18n-provider'
import { api } from '../../lib/api-client'
import { queryKeys } from '../../lib/query-client'

export function ContactDeletePage() {
  const { contactId = '' } = useParams()
  const { t } = useI18n()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const [accounts] = useQueries({
    queries: [{ queryKey: queryKeys.accounts, queryFn: api.listAccounts }]
  })
  const account = accounts.data?.[0]
  const [contacts] = useQueries({
    queries: [
      {
        queryKey: queryKeys.contacts(account?.id ?? 'none'),
        queryFn: () => api.listTrustedContacts(account!.id),
        enabled: Boolean(account)
      }
    ]
  })
  const contact = contacts.data?.find((item) => item.id === contactId)
  const remove = useMutation({
    mutationFn: () => api.deleteTrustedContact(account!.id, contactId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.contacts(account!.id) })
      navigate('/settings/trusted-contacts', { replace: true })
    }
  })

  if (accounts.isPending || (account && contacts.isPending))
    return <LoadingPage label={t('common.loading')} />
  if (!account) return <Navigate to="/guard/setup" replace />
  if (!contact) return <Navigate to="/settings/trusted-contacts" replace />

  return (
    <AppShell>
      <PageSection id="delete-main">
        <Container reading>
          <BackLink to="/settings/trusted-contacts">{t('contacts.back')}</BackLink>
          <p className="eyebrow mt-2">{t('settings.confirmEyebrow')}</p>
          <h1>{t('contacts.deleteTitle', { label: contact.label })}</h1>
          <p className="muted">{t('contacts.deleteBody')}</p>
          {remove.isError ? (
            <Notice className="mt-3" variant="accent" title={t('common.errorTitle')} role="alert">
              {t('common.errorBody')}
            </Notice>
          ) : null}
          <Card className="mt-4">
            <InfoList
              items={[
                { label: t('contacts.contact'), value: contact.label },
                { label: t('contacts.number'), value: contact.maskedNumber },
                { label: t('contacts.afterDelete'), value: t('contacts.afterDeleteValue') },
                { label: t('settings.undo'), value: t('contacts.reAdd') }
              ]}
            />
          </Card>
          <div className="btn-row mt-4">
            <Button block onClick={() => setConfirming(true)}>
              {t('contacts.deleteConfirm')}
            </Button>
            <ButtonLink block variant="secondary" to="/settings/trusted-contacts">
              {t('contacts.keep')}
            </ButtonLink>
          </div>
        </Container>
      </PageSection>
      <ConfirmSheet
        open={confirming}
        title={t('contacts.deleteTitle', { label: contact.label })}
        confirmLabel={t('contacts.deleteConfirm')}
        cancelLabel={t('contacts.keep')}
        busy={remove.isPending}
        onClose={() => setConfirming(false)}
        onConfirm={() => remove.mutate()}
      >
        <p>{t('contacts.deleteBody')}</p>
      </ConfirmSheet>
    </AppShell>
  )
}
