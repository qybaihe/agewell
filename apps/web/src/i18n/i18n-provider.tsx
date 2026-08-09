import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { Language, SessionSummary } from '@kakisteps/domain'
import { api } from '../lib/api-client'
import { queryKeys } from '../lib/query-client'
import { useOwnerSession } from '../hooks/use-owner-session'
import { translate, type CopyKey } from './copy'

interface I18nValue {
  language: Language
  isSaving: boolean
  setLanguage(language: Language): void
  t(key: CopyKey, values?: Record<string, string | number>): string
}

const I18nContext = createContext<I18nValue | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const session = useOwnerSession()
  const language = session.data?.language ?? 'en'

  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  const mutation = useMutation({
    mutationFn: (next: Language) => api.updateSettings({ language: next }),
    onMutate: async (next) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.session })
      const previous = queryClient.getQueryData<SessionSummary>(queryKeys.session)
      if (previous) queryClient.setQueryData(queryKeys.session, { ...previous, language: next })
      return { previous }
    },
    onError: (_error, _next, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.session, context.previous)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.session })
  })

  const t = useCallback(
    (key: CopyKey, values?: Record<string, string | number>) => translate(language, key, values),
    [language]
  )

  const value = useMemo<I18nValue>(
    () => ({ language, isSaving: mutation.isPending, setLanguage: mutation.mutate, t }),
    [language, mutation.isPending, mutation.mutate, t]
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext)
  if (!value) throw new Error('useI18n must be used inside I18nProvider')
  return value
}
