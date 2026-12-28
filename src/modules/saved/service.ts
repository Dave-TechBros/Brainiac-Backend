import { and, desc, eq } from 'drizzle-orm'
import { db } from '../../db/index.js'
import { ideas, savedItems } from '../../db/schema.js'
import { notFound } from '../../lib/errors.js'
import { id } from '../../lib/ids.js'
import { mapSaved } from '../common/mappers.js'
import { createNotification } from '../notifications/service.js'
import { users } from '../../db/schema.js'

export async function listSaved(userId: string) {
  const rows = await db.select().from(savedItems).where(eq(savedItems.userId, userId)).orderBy(desc(savedItems.createdAt))
  return rows.map(mapSaved)
}

export async function saveItem(userId: string, targetType: 'post'|'idea', targetId: string) {
  const [existing] = await db.select().from(savedItems).where(and(eq(savedItems.userId, userId), eq(savedItems.targetType, targetType), eq(savedItems.targetId, targetId))).limit(1)
  if (existing) return mapSaved(existing)
  const [row] = await db.insert(savedItems).values({ id: id('s'), userId, targetType, targetId, createdAt: new Date() }).returning()
  if (targetType === 'idea') {
    const [idea] = await db.select().from(ideas).where(eq(ideas.id, targetId)).limit(1)
    if (idea && idea.creatorId !== userId) {
      const [actor] = await db.select({ fullName: users.fullName }).from(users).where(eq(users.id, userId)).limit(1)
      await createNotification({ userId: idea.creatorId, type: 'idea_saved', title: 'Someone saved your idea', body: idea.title, actorId: userId, link: `/ideas/${idea.id}` })
    }
  }
  return mapSaved(row)
}

export async function unsaveItem(userId: string, targetType: 'post'|'idea', targetId: string) {
  await db.delete(savedItems).where(and(eq(savedItems.userId, userId), eq(savedItems.targetType, targetType), eq(savedItems.targetId, targetId)))
}

export async function isSaved(userId: string, targetType: 'post'|'idea', targetId: string) {
  const [row] = await db.select({ id: savedItems.id }).from(savedItems).where(and(eq(savedItems.userId, userId), eq(savedItems.targetType, targetType), eq(savedItems.targetId, targetId))).limit(1)
  return Boolean(row)
}
