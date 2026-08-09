import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api-client'
import { queryKeys } from '../lib/query-client'

let bootstrapPromise: Promise<void> | null = null

async function getOwnerSession() {
  bootstrapPromise ??= api.createSession().then(() => undefined)
  try {
    await bootstrapPromise
  } catch (error) {
    bootstrapPromise = null
    throw error
  }
  return api.getSession()
}

export function useOwnerSession() {
  return useQuery({
    queryKey: queryKeys.session,
    queryFn: getOwnerSession
  })
}
