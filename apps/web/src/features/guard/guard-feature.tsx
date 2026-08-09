import { Navigate, Route, Routes } from 'react-router-dom'
import { GuardOverviewPage, GuardHowPage, GuardConsentPage, GuardNamePage } from './setup-pages'
import { GuardQrPage, GuardSuccessPage } from './qr-pages'
import { GuardDashboardPage } from './dashboard-page'

export default function GuardFeature() {
  return (
    <Routes>
      <Route index element={<GuardDashboardPage />} />
      <Route path="setup" element={<GuardOverviewPage />} />
      <Route path="setup/how" element={<GuardHowPage />} />
      <Route path="setup/consent" element={<GuardConsentPage />} />
      <Route path="setup/name" element={<GuardNamePage />} />
      <Route path="setup/qr" element={<GuardQrPage />} />
      <Route path="setup/success" element={<GuardSuccessPage />} />
      <Route path="*" element={<Navigate to="/guard" replace />} />
    </Routes>
  )
}
