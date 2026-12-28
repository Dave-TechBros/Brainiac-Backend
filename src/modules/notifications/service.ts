import { and, desc, eq } from 'drizzle-orm'
import { db } from '../../db/index.js'
import { notifications } from '../../db/schema.js'
import { id } from '../../lib/ids.js'
import { mapNotification } from '../common/mappers.js'
import { emitToUser } from '../../realtime/ws.js'

export async function createNotification(input: { userId: string; type: 'connection_request'|'connection_accepted'|'comment'|'reaction'|'message'|'idea_saved'|'mention'|'system'; title: string; body: string; actorId?: string; link?: string }) {
  const [row] = await db.insert(notifications).values({
    id: id('n'),
    userId: input.userId,
    type: input.type,
    title: input.title,
    body: input.body,
    actorId: input.actorId ?? null,
    link: input.link ?? null,
    read: false,
    createdAt: new Date(),
  }).returning()
  const mapped = mapNotification(row)
  emitToUser(input.userId, 'notification.created', mapped)
  return mapped
}

export async function listNotifications(userId: string) {
  const rows = await db.select().from(notifications).where(eq(notifications.userId, userId)).orderBy(desc(notifications.createdAt)).limit(200)
  return rows.map(mapNotification)
}

export async function markNotificationRead(userId: string, notificationId: string) {
  await db.update(notifications).set({ read: true }).where(and(eq(notifications.id, notificationId), eq(notifications.userId, userId)))
}

export async function markAllNotificationsRead(userId: string) {
  await db.update(notifications).set({ read: true }).where(eq(notifications.userId, userId))
}
