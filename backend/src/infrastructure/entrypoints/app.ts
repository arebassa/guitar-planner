import Fastify, { type FastifyInstance } from 'fastify'
import multipart from '@fastify/multipart'
import staticFiles from '@fastify/static'
import { join } from 'path'

export const UPLOADS_ROOT = process.env['UPLOADS_ROOT'] ?? join(process.cwd(), 'uploads')

export function createApp(uploadsRoot = UPLOADS_ROOT): FastifyInstance {
  const app = Fastify({ logger: false })

  app.register(multipart, { limits: { fileSize: 10 * 1024 * 1024 } })

  app.register(staticFiles, {
    root: uploadsRoot,
    prefix: '/uploads/',
    decorateReply: false,
  })

  app.get('/health', async () => ({ status: 'ok' }))

  return app
}
