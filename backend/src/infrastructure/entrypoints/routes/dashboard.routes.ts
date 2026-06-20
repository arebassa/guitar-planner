import type { FastifyInstance } from 'fastify'
import type { GetDashboard } from '../../../application/usecases/GetDashboard.js'

export function registerDashboardRoutes(app: FastifyInstance, getDashboard: GetDashboard): void {
  app.get('/dashboard', async (_request, reply) => {
    const data = await getDashboard.execute()
    return reply.send(data)
  })
}
