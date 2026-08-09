import { Navigate, Route, Routes } from 'react-router-dom'
import { AlertsListPage } from './alerts-list-page'
import { AlertDetailPage } from './alert-detail-page'

export default function AlertsFeature() {
  return (
    <Routes>
      <Route index element={<AlertsListPage />} />
      <Route path=":alertId" element={<AlertDetailPage />} />
      <Route path="*" element={<Navigate to="/guard/alerts" replace />} />
    </Routes>
  )
}
