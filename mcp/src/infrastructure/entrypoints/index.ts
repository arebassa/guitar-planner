import { StdioServerTransport } from '@modelcontextprotocol/server/stdio'
import { HttpGuitarPlannerGateway } from '../adapters/http-guitar-planner.gateway.js'
import { createServer } from './server.js'

// stdout carries the protocol: log with console.error only.
const apiUrl = (process.env['GUITAR_PLANNER_API_URL'] ?? 'http://localhost:3000').replace(
  /\/+$/,
  '',
)

await createServer(new HttpGuitarPlannerGateway(apiUrl)).connect(new StdioServerTransport())
console.error(`guitar-planner MCP server ready (API: ${apiUrl})`)
