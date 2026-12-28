# Backend Handover

## What was built
Backend in `/backend` (separate from `/frontend`) implementing Brainiac's frontend contract (13 service domains) over REST + PostgreSQL.

## Implemented modules
- Auth: signup/login/logout/me/password-reset (neutral response), email verification token flow (internal/logged in non-prod)
- Users: list/get/search/suggested/profile patch/settings patch
- Posts: list/get/create/update/delete/react/share (visibility-aware)
- Ideas: list/get/recommended/create/update/delete/view/status (filters/sort/pagination)
- Comments: list/create/delete/like for posts/ideas
- Connections: list/send/accept/reject/remove/block/unblock/status
- Messaging: conversations list/get/start/send/mark-read (participant + block checks)
- Notifications: list/mark read/mark all read
- Saved: list/save/unsave/check
- Reports: create + admin list/update status
- Sponsored: admin list/create/update status (active campaigns attached to post/idea payloads)
- Projects: list/create/update/delete (owner/collaborator scoped)
- Search: global users/posts/ideas/topics (visibility-aware)
- Uploads: authenticated multipart upload endpoint (local storage)
- Admin: stats endpoint
- WebSocket: `/ws` authenticated connection + server emit helper (foundation)

## Contract parity notes
- Response shapes follow frontend `src/types/index.ts`.
- Error shape: `{ code, message, fieldErrors? }`.
- Pagination: `{ items, page, pageSize, total, hasMore }`.
- Query param omission/arrays handled frontend-side; backend accepts standard query params.
- `POST /auth/password-reset` returns neutral message.
- Admin-only enforced server-side.

## Known gaps / next hardening pass
- Add refresh-token/session revocation table (currently stateless JWT).
- Add full email provider integration (password reset / verification delivery).
- Add S3/R2 upload provider implementation (local implemented now).
- Expand WS events to full contract (`message.created/read`, notification/connection/comment/reaction) and publish on mutations.
- Add more integration/security tests (blocked-user visibility, connections/message permissions, uploads limits, rate-limit/authz matrix).
- Add OpenAPI spec file and fuller admin moderation endpoints (content takedown/audit log).

## Integration checklist for frontend
1. Set frontend `.env`: `VITE_USE_MOCK_DATA=false`, `VITE_API_BASE_URL=<backend>/api/v1`, `VITE_WS_BASE_URL=<backend>/ws`.
2. Keep frontend service contracts unchanged (already aligned).
3. Verify login/signup/me, posts, ideas, comments, connections, messages, notifications, saved, search, admin.
4. Confirm CORS includes deployed Vercel origin.

## Files to know
- `src/app.ts` route mounting/middleware
- `src/db/schema.ts` schema
- `src/modules/*` domain logic
- `API_CONTRACT.md` in frontend remains source contract
