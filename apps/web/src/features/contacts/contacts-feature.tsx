import { Navigate, Route, Routes } from 'react-router-dom'
import { ContactsListPage } from './contacts-list-page'
import { ContactAddPage } from './contact-add-page'
import { ContactDeletePage } from './contact-delete-page'

export default function ContactsFeature() {
  return (
    <Routes>
      <Route index element={<ContactsListPage />} />
      <Route path="add" element={<ContactAddPage />} />
      <Route path="delete/:contactId" element={<ContactDeletePage />} />
      <Route path="*" element={<Navigate to="/settings/trusted-contacts" replace />} />
    </Routes>
  )
}
