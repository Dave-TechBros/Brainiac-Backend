# API Documentation (Summary)

Base URL: `/api/v1`  
Auth: `Authorization: Bearer <jwt>` for protected endpoints.  
Errors: `{ "code": string, "message": string, "fieldErrors"?: Record<string,string> }`

## Auth
- `POST /auth/login` `{email,password}` -> `AuthSession`
- `POST /auth/signup` `{fullName,email,password,headline,city,state}` -> `AuthSession`
- `POST /auth/logout` -> `204`
- `GET /auth/me` -> `User`
- `POST /auth/password-reset` `{email}` -> `{message}`
- `POST /auth/verify-email` `{token}` -> `{message}` (supporting endpoint)

## Users
- `GET /users` / `GET /users?q=`
- `GET /users/suggested?limit=`
- `GET /users/:id`
- `PATCH /users/:id` (owner/admin)
- `PATCH /users/:id/settings` (owner/admin)

## Posts
- `GET /posts?q&authorId&page&pageSize` -> `Paginated<Post>`
- `GET /posts/:id`
- `POST /posts`
- `PATCH /posts/:id`
- `DELETE /posts/:id`
- `PUT /posts/:id/reactions` `{reaction:null|'like'|'insightful'|'celebrate'}`
- `POST /posts/:id/share`

## Ideas
- `GET /ideas` (filters: q,category,industry,location,stage,collaborationType,sort,page,pageSize)
- `GET /ideas/recommended?limit=`
- `GET /ideas/:id`
- `POST /ideas`
- `PATCH /ideas/:id`
- `DELETE /ideas/:id`
- `POST /ideas/:id/view` (204)
- `PATCH /ideas/:id/status` `{status}`

## Comments
- `GET/POST /posts/:id/comments`
- `GET/POST /ideas/:id/comments`
- `DELETE /comments/:id`
- `POST /comments/:id/like`

## Connections
- `GET /connections?status=`
- `POST /connections` `{recipientId,message?}`
- `POST /connections/:id/accept`
- `POST /connections/:id/reject`
- `DELETE /connections/:id`
- `POST /users/:userId/block`
- `POST /users/:userId/unblock`
- `GET /connections/status/:userId` -> status or `null`

## Messaging
- `GET /conversations`
- `GET /conversations/:id` -> `{conversation,messages}`
- `POST /conversations` `{recipientId,ideaId?,body?}`
- `POST /conversations/:id/messages` `{body,attachments?}`
- `POST /messages` `{conversationId?,recipientId?,ideaId?,body,attachments?}`
- `POST /conversations/:id/read` -> 204

## Notifications / Saved / Reports / Sponsored / Projects / Search / Uploads
- Notifications: `GET /notifications`, `POST /notifications/:id/read`, `POST /notifications/read-all`
- Saved: `GET /saved`, `POST /saved`, `DELETE /saved/:targetType/:targetId`, `GET /saved/check?targetType=&targetId=`
- Reports: `POST /reports`; admin `GET /admin/reports`, `PATCH /admin/reports/:id`
- Sponsored (admin): `GET/POST /admin/sponsored`, `PATCH /admin/sponsored/:id`
- Projects: `GET/POST /projects`, `PATCH/DELETE /projects/:id`
- Search: `GET /search?q=`
- Uploads: `POST /uploads` multipart field `file` -> `{id,url,name,type,size,mimeType}`
- Admin stats: `GET /admin/stats`

## WebSocket
- `GET ws(s)://<host>/ws?token=<jwt>`
- Server currently emits `connected`; mutation-event publishing is the next pass.
