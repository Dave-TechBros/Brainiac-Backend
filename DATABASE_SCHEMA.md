# Database Schema (Summary)

PostgreSQL schema managed by Drizzle (`src/db/schema.ts`, migrations in `src/db/migrations`).

## Core tables
- `users` (profile/auth fields, role/status, timestamps) + unique lower(email)
- `user_settings` (1:1)
- `user_skills`, `user_industries`, `user_experience`, `user_education`
- `posts`, `post_topics`, `post_media`, `post_reactions`
- `ideas`, `idea_skills`, `idea_collaboration_types`, `idea_attachments`
- `comments` (post/idea target)
- `connections` (requester/recipient/status/message)
- `conversations`, `conversation_participants`, `messages`, `message_attachments`, `message_reads`
- `notifications`
- `saved_items` (unique per user+target)
- `reports`
- `sponsored_campaigns`
- `projects`, `project_collaborators`
- `password_reset_tokens`, `email_verification_tokens`

## Important constraints/indexes
- Unique email (`lower(email)`)
- Unique saved item per user/target/type
- FK cascades for dependent records (posts/comments/messages/etc.)
- Indexes on common filters/lookups (post/idea created/author/category/stage, comments target, conversation participants/messages, notifications user, saved user, reports status)

## Notes
- IDs are text (prefixed) to match frontend-visible opaque IDs.
- Timestamps are `timestamptz`.
- Funding uses integer Naira amount + currency.
