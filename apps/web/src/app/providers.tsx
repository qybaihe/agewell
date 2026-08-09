import { useState, type ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { createQueryClient } from '../lib/query-client'
import { I18nProvider } from '../i18n/i18n-provider'
import { RealtimeProvider } from './realtime-provider'
import { ToastProvider } from './toast-provider'

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient)
  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <ToastProvider>
          <RealtimeProvider>{children}</RealtimeProvider>
        </ToastProvider>
      </I18nProvider>
    </QueryClientProvider>
  )
}
