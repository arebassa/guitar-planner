# guitar-planner

Helps create an exercise library, build practice routines, and track completed practice sessions.

## Architecture

Hexagonal (Ports & Adapters) monorepo. See `CLAUDE.md` for conventions.

## Stack

- **Frontend**: Angular + NGX Translate
- **Backend**: Node.js + TypeScript + Fastify + Prisma
- **Database**: PostgreSQL
- **Runtime**: Docker Compose — nothing is installed or run directly on the host

## Prerequisites

- Docker Desktop (or Docker Engine + Compose plugin)
- That's it. Node.js, npm, and PostgreSQL are NOT required on the host.

## First time setup

```bash
cp .env.example .env
docker compose build
docker compose up
```

The app is available at:

- Frontend: http://localhost:4200
- Backend API: http://localhost:3000
- Health check: http://localhost:3000/health

## Daily development workflow

```bash
# Start all services with hot reload
docker compose up

# Run backend tests
docker compose run --rm backend npm test

# Run frontend tests
docker compose run --rm frontend npm test

# Run a Prisma migration
docker compose exec backend npx prisma migrate dev --name <migration-name>

# Open a shell in the backend container
docker compose exec backend sh

# Open a shell in the frontend container
docker compose exec frontend sh

# Install a new backend dependency
docker compose exec backend npm install <package>

# Install a new frontend dependency
docker compose exec frontend npm install <package>
```

## AI teacher (MCP server)

To connect ChatGPT Desktop or Codex to your library, see [`mcp/README.md`](mcp/README.md).

## Production build

Production is a single image: the root `Dockerfile` compiles the backend, builds the Angular
app, and copies only the compiled output (`dist/`, production `node_modules`, and the Angular
`browser/` bundle) into a lean `node:24-alpine` runtime stage. No devDependencies, no source
maps, no Angular CLI, no test tooling — one Fastify process serves the REST API, the uploaded
files, and the Angular static assets (with an SPA fallback to `index.html`).

Deploy it with `docker-compose.prod.yml`, which adds Postgres and a one-off `migrate` service:

```bash
cp .env.production.example .env.production   # edit POSTGRES_PASSWORD before going further
docker compose -f docker-compose.prod.yml build
docker compose -f docker-compose.prod.yml up -d db
docker compose -f docker-compose.prod.yml run --rm migrate
docker compose -f docker-compose.prod.yml up -d backend
```

Re-run the `migrate` service after pulling changes that add a new Prisma migration.

To load the initial catalog values, reference library data (chords, scales, strumming
patterns, checklist templates) and sample content, run the `seed` service once after the
first `migrate`:

```bash
docker compose -f docker-compose.prod.yml run --rm seed
```

It's safe to re-run: catalog/reference data uses upserts, and the sample domain data
(categories, exercises, practices) is skipped once it detects it already exists.

### Deploying on a Raspberry Pi

- **Requires a 64-bit OS** (Raspberry Pi OS 64-bit, or Ubuntu Server arm64). The official
  `node:24` images (Alpine, slim, and Debian variants) are **not published for `linux/arm/v7`
  at all** — only `amd64` and `arm64` — so a 32-bit OS can't run this image regardless of
  Prisma. Check with `uname -m` on the Pi — `aarch64` is 64-bit, `armv7l` is not. Boards from
  the Pi 3B onward (including the Pi 3B+) have 64-bit-capable chips even when running a 32-bit
  OS by default, so this usually means reinstalling the OS rather than a hardware limitation —
  back up anything else running on the SD card (e.g. an existing reverse proxy config) first.
- On boards with 1 GB of RAM (e.g. the Pi 3B+), building on-device is likely to be slow or OOM
  during the Angular build step. Cross-build on a faster machine instead:

  ```bash
  docker buildx build --platform linux/arm64 -t guitar-planner:latest --load .
  docker save guitar-planner:latest | gzip > guitar-planner.tar.gz
  scp guitar-planner.tar.gz pi@<host>:~
  ssh pi@<host> 'docker load < guitar-planner.tar.gz'
  ```

  Then run `docker compose -f docker-compose.prod.yml up -d` on the Pi — Compose will use the
  already-loaded local image instead of rebuilding it. Do the same for the `migrate` service's
  `backend-builder` target if you'd rather not run migrations on-device either.
