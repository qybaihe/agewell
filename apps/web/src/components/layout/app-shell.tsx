import { useEffect, useState, type ReactNode } from 'react'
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
  if (target === '/settings')
    return pathname.startsWith('/settings') || pathname.startsWith('/account')
  return pathname.startsWith(target)
}

export function PrimaryNav() {
  const { pathname } = useLocation()
  const { t } = useI18n()
  const items = [
    { to: '/', label: t('nav.home') },
    { to: '/analyse', label: t('nav.analyse') },
    { to: '/guard', label: t('nav.guard') },
    { to: '/settings', label: t('nav.settings') }
  ]
  return (
    <nav className="topbar__nav" aria-label={t('a11y.primaryNav')}>
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          aria-current={navCurrent(pathname, item.to) ? 'page' : undefined}
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  )
}

function MobileDock() {
  const { pathname } = useLocation()
  const { t } = useI18n()
  const items = [
    { to: '/', current: '/', label: t('nav.home'), icon: 'home' as const },
    {
      to: '/analyse/camera',
      current: '/analyse',
      label: t('nav.camera'),
      icon: 'camera' as const,
      featured: true
    },
    {
      to: '/guard',
      current: '/guard',
      label: t('nav.guardShort'),
      icon: 'guard' as const
    },
    {
      to: '/settings',
      current: '/settings',
      label: t('nav.settings'),
      icon: 'settings' as const
    }
  ]
  return (
    <nav className="mobile-dock" aria-label={t('a11y.mobileNav')}>
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={item.featured ? 'mobile-dock__camera' : undefined}
          aria-current={navCurrent(pathname, item.current) ? 'page' : undefined}
        >
          <span className="mobile-dock__icon" aria-hidden="true">
            <DockIcon name={item.icon} />
          </span>
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}

function DockIcon({ name }: { name: 'home' | 'camera' | 'guard' | 'settings' }) {
  const paths = {
    home: <path d="M3 10.5 12 3l9 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 19.5v-9Z" />,
    camera: (
      <>
        <path d="M4 7.5h3l1.5-2h7l1.5 2h3A1.5 1.5 0 0 1 21.5 9v9A1.5 1.5 0 0 1 20 19.5H4A1.5 1.5 0 0 1 2.5 18V9A1.5 1.5 0 0 1 4 7.5Z" />
        <circle cx="12" cy="13.5" r="3.5" />
      </>
    ),
    guard: (
      <path d="M12 2.5 20 6v5.5c0 5-3.4 8.4-8 10-4.6-1.6-8-5-8-10V6l8-3.5Zm-3.5 9 2.2 2.2 4.8-5" />
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1A1.7 1.7 0 0 0 9 4.6 1.7 1.7 0 0 0 10 3v-.2h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z" />
      </>
    )
  }
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  )
}

export function TopBar({ showNav = true }: { showNav?: boolean }) {
  return (
    <header className="topbar">
      <div className="topbar__in">
        <BrandMark />
        {showNav ? <PrimaryNav /> : null}
      </div>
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

function ConnectivityBanner({ reconnecting }: { reconnecting: boolean }) {
  const { t } = useI18n()
  const [online, setOnline] = useState(() => navigator.onLine)

  useEffect(() => {
    const onOnline = () => setOnline(true)
    const onOffline = () => setOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  if (!online)
    return (
      <div className="live-banner live-banner--offline" role="alert">
        {t('system.offlineBanner')}
      </div>
    )
  if (reconnecting)
    return (
      <div className="live-banner" role="status">
        {t('system.reconnectingTitle')}
      </div>
    )
  return null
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
      <ConnectivityBanner reconnecting={showRealtimeBanner} />
      <main
        id="content"
        className={`app-main${showNav ? ' app-main--with-dock' : ''}`}
        tabIndex={-1}
      >
        {children}
      </main>
      <PageFooter>{footer}</PageFooter>
      {showNav ? <MobileDock /> : null}
    </>
  )
}
