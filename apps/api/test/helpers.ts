import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import cookie from '@fastify/cookie'
import websocket from '@fastify/websocket'
import type { FastifyInstance } from 'fastify'
import { loadConfig } from '../src/config.js'
import { DatabaseService } from '../src/db/database.js'
import { buildApp } from '../src/app.js'
import type { AppServices } from '../src/app.js'
import { WebSocket } from 'ws'
import type { ModelProvider } from '@kakisteps/agent-core'

export interface TestApp {
  app: FastifyInstance
  db: DatabaseService
  baseUrl: string
  services: AppServices
  close: () => Promise<void>
}

/** Start a full API app on a random port with mock provider + fake Baileys. */
export async function startTestApp(
  overrides: Record<string, string> = {},
  options: { provider?: ModelProvider } = {}
): Promise<TestApp> {
  const dir = mkdtempSync(join(tmpdir(), 'kakisteps-test-'))
  const config = loadConfig({
    NODE_ENV: 'test',
    DATA_DIR: dir,
    MODEL_MODE: 'mock',
    WHATSAPP_MODE: 'fake',
    PORT: '0',
    HOST: '127.0.0.1',
    COOKIE_SECRET: 'test-cookie-secret',
    SESSION_TOKEN_PEPPER: 'test-session-pepper',
    ACCOUNT_DATA_ENCRYPTION_KEY: 'test-account-data-encryption-key',
    ...overrides
  })
  const db = new DatabaseService(config)
  const app = Fastify({ logger: false, bodyLimit: 14 * 1024 * 1024 })
  await app.register(cookie)
  await app.register(websocket)
  const services = await buildApp(app, { config, db, provider: options.provider })
  const address = await app.listen({ port: 0, host: '127.0.0.1' })
  return {
    app,
    db,
    baseUrl: address,
    services,
    close: async () => {
      await services.sessionManager.shutdownAll()
      await app.close()
      db.close()
      rmSync(dir, { recursive: true, force: true })
    }
  }
}

export interface TestSession {
  cookies: string
  ownerId: string
}

/** Create a session and return the cookie header + owner id. */
export async function createSession(baseUrl: string): Promise<TestSession> {
  const res = await fetch(`${baseUrl}/api/v1/session`, { method: 'POST' })
  const body = (await res.json()) as { sessionId: string }
  const setCookie = res.headers.get('set-cookie')
  if (!setCookie) throw new Error('no session cookie')
  return {
    cookies: setCookie.split(';')[0]!,
    ownerId: body.sessionId
  }
}

export async function giveConsent(baseUrl: string, cookies: string): Promise<void> {
  const response = await fetch(`${baseUrl}/api/v1/session/consent`, {
    method: 'POST',
    headers: { cookie: cookies, 'content-type': 'application/json' },
    body: JSON.stringify({ version: 1 })
  })
  if (!response.ok) throw new Error(`consent failed: ${response.status}`)
}

/** Open a websocket with the owner cookie. */
export function openRealtime(baseUrl: string, cookies: string): WebSocket {
  const ws = new WebSocket(`${baseUrl.replace('http', 'ws')}/api/v1/realtime`, {
    headers: { cookie: cookies }
  })
  return ws
}

/** Resolve once the websocket is open (essential before triggering events). */
export function waitForOpen(ws: WebSocket, timeoutMs = 5000): Promise<void> {
  return new Promise((resolve, reject) => {
    if (ws.readyState === WebSocket.OPEN) {
      resolve()
      return
    }
    const timer = setTimeout(() => reject(new Error('websocket open timeout')), timeoutMs)
    ws.on('open', () => {
      clearTimeout(timer)
      resolve()
    })
    ws.on('error', (e) => {
      clearTimeout(timer)
      reject(e)
    })
  })
}

/** Wait for a specific realtime event type (resolves the first match). */
export function waitForEvent<T = Record<string, unknown>>(
  ws: WebSocket,
  type: string,
  timeoutMs = 5000,
  predicate?: (payload: T) => boolean
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.off('message', onMsg)
      reject(new Error(`timeout waiting for ${type}`))
    }, timeoutMs)
    function onMsg(data: WebSocket.RawData): void {
      const ev = JSON.parse(data.toString()) as { type: string; payload: T }
      if (ev.type === type && (!predicate || predicate(ev.payload))) {
        clearTimeout(timer)
        ws.off('message', onMsg)
        resolve(ev.payload)
      }
    }
    ws.on('message', onMsg)
  })
}

/** Short poll helper for REST assertions. */
export async function poll<T>(
  fn: () => Promise<T>,
  pred: (t: T) => boolean,
  timeoutMs = 5000
): Promise<T> {
  const start = Date.now()
  for (;;) {
    const v = await fn()
    if (pred(v)) return v
    if (Date.now() - start > timeoutMs) throw new Error('poll timeout')
    await new Promise((r) => setTimeout(r, 100))
  }
}
