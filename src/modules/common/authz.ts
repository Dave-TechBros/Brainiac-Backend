import { and, eq, or } from 'drizzle-orm'
import { db } from '../../db/index.js'
import { connections } from '../../db/schema.js'
import { forbidden, notFound } from '../../lib/errors.js'

export async function isBlockedEitherWay(userA: string, userB: string) {
  const [row] = await db.select({ id: connections.id }).from(connections).where(
    and(
      eq(connections.status, 'blocked'),
      or(
        and(eq(connections.requesterId, userA), eq(connections.recipientId, userB)),
        and(eq(connections.requesterId, userB), eq(connections.recipientId, userA)),
      ),
    ),
  ).limit(1)
  return Boolean(row)
}

export async function areConnected(userA: string, userB: string) {
  const [row] = await db.select({ id: connections.id }).from(connections).where(
    and(
      eq(connections.status, 'accepted'),
      or(
        and(eq(connections.requesterId, userA), eq(connections.recipientId, userB)),
        and(eq(connections.requesterId, userB), eq(connections.recipientId, userA)),
      ),
    ),
  ).limit(1)
  return Boolean(row)
}

export async function canViewVisibility(viewerId: string | undefined, ownerId: string, visibility: 'public' | 'connections') {
  if (visibility === 'public') return !(viewerId && await isBlockedEitherWay(viewerId, ownerId))
  if (!viewerId) return false
  if (viewerId === ownerId) return true
  if (await isBlockedEitherWay(viewerId, ownerId)) return false
  return areConnected(viewerId, ownerId)
}

export function assertOwnerOrAdmin(actorId: string, actorRole: 'member' | 'admin', ownerId: string, message: string) {
  if (actorId !== ownerId && actorRole !== 'admin') throw forbidden(message)
}

export function ensureFound<T>(value: T | undefined | null, message = 'Resource not found'): T {
  if (!value) throw notFound(message)
  return value
}
