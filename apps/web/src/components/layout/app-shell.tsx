import { useState, type ReactNode } from 'react'
import { NavLink, Link, useLocation } from 'react-router-dom'
import { useI18n } from '../../i18n/i18n-provider'
import { useRealtime } from '../../app/realtime-provider'

export function BrandMark() {
  const { t } = useI18n()
  return (
    <Link className="topbar__brand" to="/">
      <span className="topbar__mark" aria-hidden="true">
        KS
      </span>
      {t('app.name')}
    </Link>
  )
}

function navCurrent(pathname: string, target: string): boolean {
  if (target === '/') return pathname === '/'
  if (target === '/analyse') return pathname.startsWith('/analyse')
  if (target === '/guard') return pathname.startsWith('/guard')
  return pathname.startsWith(target)
}

export function PrimaryNav({
  mobile = false,
  onNavigate
}: {
  mobile?: boolean
  onNavigate?: () => void
}) {
  const { pathname } = useLocation()
  const { t } = useI18n()
  const items = [
    { to: '/', label: t('nav.home') },
    { to: '/analyse', label: t('nav.analyse') },
    { to: '/guard', label: t('nav.guard') },
    { to: '/settings', label: t('nav.settings') }
  ]
  return (
    <nav className={mobile ? 'mobile-nav' : 'topbar__nav'} aria-label={t('a11y.primaryNav')}>
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          aria-current={navCurrent(pathname, item.to) ? 'page' : undefined}
          onClick={onNavigate}
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  )
}

export function LanguageToggle() {
  const { language, setLanguage, isSaving, t } = useI18n()
  return (
    <div
      className="lang-toggle"
      role="group"
      aria-label={t('a11y.language')}
      aria-busy={isSaving || undefined}
    >
      <button
        type="button"
        onClick={() => setLanguage('en')}
        aria-pressed={language === 'en'}
        disabled={isSaving}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLanguage('zh-CN')}
        aria-pressed={language === 'zh-CN'}
        disabled={isSaving}
      >
        中文
      </button>
    </div>
  )
}

export function TopBar({ showNav = true }: { showNav?: boolean }) {
  const { t } = useI18n()
  const [menuOpen, setMenuOpen] = useState(false)
  return (
    <header className="topbar">
      <div className="topbar__in">
        <BrandMark />
        {showNav ? <PrimaryNav /> : null}
        <div className="topbar__actions">
          <LanguageToggle />
          {showNav ? (
            <button
              className="topbar__mobile-menu"
              type="button"
              aria-expanded={menuOpen}
              aria-controls="mobile-primary-nav"
              aria-label={menuOpen ? t('nav.close') : t('nav.menu')}
              onClick={() => setMenuOpen((value) => !value)}
            >
              <span aria-hidden="true">{menuOpen ? '×' : '☰'}</span>
            </button>
          ) : null}
        </div>
      </div>
      {showNav && menuOpen ? (
        <div id="mobile-primary-nav">
          <PrimaryNav mobile onNavigate={() => setMenuOpen(false)} />
        </div>
      ) : null}
    </header>
  )
}

export function PageFooter({ children }: { children?: ReactNode }) {
  const { t } = useI18n()
  return (
    <footer className="page-foot">
      <div className="container container--reading">
        {children}
        <p className="fine">{t('footer.privacy')}</p>
      </div>
    </footer>
  )
}

export function AppShell({
  children,
  showNav = true,
  footer
}: {
  children: ReactNode
  showNav?: boolean
  footer?: ReactNode
}) {
  const { t } = useI18n()
  const realtime = useRealtime()
  const showRealtimeBanner = realtime.connection === 'reconnecting'
  return (
    <>
      <a className="skip-link" href="#content">
        {t('a11y.skip')}
      </a>
      <TopBar showNav={showNav} />
      {showRealtimeBanner ? (
        <div className="live-banner" role="status">
          {t('system.reconnectingTitle')}
        </div>
      ) : null}
      <main id="content" className="app-main" tabIndex={-1}>
        {children}
      </main>
      <PageFooter>{footer}</PageFooter>
    </>
  )
}
