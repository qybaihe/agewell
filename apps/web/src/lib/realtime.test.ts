import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RealtimeClient } from './realtime'

class FakeWebSocket extends EventTarget {
  static readonly CONNECTING = 0
  static readonly OPEN = 1
  static readonly CLOSING = 2
  static readonly CLOSED = 3
  static instances: FakeWebSocket[] = []
  readonly url: string
  readyState = FakeWebSocket.CONNECTING

  constructor(url: string | URL) {
    super()
    this.url = String(url)
    FakeWebSocket.instances.push(this)
  }

  open(): void {
    this.readyState = FakeWebSocket.OPEN
    this.dispatchEvent(new Event('open'))
  }

  message(data: string): void {
    this.dispatchEvent(new MessageEvent('message', { data }))
  }

  close(code = 1000, reason = ''): void {
    this.readyState = FakeWebSocket.CLOSED
    this.dispatchEvent(new CloseEvent('close', { code, reason }))
  }
}

function setOnline(value: boolean): void {
  Object.defineProperty(navigator, 'onLine', { configurable: true, value })
}

describe('RealtimeClient', () => {
  beforeEach(() => {
    FakeWebSocket.instances = []
    setOnline(true)
    vi.stubGlobal('WebSocket', FakeWebSocket)
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('connects, validates events, and drops invalid JSON or schemas', () => {
    const connections: string[] = []
    const events: unknown[] = []
    const client = new RealtimeClient({
      onConnection: (value) => connections.push(value),
      onEvent: (event) => events.push(event)
    })
    client.start()
    const socket = FakeWebSocket.instances[0]!
    expect(socket.url).toBe('ws://localhost:3000/api/v1/realtime')
    socket.open()
    socket.message('{bad json')
    socket.message(JSON.stringify({ type: 'alert.created', payload: { secret: true } }))
    socket.message(
      JSON.stringify({ type: 'system.health', payload: { model: 'mock', whatsapp: 'ready' } })
    )

    expect(connections).toEqual(['connecting', 'open'])
    expect(events).toEqual([
      { type: 'system.health', payload: { model: 'mock', whatsapp: 'ready' } }
    ])
    client.stop()
  })

  it('reconnects with bounded backoff after an abnormal close', () => {
    const connections: string[] = []
    const client = new RealtimeClient({
      onConnection: (value) => connections.push(value),
      onEvent: () => undefined
    })
    client.start()
    FakeWebSocket.instances[0]!.open()
    FakeWebSocket.instances[0]!.close(1006)
    expect(connections.at(-1)).toBe('reconnecting')
    expect(FakeWebSocket.instances).toHaveLength(1)
    vi.advanceTimersByTime(999)
    expect(FakeWebSocket.instances).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(FakeWebSocket.instances).toHaveLength(2)
    client.stop()
  })

  it('waits while offline and reconnects immediately on the online event', () => {
    const connections: string[] = []
    setOnline(false)
    const client = new RealtimeClient({
      onConnection: (value) => connections.push(value),
      onEvent: () => undefined
    })
    client.start()
    expect(FakeWebSocket.instances).toHaveLength(0)
    expect(connections).toEqual(['closed'])

    setOnline(true)
    window.dispatchEvent(new Event('online'))
    expect(FakeWebSocket.instances).toHaveLength(1)
    expect(connections.at(-1)).toBe('reconnecting')
    client.stop()
  })
})
