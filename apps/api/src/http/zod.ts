import type { FastifyReply } from 'fastify'
import type { z } from 'zod'
import { ApiErrorSchema, type ApiError } from '@kakisteps/domain'

/** Parse an untrusted HTTP boundary and emit the same bounded 400 shape. */
export function parseHttp<T>(
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  value: unknown,
  reply: FastifyReply
): T | null {
  const parsed = schema.safeParse(value)
  if (parsed.success) return parsed.data
  sendError(reply, 400, {
    error: 'invalid_request',
    message: 'The request contains invalid or missing values.',
    issues: parsed.error.issues.slice(0, 20).map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message
    }))
  })
  return null
}

export function sendError(
  reply: FastifyReply,
  status: number,
  error: ApiError
): FastifyReply {
  return reply.code(status).send(ApiErrorSchema.parse(error))
}

/** Validate a response before it crosses the API boundary. */
export function validated<T>(
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  value: unknown
): T {
  return schema.parse(value)
}
