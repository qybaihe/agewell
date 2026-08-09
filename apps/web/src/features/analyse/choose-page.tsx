import { AppShell } from '../../components/layout/app-shell'
import { ChoiceLink } from '../../components/ui/choice-card'
import { BackLink, Container, PageSection } from '../../components/ui/primitives'
import { useI18n } from '../../i18n/i18n-provider'

const CameraIcon = () => <span aria-hidden="true">▣</span>
const UploadIcon = () => <span aria-hidden="true">↑</span>
const TextIcon = () => <span aria-hidden="true">≡</span>
const DemoIcon = () => <span aria-hidden="true">✓</span>

export function AnalyseChoosePage() {
  const { t } = useI18n()
  return (
    <AppShell>
      <PageSection id="choose-intro">
        <Container reading>
          <BackLink to="/">{t('common.backHome')}</BackLink>
          <p className="eyebrow mt-2">{t('analyse.chooseStep')}</p>
          <h1>{t('analyse.chooseTitle')}</h1>
          <p className="muted">{t('analyse.chooseLead')}</p>
        </Container>
      </PageSection>
      <PageSection id="choose-options">
        <Container reading className="stack-lg">
          <ChoiceLink
            to="/analyse/camera"
            icon={<CameraIcon />}
            title={t('analyse.camera')}
            description={t('analyse.cameraDesc')}
          />
          <ChoiceLink
            to="/analyse/upload"
            icon={<UploadIcon />}
            title={t('analyse.upload')}
            description={t('analyse.uploadDesc')}
          />
          <ChoiceLink
            to="/analyse/text"
            icon={<TextIcon />}
            title={t('analyse.text')}
            description={t('analyse.textDesc')}
          />
          <ChoiceLink
            to="/analyse/demo"
            icon={<DemoIcon />}
            title={t('analyse.demo')}
            description={t('analyse.demoDesc')}
          />
        </Container>
      </PageSection>
    </AppShell>
  )
}
