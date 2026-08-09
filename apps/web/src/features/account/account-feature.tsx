import { Navigate, Route, Routes } from 'react-router-dom'
import { AccountPage } from './account-page'
import { AuthPage } from './auth-page'

export default function AccountFeature() {
  return (
    <Routes>
      <Route index element={<AccountPage />} />
      <Route path="login" element={<AuthPage mode="login" />} />
      <Route path="register" element={<AuthPage mode="register" />} />
      <Route path="*" element={<Navigate to="/account" replace />} />
    </Routes>
  )
}
