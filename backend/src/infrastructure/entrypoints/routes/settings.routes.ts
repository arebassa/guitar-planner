import type { FastifyInstance } from 'fastify'
import type { GetSettings } from '../../../application/usecases/GetSettings.js'
import type { UpdateSettings } from '../../../application/usecases/UpdateSettings.js'
import type { UpdateSettingsData } from '../../../domain/ports/user-settings.repository.js'

export interface SettingsUseCases {
  get: GetSettings
  update: UpdateSettings
}

export function registerSettingsRoutes(app: FastifyInstance, useCases: SettingsUseCases): void {
  app.get('/settings', async (_request, reply) => {
    const settings = await useCases.get.execute()
    return reply.send(settings)
  })

  app.patch<{ Body: UpdateSettingsData }>('/settings', async (request, reply) => {
    try {
      const settings = await useCases.update.execute(request.body)
      return reply.send(settings)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      return reply.status(400).send({ error: msg })
    }
  })
}
