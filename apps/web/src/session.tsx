import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Language, SessionSummary } from '@kakisteps/domain'
import { ensureSession, getSession, updateSettings } from './api/client.js'

export interface SessionContextValue {
  ready: boolean
  session: SessionSummary | null
  language: Language
  speechEnabled: boolean
  consentGiven: boolean
  account: SessionSummary['whatsappAccount']
  setLanguage: (l: Language) => void
  setSpeechEnabled: (on: boolean) => void
  refresh: () => Promise<void>
}

const SessionContext = createContext<SessionContextValue | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const bootstrapped = useRef(false)
  const [ready, setReady] = useState(false)

  const sessionQuery = useQuery({
    queryKey: ['session'],
    queryFn: async () => {
      // Bootstrap once, then read the summary. Retrying create is idempotent.
      await ensureSession()
      return getSession()
    },
    retry: 1,
    staleTime: 5_000
  })

  useEffect(() => {
    if (bootstrapped.current) return
    bootstrapped.current = true
    if (sessionQuery.isSuccess || sessionQuery.isError) setReady(true)
  }, [sessionQuery.isSuccess, sessionQuery.isError])

  const session = sessionQuery.data ?? null
  const language: Language = (session?.language as Language) ?? 'en'
  const speechEnabled = session?.speechEnabled ?? true
  const consentGiven = session?.consentGiven ?? false
  const account = session?.whatsappAccount ?? null

  const setLanguage = useCallback(
    (l: Language) => {
      queryClient.setQueryData<SessionSummary | undefined>(['session'], (old) =>
        old ? { ...old, language: l } : old
      )
      void updateSettings({ language: l }).catch(() => undefined)
    },
    [queryClient]
  )

  const setSpeechEnabled = useCallback(
    (on: boolean) => {
      queryClient.setQueryData<SessionSummary | undefined>(['session'], (old) =>
        old ? { ...old, speechEnabled: on } : old
      )
      void updateSettings({ speechEnabled: on }).catch(() => undefined)
    },
    [queryClient]
  )

  const refresh = useCallback(async () => {
    await sessionQuery.refetch()
  }, [sessionQuery])

  const value = useMemo<SessionContextValue>(
    () => ({
      ready,
      session,
      language,
      speechEnabled,
      consentGiven,
      account,
      setLanguage,
      setSpeechEnabled,
      refresh
    }),
    [ready, session, language, speechEnabled, consentGiven, account, setLanguage, setSpeechEnabled, refresh]
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession must be used within SessionProvider')
  return ctx
}
