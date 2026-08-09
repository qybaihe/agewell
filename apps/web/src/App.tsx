import { Suspense, lazy, useEffect, useState } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { I18nProvider, useI18n } from './i18n.js'
import { SessionProvider, useSession } from './session.js'
import { Spinner } from './components/ui.js'

const Home = lazy(() => import('./pages/Home.js'))
const Analyse = lazy(() => import('./pages/Analyse.js'))
const Result = lazy(() => import('./pages/Result.js'))
const Guard = lazy(() => import('./pages/Guard.js'))
const GuardSetup = lazy(() => import('./pages/GuardSetup.js'))
const AlertDetail = lazy(() => import('./pages/AlertDetail.js'))
const Settings = lazy(() => import('./pages/Settings.js'))
const NotFound = lazy(() => import('./pages/NotFound.js'))

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1 } }
})

/** Global offline / connectivity banner. */
function ConnectivityBanner() {
  const { t } = useI18n()
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  if (online) return null
  return (
    <div role="alert" className="fixed inset-x-0 top-0 z-40 bg-[var(--color-risk-medium)] px-4 py-2 text-center text-sm font-semibold text-white">
      {t('offline')}
    </div>
  )
}

function Shell() {
  const { language, setLanguage, ready } = useSession()
  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner label="KakiSteps SG" />
      </div>
    )
  }
  return (
    <I18nProvider language={language} setLanguage={setLanguage}>
      <ConnectivityBanner />
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center">
            <Spinner label="KakiSteps SG" />
          </div>
        }
      >
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/analyse" element={<Analyse />} />
          <Route path="/analyse/result" element={<Result />} />
          <Route path="/guard" element={<Guard />} />
          <Route path="/guard/setup" element={<GuardSetup />} />
          <Route path="/guard/alerts/:id" element={<AlertDetail />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </I18nProvider>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <BrowserRouter>
          <Shell />
        </BrowserRouter>
      </SessionProvider>
    </QueryClientProvider>
  )
}
