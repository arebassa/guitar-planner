import type { FastifyInstance, FastifyReply } from 'fastify'
import type {
  PreviewFretboard,
  PreviewFretboardInput,
} from '../../../application/usecases/PreviewFretboard.js'
import type {
  CreateFretboardPreset,
  ListFretboardPresets,
  PresetInput,
  UpdateFretboardPreset,
} from '../../../application/usecases/FretboardPresets.js'

export interface FretboardUseCases {
  preview: PreviewFretboard
  listPresets: ListFretboardPresets
  createPreset: CreateFretboardPreset
  updatePreset: UpdateFretboardPreset
}

async function respond(reply: FastifyReply, run: () => Promise<unknown>, status = 200) {
  try {
    return reply.status(status).send(await run())
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error'
    return reply.status((err as { status?: number }).status ?? 400).send({ error: msg })
  }
}

export function registerFretboardRoutes(app: FastifyInstance, useCases: FretboardUseCases): void {
  app.get('/fretboard/presets', async (_request, reply) =>
    respond(reply, () => useCases.listPresets.execute()),
  )

  app.post<{ Body: PresetInput }>('/fretboard/presets', async (request, reply) =>
    respond(reply, () => useCases.createPreset.execute(request.body), 201),
  )

  app.put<{ Params: { id: string }; Body: Partial<PresetInput> }>(
    '/fretboard/presets/:id',
    async (request, reply) =>
      respond(reply, () => useCases.updatePreset.execute(request.params.id, request.body)),
  )

  app.post<{ Body: PreviewFretboardInput }>('/fretboard/preview', async (request, reply) =>
    respond(reply, () => useCases.preview.execute(request.body ?? {})),
  )
}
