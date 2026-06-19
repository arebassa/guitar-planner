# JSON import/export schema versioning via sequential migration chain

Exported files carry a `schema_version` field (e.g. `"1.0"`). On import, the backend checks the version and applies a registered chain of migrators to bring the file up to the current version before processing.

```
infrastructure/adapters/import/migrations/
  migrate-1.0-to-1.1.ts
  migrate-1.1-to-1.2.ts
  ...
  MigrationRunner.ts    ← discovers and chains migrators automatically
```

Rules:
- Version matches current → import directly, no migration needed.
- Version is older and a complete chain of migrators exists → apply in sequence, then import.
- Version is newer than current, unknown, or no complete chain exists → reject before touching any data, with a clear user-facing error.

Each migrator is a pure function: `(json: unknown) => unknown`. No side effects, no DB access. The transformed JSON is validated against the current schema before being applied.
