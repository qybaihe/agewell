import { useEffect, useRef, useState, useCallback } from 'react'
import type { RealtimeEvent } from '@kakisteps/domain'
import { RealtimeEventSchema } from '@kakisteps/domain'

export type WsStatus = 'connecting' | 'open' | 'closed' | 'error'

/**
 * Typed WebSocket hook for the realtime channel. Auto-connects, reconnects with
 * backoff, validates every event against the shared Zod schema, drops invalid
 * events, and cleans up on unmount. The owner cookie rides the same origin.
 */
export function useRealtime(onEvent: (event: RealtimeEvent) => void) {
  const [status, setStatus] = useState<WsStatus>('connecting')
  const wsRef = useRef<WebSocket | null>(null)
  const attemptsRef = useRef(0)
  const onEventRef = useRef(onEvent)
  onEventRef.current = onEvent
  const closedByUnmount = useRef(false)

  const connect = useCallback(() => {
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws'
    const url = `${proto}://${window.location.host}/api/v1/realtime`
    const ws = new WebSocket(url)
    wsRef.current = ws
    setStatus('connecting')

    ws.onopen = () => {
      attemptsRef.current = 0
      setStatus('open')
    }
    ws.onmessage = (e) => {
      try {
        const parsed = RealtimeEventSchema.safeParse(JSON.parse(String(e.data)))
        if (parsed.success) onEventRef.current(parsed.data)
      } catch {
        /* drop malformed frames */
      }
    }
    ws.onerror = () => setStatus('error')
    ws.onclose = () => {
      setStatus('closed')
      if (closedByUnmount.current) return
      const delay = Math.min(1000 * 2 ** attemptsRef.current, 15_000)
      attemptsRef.current += 1
      setTimeout(() => {
        if (!closedByUnmount.current) connect()
      }, delay)
    }
  }, [])

  useEffect(() => {
    closedByUnmount.current = false
    connect()
    return () => {
      closedByUnmount.current = true
      try {
        wsRef.current?.close()
      } catch {
        /* noop */
      }
    }
  }, [connect])

  return { status }
}
