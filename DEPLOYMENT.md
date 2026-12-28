# Backend Deployment (Independent)

## Requirements
- Node.js 20+
- PostgreSQL 14+ (managed Postgres recommended)
- Persistent object storage for uploads in production (S3/R2/Supabase Storage). Local disk is dev-only.

## Environment variables
See `.env.example`. Required in production:
- `DATABASE_URL`
- `JWT_SECRET` (long random)
- `CORS_ORIGINS` (include Vercel frontend origin(s))
- `API_BASE_URL` / public URL settings

## Build / run
```bash
npm install
npm run db:migrate
npm run build
npm start
```

## Health check
- `GET /health` => `{ ok: true, ... }`

## CORS for Vercel frontend
Set:
```env
CORS_ORIGINS=https://your-app.vercel.app,https://your-app-preview.vercel.app
```

## Notes
- Run migrations before starting new app version.
- Use HTTPS in production.
- Configure rate limits and secrets via env/host platform.
- WebSocket endpoint: `wss://<backend>/ws?token=<jwt>` (also accepts Bearer header on upgrade).
