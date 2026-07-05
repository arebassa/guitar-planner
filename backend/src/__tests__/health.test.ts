import { describe, it, expect } from 'vitest'
import { mkdtemp, writeFile } from 'fs/promises'
import { join } from 'path'
import { tmpdir } from 'os'
import { createApp } from '../infrastructure/entrypoints/app.js'

describe('GET /health', () => {
  it('returns 200 with { status: "ok" }', async () => {
    const app = await createApp()
    const response = await app.inject({ method: 'GET', url: '/health' })
    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ status: 'ok' })
  })

  it('serves Swagger UI and OpenAPI JSON', async () => {
    const app = await createApp()

    const docs = await app.inject({ method: 'GET', url: '/docs' })
    const openapi = await app.inject({ method: 'GET', url: '/docs/json' })

    expect(docs.statusCode).toBe(200)
    expect(docs.headers['content-type']).toContain('text/html')
    expect(openapi.statusCode).toBe(200)
    expect(openapi.json()).toMatchObject({
      openapi: expect.stringMatching(/^3\./),
      info: { title: 'Guitar Planner API' },
    })
  })

  it('serves uploaded static files', async () => {
    const uploadsRoot = await mkdtemp(join(tmpdir(), 'guitar-planner-uploads-'))
    await writeFile(join(uploadsRoot, 'sample.txt'), 'hello upload')
    const app = await createApp(uploadsRoot)

    const response = await app.inject({ method: 'GET', url: '/uploads/sample.txt' })

    expect(response.statusCode).toBe(200)
    expect(response.body).toBe('hello upload')
  })
})
