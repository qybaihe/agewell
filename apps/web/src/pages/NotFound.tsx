import { Link } from 'react-router-dom'
import { useI18n } from '../i18n.js'
import { Page, Card, Button } from '../components/ui.js'

export default function NotFound() {
  const { t } = useI18n()
  return (
    <Page>
      <Card className="text-center">
        <h1 className="text-2xl font-bold">{t('notFound')}</h1>
        <Link to="/">
          <Button className="mt-4">{t('backHome')}</Button>
        </Link>
      </Card>
    </Page>
  )
}
