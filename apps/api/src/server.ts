import Fastify from 'fastify'
import type { FastifyBaseLogger } from 'fastify'
import cors from '@fastify/cors'
import cookie from '@fastify/cookie'
import websocket from '@fastify/websocket'
import fastifyStatic from '@fastify/static'
import rateLimit from '@fastify/rate-limit'
import { existsSync } from 'node:fs'
import { loadConfig } from './config.js'
import { DatabaseService } from './db/database.js'
import { buildApp } from './app.js'
import { logger } from './logger.js'

async function main(): Promise<void> {
  const config = loadConfig()
  logger.info(
    {
      port: config.port,
      mode: config.modelMode,
      whatsappMode: config.whatsappMode,
      emailMode: config.email.mode,
      dataDir: config.dataDir
    },
    'KakiSteps SG starting'
  )

  const db = new DatabaseService(config)

  const app = Fastify({
    loggerInstance: logger as FastifyBaseLogger,
    trustProxy: true,
    bodyLimit: 14 * 1024 * 1024
  })

  await app.register(cookie)
  await app.register(websocket)

  // CORS is disabled in same-origin production; enabled for local dev.
  const isProd = config.env === 'production'
  if (!isProd) {
    await app.register(cors, {
      origin: true,
      credentials: true
    })
  }

  await app.register(rateLimit, {
    max: config.rateLimitMax,
    timeWindow: '1 minute'
  })

  // Serve the built React SPA from the same origin in production.
  if (config.publicDir && existsSync(config.publicDir)) {
    await app.register(fastifyStatic, {
      root: config.publicDir,
      prefix: '/'
    })
    app.setNotFoundHandler(async (request, reply) => {
      if (request.raw.url?.startsWith('/api/') || request.raw.url === '/health') {
        return reply.code(404).send({
          error: 'not_found',
          message: 'The requested endpoint was not found.'
        })
      }
      const acceptsHtml = request.headers.accept?.includes('text/html') ?? false
      if (!['GET', 'HEAD'].includes(request.method) || !acceptsHtml) {
        return reply.code(404).send({
          error: 'not_found',
          message: 'The requested resource was not found.'
        })
      }
      return reply.sendFile('index.html')
    })
  } else if (isProd) {
    logger.warn({ publicDir: config.publicDir }, 'public dir missing in production')
  }

  const services = await buildApp(app, { config, db })
  logger.info('services composed')

  // Restore linked sessions with consent + existing auth state.
  await services.sessionManager.restoreAll().catch((err) => {
    logger.error({ errorCode: err instanceof Error ? err.name : 'unknown' }, 'restore failed')
  })

  const expirationTimer = setInterval(() => {
    void services.sessionManager.expireOwners().catch(() => {
      logger.error('expired-session cleanup failed')
    })
  }, 15 * 60_000)
  expirationTimer.unref()

  const shutdown = async (signal: string): Promise<void> => {
    clearInterval(expirationTimer)
    logger.info({ signal }, 'shutting down (graceful, sockets end without unlinking)')
    await services.sessionManager.shutdownAll().catch(() => undefined)
    await app.close()
    db.close()
    process.exit(0)
  }
  process.on('SIGTERM', () => void shutdown('SIGTERM'))
  process.on('SIGINT', () => void shutdown('SIGINT'))

  await app.listen({ port: config.port, host: config.host })
  logger.info(`KakiSteps SG listening on http://${config.host}:${config.port}`)
}

main().catch((err) => {
  logger.fatal({ err: err instanceof Error ? err.message : String(err) }, 'fatal startup error')
  process.exit(1)
})
