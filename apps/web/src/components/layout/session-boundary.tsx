import type { ReactNode } from 'react'
import { useOwnerSession } from '../../hooks/use-owner-session'
import { useI18n } from '../../i18n/i18n-provider'
import { AppShell } from './app-shell'
import { Button, Container, LoadingPage, PageSection } from '../ui/primitives'

export function SessionBoundary({ children }: { children: ReactNode }) {
  const session = useOwnerSession()
  const { t } = useI18n()
  if (session.isPending) return <LoadingPage label={t('common.loading')} />
  if (session.isError) {
    return (
      <AppShell showNav={false}>
        <PageSection>
          <Container reading className="center">
            <p className="eyebrow">{t('system.sessionEyebrow')}</p>
            <h1>{t('system.sessionTitle')}</h1>
            <p className="muted">{t('system.sessionBody')}</p>
            <div className="btn-row mt-4" style={{ justifyContent: 'center' }}>
              <Button variant="accent" onClick={() => session.refetch()}>
                {t('system.startFresh')}
              </Button>
            </div>
          </Container>
        </PageSection>
      </AppShell>
    )
  }
  return children
}
