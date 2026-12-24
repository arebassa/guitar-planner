import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'

export async function connectOverStdio(apiUrl: string): Promise<Client> {
  const client = new Client({ name: 'test', version: '1.0.0' })
  await client.connect(
    new StdioClientTransport({
      command: 'node_modules/.bin/tsx',
      args: ['src/infrastructure/entrypoints/index.ts'],
      env: { GUITAR_PLANNER_API_URL: apiUrl },
    }),
  )
  return client
}

export async function callText(
  client: Client,
  name: string,
  args: Record<string, unknown> = {},
): Promise<string> {
  const result = await client.callTool({ name, arguments: args })
  return (result.content as { text: string }[])[0]!.text
}
