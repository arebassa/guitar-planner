# Docker Compose as the only development runtime

Nothing is installed or executed directly on the host machine. Node.js, npm, and PostgreSQL run exclusively inside Docker containers managed by `docker compose`.

**Why:** Eliminates "works on my machine" problems, removes the need to manage Node/npm versions on the host, and ensures the development environment exactly matches the production container shape from day one.

## How it works

`docker-compose.yml` defines three services:

- `backend` — Node/TypeScript with `tsx watch` for hot reload. Built from `backend/Dockerfile` (target `dev`).
- `frontend` — Angular dev server (`ng serve --host 0.0.0.0`). Built from `frontend/Dockerfile` (target `dev`).
- `db` — PostgreSQL 16. Has a healthcheck; backend waits for it before starting.

`backend/` and `frontend/` are bind-mounted into their respective containers, so code changes on the host are immediately visible inside the container without rebuilding. `node_modules` live in named Docker volumes (not on the host) to keep the container's installed packages isolated from the host filesystem.

## Key commands

| Task | Command |
|---|---|
| Start all services | `docker compose up` |
| Run backend tests | `docker compose run --rm backend npm test` |
| Run frontend tests | `docker compose run --rm frontend npm test` |
| Run Prisma migration | `docker compose exec backend npx prisma migrate dev --name <name>` |
| Install backend package | `docker compose exec backend npm install <pkg>` |
| Install frontend package | `docker compose exec frontend npm install <pkg>` |
| Shell in backend | `docker compose exec backend sh` |

## Consequence

No `npm install`, `node`, or `psql` commands are ever run directly on the host. All documentation, scripts, and acceptance criteria must assume this constraint.
