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
import type {
  AccountSummary,
  AlertPage,
  QrEvent,
  RealtimeEvent,
  SessionSummary,
  WhatsAppState
} from '@kakisteps/domain'
import { useQueryClient } from '@tanstack/react-query'
import { RealtimeClient, type RealtimeConnection } from '../lib/realtime'
import { queryKeys } from '../lib/query-client'
import { useOwnerSession } from '../hooks/use-owner-session'

interface RealtimeValue {
  connection: RealtimeConnection
  qr: QrEvent | null
  whatsappState: WhatsAppState | null
  analysingCount: number
  newAlertCount: number
  reconnect(): void
  clearQr(): void
  clearNewAlertCount(): void
}

const RealtimeContext = createContext<RealtimeValue | null>(null)

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const session = useOwnerSession()
  const [connection, setConnection] = useState<RealtimeConnection>('idle')
  const [qr, setQr] = useState<QrEvent | null>(null)
  const [whatsappState, setWhatsappState] = useState<WhatsAppState | null>(null)
  const [analysingCount, setAnalysingCount] = useState(0)
  const [newAlertCount, setNewAlertCount] = useState(0)
  const clientRef = useRef<RealtimeClient | null>(null)

  const onEvent = useCallback(
    (event: RealtimeEvent) => {
      switch (event.type) {
        case 'whatsapp.qr':
          setQr(event.payload)
          break
        case 'whatsapp.state':
          setWhatsappState(event.payload)
          if (
            ['connecting', 'ready', 'disconnected', 'auth_failure', 'idle', 'paused'].includes(
              event.payload.status
            )
          ) {
            setQr(null)
          }
          queryClient.setQueryData<AccountSummary[]>(queryKeys.accounts, (current) =>
            current?.map((account) =>
              account.id === event.payload.accountId
                ? {
                    ...account,
                    status: event.payload.status,
                    maskedNumber: event.payload.maskedNumber,
                    monitoringEnabled: event.payload.status !== 'paused'
                  }
                : account
            )
          )
          queryClient.setQueryData<SessionSummary>(queryKeys.session, (current) => {
            if (
              !current?.whatsappAccount ||
              current.whatsappAccount.id !== event.payload.accountId
            ) {
              return current
            }
            return {
              ...current,
              whatsappAccount: {
                ...current.whatsappAccount,
                maskedNumber: event.payload.maskedNumber,
                state: event.payload
              }
            }
          })
          break
        case 'analysis.started':
          setAnalysingCount((value) => value + 1)
          break
        case 'analysis.completed':
        case 'analysis.failed':
          setAnalysingCount((value) => Math.max(0, value - 1))
          break
        case 'alert.created':
          setNewAlertCount((value) => value + 1)
          for (const key of [
            queryKeys.alerts({ status: 'open', dashboard: 'true' }),
            queryKeys.alerts({ status: 'open', home: 'true' })
          ]) {
            queryClient.setQueryData<AlertPage>(key, (current) => {
              if (!current || current.alerts.some((alert) => alert.id === event.payload.id)) {
                return current
              }
              return { ...current, alerts: [event.payload, ...current.alerts] }
            })
          }
          break
        case 'system.health':
          void queryClient.invalidateQueries({ queryKey: queryKeys.health })
          break
      }
    },
    [queryClient]
  )

  const sessionId = session.data?.sessionId

  useEffect(() => {
    if (!sessionId) return
    clientRef.current?.stop()
    const client = new RealtimeClient({ onConnection: setConnection, onEvent })
    clientRef.current = client
    client.start()
    return () => {
      client.stop()
      if (clientRef.current === client) clientRef.current = null
    }
  }, [onEvent, sessionId])

  const reconnect = useCallback(() => clientRef.current?.reconnectNow(), [])
  const clearQr = useCallback(() => setQr(null), [])
  const clearNewAlertCount = useCallback(() => setNewAlertCount(0), [])

  const value = useMemo<RealtimeValue>(
    () => ({
      connection,
      qr,
      whatsappState,
      analysingCount,
      newAlertCount,
      reconnect,
      clearQr,
      clearNewAlertCount
    }),
    [
      connection,
      qr,
      whatsappState,
      analysingCount,
      newAlertCount,
      reconnect,
      clearQr,
      clearNewAlertCount
    ]
  )

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>
}

export function useRealtime(): RealtimeValue {
  const value = useContext(RealtimeContext)
  if (!value) throw new Error('useRealtime must be used inside RealtimeProvider')
  return value
}
