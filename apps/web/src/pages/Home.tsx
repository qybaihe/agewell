import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useI18n, type StringKey } from '../i18n.js'
import { useSession } from '../session.js'
import { listAlerts } from '../api/client.js'
import { Page, Card, StatusPill } from '../components/ui.js'

export default function Home() {
  const { t, language, setLanguage } = useI18n()
  const { account } = useSession()

  const alertsQuery = useQuery({
    queryKey: ['alerts', 'summary'],
    queryFn: () => listAlerts(5),
    retry: false
  })
  const unread = (alertsQuery.data?.alerts ?? []).filter((a) => !a.dismissedAt)

  const guardStatus = account ? account.state.status : 'idle'
  const guardTone =
    guardStatus === 'ready' ? 'ok' : guardStatus === 'idle' ? 'neutral' : 'warn'

  return (
    <Page>
      <div className="flex items-center justify-between gap-3">
        <span className="rounded-xl bg-[var(--color-primary)] px-3 py-1.5 text-sm font-semibold text-[var(--color-on-primary)]">
          {t('appName')}
        </span>
        <div className="flex items-center gap-2">
          <label htmlFor="lang" className="sr-only">
            {t('language')}
          </label>
          <select
            id="lang"
            value={language}
            onChange={(e) => setLanguage(e.target.value === 'zh-CN' ? 'zh-CN' : 'en')}
            className="touch-target rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2"
          >
            <option value="en">{t('english')}</option>
            <option value="zh-CN">{t('chinese')}</option>
          </select>
        </div>
      </div>

      <h1 className="mt-6 text-3xl font-bold leading-tight">{t('homeTitle')}</h1>
      <p className="mt-2 text-lg text-[var(--color-muted)]">{t('tagline')}</p>

      <div className="mt-8 grid gap-4">
        <Link to="/analyse" className="block focus-visible:outline-none">
          <Card className="transition-shadow hover:shadow-md">
            <h2 className="m-0 text-xl font-bold text-[var(--color-primary)]">{t('manualAnalysis')}</h2>
            <p className="m-0 mt-1 text-[var(--color-muted)]">{t('manualAnalysisDesc')}</p>
          </Card>
        </Link>

        <Link to="/guard" className="block focus-visible:outline-none">
          <Card className="transition-shadow hover:shadow-md">
            <div className="flex items-center justify-between gap-3">
              <h2 className="m-0 text-xl font-bold text-[var(--color-primary)]">{t('whatsappGuard')}</h2>
              <StatusPill text={guardStatusText(guardStatus, t)} tone={guardTone} />
            </div>
            <p className="m-0 mt-1 text-[var(--color-muted)]">{t('whatsappGuardDesc')}</p>
          </Card>
        </Link>

        <Link to="/analyse?demo=1" className="block focus-visible:outline-none">
          <Card className="transition-shadow hover:shadow-md">
            <h2 className="m-0 text-xl font-bold text-[var(--color-primary)]">{t('demoFixtures')}</h2>
            <p className="m-0 mt-1 text-[var(--color-muted)]">{t('demoFixturesDesc')}</p>
          </Card>
        </Link>
      </div>

      {unread.length > 0 ? (
        <Link to="/guard" className="mt-6 block focus-visible:outline-none">
          <Card className="border-[var(--color-risk-high)] bg-[var(--color-risk-high-bg)]">
            <p className="m-0 font-semibold text-[var(--color-risk-high)]">
              {unread.length} {t('unreadAlerts')} — {t('whatsappGuard')}
            </p>
          </Card>
        </Link>
      ) : null}

      <Link to="/settings" className="mt-8 text-[var(--color-primary)] underline">
        {t('settings')}
      </Link>
    </Page>
  )
}

function guardStatusText(status: string, t: (k: StringKey) => string): string {
  switch (status) {
    case 'ready':
      return t('connected')
    case 'connecting':
    case 'initializing':
    case 'qr':
      return t('connecting')
    case 'paused':
      return t('paused')
    case 'disconnected':
    case 'reconnecting':
      return t('disconnected')
    case 'auth_failure':
      return t('needReauth')
    default:
      return t('whatsappGuard')
  }
}
