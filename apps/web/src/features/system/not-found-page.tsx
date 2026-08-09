import { AppShell } from '../../components/layout/app-shell'
import { ButtonLink, Container, PageSection } from '../../components/ui/primitives'
import { useI18n } from '../../i18n/i18n-provider'

export default function NotFoundPage() {
  const { t } = useI18n()
  return (
    <AppShell>
      <PageSection id="not-found">
        <Container reading className="center">
          <div className="system-icon" aria-hidden="true">
            ?
          </div>
          <p className="eyebrow">{t('system.notFoundEyebrow')}</p>
          <h1>{t('system.notFoundTitle')}</h1>
          <p className="muted">{t('system.notFoundBody')}</p>
          <div className="btn-row mt-4 centered-actions">
            <ButtonLink variant="accent" to="/">
              {t('common.backHome')}
            </ButtonLink>
            <ButtonLink variant="secondary" to="/analyse">
              {t('nav.analyse')}
            </ButtonLink>
            <ButtonLink variant="ghost" to="/guard">
              {t('nav.guard')}
            </ButtonLink>
          </div>
        </Container>
      </PageSection>
    </AppShell>
  )
}
