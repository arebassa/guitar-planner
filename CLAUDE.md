# guitar-planner

Helps create an exercise library, build practice routines, and track completed practice sessions.

## Project

- **Type**: Web app
- **Stack**: Angular (frontend) + Node/TypeScript (backend) — monorepo

## Architecture — Hexagonal (Ports & Adapters)

### Backend (`backend/`)

```
src/
├── domain/
│   ├── model/       # Entities, Value Objects, Aggregates (Exercise, Routine, Session)
│   ├── ports/       # Input ports (use case interfaces) and output ports (repo/service interfaces)
│   └── services/    # Stateless domain services
├── application/
│   └── usecases/    # One use case per file; no infrastructure imports allowed here
└── infrastructure/
    ├── adapters/    # Driven adapters: repos, external APIs, queues
    └── entrypoints/ # Driving adapters: HTTP controllers, Express/Fastify entry point
```

### Frontend (`frontend/`)

```
src/app/
├── domain/          # Domain models and interfaces mirrored from backend contracts
├── application/     # Use case facades and Angular services orchestrating HTTP calls
└── infrastructure/  # HTTP adapters and Angular-specific services
```

**Dependency rule**: domain ← application ← infrastructure. Never import infrastructure from domain or application.

## Design principles

- **SRP** — one reason to change per class/module
- **OCP** — extend via new implementations of ports, not by modifying existing code
- **LSP** — adapters are substitutable for their port interfaces
- **ISP** — define narrow, focused port interfaces; avoid fat interfaces
- **DIP** — application and domain depend on abstractions (ports), not on concrete adapters

## Conventions

- Use cases live in `backend/src/application/usecases/`, named as verbs: `CreateExercise`, `BuildRoutine`, `TrackSession`
- Entities own their invariants; they validate themselves in the constructor
- Repositories are output ports defined in `backend/src/domain/ports/`; implemented in `backend/src/infrastructure/adapters/`
- No business logic in entrypoints or adapters — they translate and delegate
- Angular components belong to `infrastructure/`; they call `application/` services, never domain directly

## Workflow

- Handoffs are saved in `handoffs/` — read the latest one at the start of each session.
- After each iteration, write your retrospective in `interviews/interview.md`.

## Key decisions

[Document important architectural or design decisions here as the project evolves]
