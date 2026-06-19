# Single-user app — no authentication, English codebase



This is a personal practice tool for one guitarist. We decided not to support multiple accounts or authentication. All data belongs to a single implicit user; no ownership columns, user IDs, or auth middleware are needed. Data portability is handled through JSON export/import, not through user accounts. All code (class names, field names, API routes, database columns, enum values) uses English, consistent with the TypeScript/Angular stack and the domain glossary in CONTEXT.md. The full enum mapping from the Spanish spec is documented in ADR-0010.

## Considered options

- **Single-user, no auth** (chosen): simpler architecture, no auth layer, no per-row user scoping. JSON export is the portability and backup mechanism.
- **Multi-user with auth**: would require an auth provider, user-scoped queries across every table, and a session model — disproportionate for a personal tool.
