import { Navigate, Route, Routes } from 'react-router-dom'
import { SettingsPage } from './settings-page'
import { ClearAlertsPage } from './clear-alerts-page'
import { DisconnectPage } from './disconnect-page'
import { EraseDataPage } from './erase-data-page'

export default function SettingsFeature() {
  return (
    <Routes>
      <Route index element={<SettingsPage />} />
      <Route path="clear-alerts" element={<ClearAlertsPage />} />
      <Route path="disconnect" element={<DisconnectPage />} />
      <Route path="erase" element={<EraseDataPage />} />
      <Route path="*" element={<Navigate to="/settings" replace />} />
    </Routes>
  )
}
