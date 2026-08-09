import { Navigate } from 'react-router-dom'
import { useQueries } from '@tanstack/react-query'
import { AppShell } from '../../components/layout/app-shell'
import {
  BackLink,
  ButtonLink,
  Card,
  Container,
  EmptyState,
  LoadingPage,
  Notice,
  PageSection
} from '../../components/ui/primitives'
import { useI18n } from '../../i18n/i18n-provider'
import { api } from '../../lib/api-client'
import { queryKeys } from '../../lib/query-client'

export function ContactsListPage() {
  const { t } = useI18n()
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

  if (accounts.isPending || (account && contacts.isPending))
    return <LoadingPage label={t('common.loading')} />
  if (!account) return <Navigate to="/guard/setup" replace />
  const rows = contacts.data ?? []

  return (
    <AppShell>
      <PageSection id="contacts-head">
        <Container reading>
          <BackLink to="/guard">{t('alerts.backDashboard')}</BackLink>
          <div className="status-layout mt-2">
            <div>
              <h1 className="mb-0">{t('contacts.title')}</h1>
              <p className="muted mb-0">{t('contacts.subtitle')}</p>
            </div>
            <ButtonLink variant="accent" small to="/settings/trusted-contacts/add">
              {t('contacts.add')}
            </ButtonLink>
          </div>
          <Notice className="mt-3" title={t('contacts.noteTitle')}>
            {t('contacts.noteBody')}
          </Notice>
        </Container>
      </PageSection>
      <PageSection className="pt-0" id="contacts-list">
        <Container reading>
          {contacts.isError ? (
            <Notice variant="accent" title={t('common.errorTitle')} role="alert">
              {t('common.errorBody')}
            </Notice>
          ) : rows.length === 0 ? (
            <EmptyState title={t('contacts.emptyTitle')} body={t('contacts.emptyBody')} icon="＋">
              <div className="btn-row mt-4 empty-actions">
                <ButtonLink variant="accent" to="/settings/trusted-contacts/add">
                  {t('contacts.first')}
                </ButtonLink>
              </div>
            </EmptyState>
          ) : (
            <div className="stack">
              {rows.map((contact) => (
                <Card key={contact.id}>
                  <div className="status-layout">
                    <div>
                      <p className="lead-label mb-0">{contact.label}</p>
                      <p className="muted mb-0 ui-copy">{contact.maskedNumber}</p>
                    </div>
                    <ButtonLink
                      variant="ghost"
                      small
                      to={`/settings/trusted-contacts/delete/${contact.id}`}
                    >
                      {t('contacts.delete')}
                    </ButtonLink>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </Container>
      </PageSection>
    </AppShell>
  )
}
