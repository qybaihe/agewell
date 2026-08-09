import { QueryClient } from '@tanstack/react-query'

export const queryKeys = {
  session: ['owner-session'] as const,
  health: ['health'] as const,
  accounts: ['whatsapp-accounts'] as const,
  alerts: (filters: Record<string, string | undefined> = {}) => ['alerts', filters] as const,
  alert: (id: string) => ['alert', id] as const,
  contacts: (accountId: string) => ['trusted-contacts', accountId] as const,
  demos: ['demo-fixtures'] as const
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 10_000,
        retry: (count, error) => {
          const status =
            error && typeof error === 'object' && 'status' in error
              ? Number((error as { status: unknown }).status)
              : 0
          return status >= 400 && status < 500 ? false : count < 2
        },
        refetchOnWindowFocus: false
      },
      mutations: { retry: false }
    }
  })
}
