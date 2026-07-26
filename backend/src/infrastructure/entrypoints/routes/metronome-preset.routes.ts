import type { FastifyInstance } from 'fastify'
import type { CreateMetronomePreset } from '../../../application/usecases/CreateMetronomePreset.js'
import type { UpdateMetronomePreset } from '../../../application/usecases/UpdateMetronomePreset.js'
import type { DeleteMetronomePreset } from '../../../application/usecases/DeleteMetronomePreset.js'
import type { GetMetronomePresets } from '../../../application/usecases/GetMetronomePresets.js'
import type { GetMetronomePreset } from '../../../application/usecases/GetMetronomePreset.js'
import type {
  CreateMetronomePresetData,
  UpdateMetronomePresetData,
} from '../../../domain/ports/metronome-preset.repository.js'

export interface MetronomePresetUseCases {
  create: CreateMetronomePreset
  update: UpdateMetronomePreset
  delete: DeleteMetronomePreset
  getAll: GetMetronomePresets
  getOne: GetMetronomePreset
}

export function registerMetronomePresetRoutes(
  app: FastifyInstance,
  useCases: MetronomePresetUseCases,
): void {
  app.get('/metronome/presets', async (_request, reply) => {
    const presets = await useCases.getAll.execute()
    return reply.send(presets)
  })

  app.get<{ Params: { id: string } }>('/metronome/presets/:id', async (request, reply) => {
    try {
      const preset = await useCases.getOne.execute(request.params.id)
      return reply.send(preset)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      return reply.status(status).send({ error: msg })
    }
  })

  app.post<{ Body: CreateMetronomePresetData }>('/metronome/presets', async (request, reply) => {
    try {
      const preset = await useCases.create.execute(request.body)
      return reply.status(201).send(preset)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 400
      return reply.status(status).send({ error: msg })
    }
  })

  app.put<{ Params: { id: string }; Body: UpdateMetronomePresetData }>(
    '/metronome/presets/:id',
    async (request, reply) => {
      try {
        const preset = await useCases.update.execute(request.params.id, request.body)
        return reply.send(preset)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg })
      }
    },
  )

  app.delete<{ Params: { id: string } }>('/metronome/presets/:id', async (request, reply) => {
    try {
      await useCases.delete.execute(request.params.id)
      return reply.status(204).send()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      return reply.status(status).send({ error: msg })
    }
  })
}
