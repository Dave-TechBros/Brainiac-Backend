import { and, asc, eq, sql } from 'drizzle-orm'
import { db } from '../../db/index.js'
import { comments, ideas, posts, users } from '../../db/schema.js'
import { forbidden, notFound } from '../../lib/errors.js'
import { id } from '../../lib/ids.js'
import { canViewVisibility } from '../common/authz.js'
import { mapComment } from '../common/mappers.js'
import { createNotification } from '../notifications/service.js'

async function assertTargetVisible(targetType: 'post'|'idea', targetId: string, viewerId?: string) {
  if (targetType === 'post') {
    const [row] = await db.select().from(posts).where(eq(posts.id, targetId)).limit(1)
    if (!row) throw notFound('Post not found')
    if (!(await canViewVisibility(viewerId, row.authorId, row.visibility))) throw notFound('Post not found')
    return { ownerId: row.authorId }
  }
  const [row] = await db.select().from(ideas).where(eq(ideas.id, targetId)).limit(1)
  if (!row) throw notFound('Idea not found')
  if (!(await canViewVisibility(viewerId, row.creatorId, row.visibility))) throw notFound('Idea not found')
  return { ownerId: row.creatorId }
}

export async function listComments(targetType: 'post'|'idea', targetId: string, viewerId?: string) {
  await assertTargetVisible(targetType, targetId, viewerId)
  const rows = await db.select().from(comments).where(and(eq(comments.targetType, targetType), eq(comments.targetId, targetId))).orderBy(asc(comments.createdAt))
  return rows.map(mapComment)
}

export async function createComment(targetType: 'post'|'idea', targetId: string, actorId: string, content: string, parentId?: string | null) {
  const target = await assertTargetVisible(targetType, targetId, actorId)
  const [row] = await db.insert(comments).values({ id: id('c'), targetType, targetId, authorId: actorId, content: content.trim(), parentId: parentId ?? null, likes: 0, createdAt: new Date() }).returning()
  if (targetType === 'post') {
    await db.update(posts).set({ updatedAt: new Date() }).where(eq(posts.id, targetId))
    if (target.ownerId !== actorId) {
      const [actor] = await db.select({ fullName: users.fullName }).from(users).where(eq(users.id, actorId)).limit(1)
      await createNotification({ userId: target.ownerId, type: 'comment', title: `${actor?.fullName ?? 'Someone'} commented on your post`, body: content.slice(0, 90), actorId, link: `/posts/${targetId}` })
    }
  }
  return mapComment(row)
}

export async function deleteComment(commentId: string, actorId: string, actorRole: 'member'|'admin') {
  const [row] = await db.select().from(comments).where(eq(comments.id, commentId)).limit(1)
  if (!row) return
  if (row.authorId !== actorId && actorRole !== 'admin') throw forbidden('You can only delete your own comments.')
  await db.delete(comments).where(eq(comments.id, commentId))
}

export async function likeComment(commentId: string) {
  const [row] = await db.select().from(comments).where(eq(comments.id, commentId)).limit(1)
  if (!row) throw notFound('Comment not found')
  const [updated] = await db.update(comments).set({ likes: sql`${comments.likes} + 1` }).where(eq(comments.id, commentId)).returning()
  return mapComment(updated)
}
