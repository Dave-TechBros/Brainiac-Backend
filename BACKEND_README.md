# Brainiac Backend

Production-oriented backend for Brainiac (Nigeria-first professional social network + idea marketplace), built to match the existing frontend contract in `../frontend/API_CONTRACT.md` and `../frontend/src/services/interfaces.ts`.

## Stack
- Node.js + TypeScript + Express
- PostgreSQL + Drizzle ORM
- JWT auth (`Authorization: Bearer <token>`)
- Zod validation
- WebSocket (`/ws`) for realtime notifications/messages (initial)
- Local/S3-ready upload handling (local implemented)

## Project layout
- `src/app.ts` Express app / middleware / route mounting
- `src/server.ts` HTTP + WebSocket startup
- `src/db/schema.ts` Drizzle schema
- `src/db/migrations/*` generated SQL migrations
- `src/db/seed.ts` demo/seed data (matches frontend demo accounts)
- `src/modules/*` domain routes/services
- `tests/*` Vitest + Supertest API tests

## Setup
1. Copy env:
   ```bash
   cp .env.example .env
   ```
2. Start PostgreSQL and create DBs (example local):
   ```bash
   createdb brainiac
   ```
3. Install + migrate:
   ```bash
   npm install
   npm run db:migrate
   npm run dev
   ```

API base: `http://localhost:4000/api/v1`  
Health: `GET /health`

## Frontend integration (separate deployment)
Frontend stays in `../frontend` (Vercel). Backend deploys independently.

Set frontend env:
```env
VITE_USE_MOCK_DATA=false
VITE_API_BASE_URL=https://your-backend.example.com/api/v1
VITE_WS_BASE_URL=wss://your-backend.example.com/ws
```

CORS is env-driven via `CORS_ORIGINS` (comma-separated), include Vercel domain(s).

## Demo accounts (seed)
- `ada@brainiac.ng` / `password123` (member)
- `tokunbo@brainiac.ng` / `password123` (admin)

## Scripts
- `npm run dev` watch server
- `npm run typecheck`
- `npm run build` / `npm start`
- `npm test`
- `npm run db:generate` / `npm run db:migrate` / `npm run db:seed`
