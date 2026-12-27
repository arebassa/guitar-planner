import type { FastifyInstance } from 'fastify'
import type {
  PreviewFretboard,
  PreviewFretboardInput,
} from '../../../application/usecases/PreviewFretboard.js'
import { FRETBOARD_PRESETS } from '../../../domain/model/fretboard-presets.js'

export function registerFretboardRoutes(app: FastifyInstance, preview: PreviewFretboard): void {
  app.get('/fretboard/presets', async (_request, reply) => reply.send(FRETBOARD_PRESETS))

  app.post<{ Body: PreviewFretboardInput }>('/fretboard/preview', async (request, reply) => {
    try {
      return reply.send(await preview.execute(request.body ?? {}))
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 400
      return reply.status(status).send({ error: msg })
    }
  })
}
