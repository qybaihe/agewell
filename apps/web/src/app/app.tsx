import { lazy, Suspense, useEffect } from 'react'
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { SessionBoundary } from '../components/layout/session-boundary'
import { LoadingPage } from '../components/ui/primitives'
import { useI18n } from '../i18n/i18n-provider'
import { AnalyseProvider } from '../features/analyse/analyse-context'

const HomePage = lazy(() => import('../features/home/home-page'))
const AnalyseFeature = lazy(() => import('../features/analyse/analyse-feature'))
const GuardFeature = lazy(() => import('../features/guard/guard-feature'))
const AlertsFeature = lazy(() => import('../features/alerts/alerts-feature'))
const ContactsFeature = lazy(() => import('../features/contacts/contacts-feature'))
const SettingsFeature = lazy(() => import('../features/settings/settings-feature'))
const AccountFeature = lazy(() => import('../features/account/account-feature'))
const SystemStatePage = lazy(() => import('../features/system/system-state-page'))
const NotFoundPage = lazy(() => import('../features/system/not-found-page'))

function NetworkRouteSync() {
  const location = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    const onOffline = () => {
      if (!location.pathname.startsWith('/error/')) {
        navigate('/error/offline', { state: { from: location.pathname }, replace: false })
      }
    }
    window.addEventListener('offline', onOffline)
    if (!navigator.onLine) onOffline()
    return () => window.removeEventListener('offline', onOffline)
  }, [location.pathname, navigate])
  return null
}

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname])
  return null
}

export default function App() {
  const { t } = useI18n()
  return (
    <SessionBoundary>
      <AnalyseProvider>
        <NetworkRouteSync />
        <ScrollToTop />
        <Suspense fallback={<LoadingPage label={t('common.loading')} />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/analyse/*" element={<AnalyseFeature />} />
            <Route path="/guard/alerts/*" element={<AlertsFeature />} />
            <Route path="/guard/*" element={<GuardFeature />} />
            <Route path="/settings/trusted-contacts/*" element={<ContactsFeature />} />
            <Route path="/settings/*" element={<SettingsFeature />} />
            <Route path="/account/*" element={<AccountFeature />} />
            <Route path="/error/:kind" element={<SystemStatePage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </AnalyseProvider>
    </SessionBoundary>
  )
}
