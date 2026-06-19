import { PrismaClient } from '@prisma/client'
import { createApp } from './app.js'

const prisma = new PrismaClient()
const app = createApp()

await app.listen({ port: 3000, host: '0.0.0.0' })
