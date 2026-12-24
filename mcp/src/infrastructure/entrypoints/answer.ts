import { GatewayError } from '../../domain/ports/guitar-planner.gateway.js'

/** Tool result: the value as JSON, or `{ code, message }` (ADR-0078). */
export async function answer(run: () => Promise<unknown>) {
  try {
    return { content: [{ type: 'text' as const, text: JSON.stringify(await run()) }] }
  } catch (err) {
    const code = err instanceof GatewayError ? err.code : 'internal_error'
    const message = err instanceof Error ? err.message : 'Unknown error'
    if (code === 'internal_error') console.error(err)
    return {
      isError: true,
      content: [{ type: 'text' as const, text: JSON.stringify({ code, message }) }],
    }
  }
}
