# ADR-0078 — The MCP server consumes the REST API

## Status

Accepted (issue #548).

## Context

An external AI assistant must act as the user's guitar teacher through MCP. It could call the use cases directly as another driving adapter, or call the REST API.

## Decision

- A separate package `mcp/`, TypeScript, STDIO, run in Docker.
- It depends on an output port `GuitarPlannerGateway` implemented over the REST API. No Prisma and no database access.
- Rules, validation, persistence and objective metrics stay in the backend; pedagogical interpretation is the assistant's.
- No tool edits, archives or deletes. Writing (issue #549) only adds content, marked `source: assistant`.
- The API does not enforce unique names, so creation tools look the name up first and serialise their calls, which makes a retry safe within one server process.
- Errors reach the client as `{ code, message }`. Logs go to stderr only.

## Alternatives considered

**Importing the use cases:** fewer hops, but the MCP process would need the database, the wiring and every adapter, and a second entrypoint could drift from the one the app uses.

## Consequences

- The application must be running for the MCP server to work.
- A capability missing from the API is added there through a use case, never worked around in the MCP server.
- Built on the v2 TypeScript SDK (`@modelcontextprotocol/server`).
