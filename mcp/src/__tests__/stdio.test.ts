import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { connectOverStdio, callText } from './stdio-client.js'

/** Launches the real entrypoint as a subprocess, against a stub of the API. */
describe('MCP server over STDIO', () => {
  let api: Server
  let url: string

  beforeAll(async () => {
    api = createServer((req, res) => {
      const found = req.url === '/templates'
      res.writeHead(found ? 200 : 404, { 'content-type': 'application/json' })
      res.end(JSON.stringify(found ? [{ id: 't1', source: 'user' }] : { error: 'Not here' }))
    })
    await new Promise<void>((resolve) => api.listen(0, resolve))
    url = `http://127.0.0.1:${(api.address() as AddressInfo).port}`
  })

  afterAll(() => {
    api.close()
  })

  it('serves a tool call through the HTTP gateway', async () => {
    const client = await connectOverStdio(url)
    expect(await callText(client, 'list_templates')).toContain('"source":"user"')
    expect(await callText(client, 'get_template', { templateId: 'x' })).toContain('not_found')
    await client.close()
  })

  it('explains that the API is down', async () => {
    const client = await connectOverStdio('http://127.0.0.1:1')
    const text = await callText(client, 'list_templates')
    expect(JSON.parse(text)).toMatchObject({ code: 'api_unreachable' })
    expect(text).toContain('http://127.0.0.1:1')
    await client.close()
  })
})
