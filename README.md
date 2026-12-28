# Brainiac Backend

Backend API for **Brainiac** (Nigeria-focused professional networking and ideas-collaboration platform).

## Stack

- Node.js + TypeScript
- Express
- PostgreSQL + Drizzle ORM
- JWT auth
- Vitest + Supertest

## Setup

```bash
npm install
cp .env.example .env
# update .env values (DATABASE_URL, JWT secrets, etc.)
```

## Run

```bash
npm run dev          # development (tsx watch)
npm run build        # build to dist/
npm start            # run built server
```

## Database

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
```

## Tests

```bash
npm test
```

Note: integration tests require a reachable PostgreSQL instance configured in `.env.test`/environment.

## API

- Base URL: `/api/v1`
- Health: `/health`
- WebSocket: `/ws`

See `API_DOCUMENTATION.md`, `DATABASE_SCHEMA.md`, and `BACKEND_HANDOVER.md` for details.
