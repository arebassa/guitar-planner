import Fastify, { type FastifyInstance } from 'fastify'
import multipart from '@fastify/multipart'
import staticFiles from '@fastify/static'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import { existsSync } from 'fs'
import { join } from 'path'

export const UPLOADS_ROOT = process.env['UPLOADS_ROOT'] ?? join(process.cwd(), 'uploads')
export const PUBLIC_ROOT = process.env['PUBLIC_ROOT'] ?? join(process.cwd(), 'public')

export async function createApp(
  uploadsRoot = UPLOADS_ROOT,
  publicRoot = PUBLIC_ROOT,
): Promise<FastifyInstance> {
  const app = Fastify({ logger: false })

  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Guitar Planner API',
        description: 'REST API for the Guitar Planner application',
        version: '1.0.0',
      },
    },
  })

  await app.register(swaggerUi, {
    routePrefix: '/docs',
    uiConfig: { docExpansion: 'list', deepLinking: true },
  })

  app.register(multipart, { limits: { fileSize: 10 * 1024 * 1024 } })

  app.register(staticFiles, {
    root: uploadsRoot,
    prefix: '/uploads/',
    decorateReply: false,
  })

  app.get('/health', async () => ({ status: 'ok' }))

  if (existsSync(publicRoot)) {
    app.register(staticFiles, {
      root: publicRoot,
      prefix: '/',
      decorateReply: true,
      wildcard: false,
    })

    app.setNotFoundHandler(async (request, reply) => {
      if (request.method !== 'GET' || !request.headers.accept?.includes('text/html')) {
        return reply.code(404).send({ error: 'Not found' })
      }
      return reply.sendFile('index.html', publicRoot)
    })
  }

  return app
}
