# guitar-planner

Helps create an exercise library, build practice routines, and track completed practice sessions.

## Architecture

Hexagonal (Ports & Adapters) monorepo. See `CLAUDE.md` for conventions.

## Stack

- **Frontend**: Angular
- **Backend**: Node.js + TypeScript

## Running with Docker

```bash
docker build -t guitar-planner .
docker run --rm guitar-planner
```

Or with compose (starts backend + frontend + database):

```bash
docker compose up
```

## Getting started (local)

### Backend

```bash
cd backend
npm install
npm run dev
```

### Frontend

```bash
cd frontend
npm install
npm start
```
