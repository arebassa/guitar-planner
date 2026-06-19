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

## Production build

```bash
docker build -t guitar-planner .
docker run --rm guitar-planner
```
