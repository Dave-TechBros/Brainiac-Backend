import { and, desc, eq, or } from 'drizzle-orm'
import { db } from '../../db/index.js'
import { connections, users } from '../../db/schema.js'
import { badRequest, forbidden, notFound } from '../../lib/errors.js'
import { id } from '../../lib/ids.js'
import { mapConnection } from '../common/mappers.js'
import { createNotification } from '../notifications/service.js'

function pairWhere(a: string, b: string) {
  return or(and(eq(connections.requesterId, a), eq(connections.recipientId, b)), and(eq(connections.requesterId, b), eq(connections.recipientId, a)))
}

export async function listConnections(userId: string, status?: 'pending'|'accepted'|'rejected'|'blocked') {
  let rows = await db.select().from(connections).where(or(eq(connections.requesterId, userId), eq(connections.recipientId, userId))).orderBy(desc(connections.updatedAt))
  if (status) rows = rows.filter((r) => r.status === status)
  return rows.map(mapConnection)
}

export async function sendConnection(requesterId: string, recipientId: string, message?: string) {
  if (requesterId === recipientId) throw badRequest('You cannot connect with yourself.')
  const [recipient] = await db.select({ id: users.id }).from(users).where(eq(users.id, recipientId)).limit(1)
  if (!recipient) throw notFound('User not found')
  const [existing] = await db.select().from(connections).where(pairWhere(requesterId, recipientId)).limit(1)
  if (existing) {
    if (existing.status === 'blocked') throw forbidden('This connection is not available.')
    if (existing.status === 'pending' || existing.status === 'accepted') throw badRequest('A connection already exists with this person.')
    if (existing.status === 'rejected') {
      const [updated] = await db.update(connections).set({ requesterId, recipientId, status: 'pending', message: message ?? null, updatedAt: new Date() }).where(eq(connections.id, existing.id)).returning()
      const [sender] = await db.select({ fullName: users.fullName }).from(users).where(eq(users.id, requesterId)).limit(1)
      await createNotification({ userId: recipientId, type: 'connection_request', title: `${sender?.fullName ?? 'Someone'} sent you a connection request`, body: message || 'Would like to connect on Brainiac.', actorId: requesterId, link: '/network/requests' })
      return mapConnection(updated)
    }
  }
  const [row] = await db.insert(connections).values({ id: id('cn'), requesterId, recipientId, status: 'pending', message: message ?? null, createdAt: new Date(), updatedAt: new Date() }).returning()
  const [sender] = await db.select({ fullName: users.fullName }).from(users).where(eq(users.id, requesterId)).limit(1)
  await createNotification({ userId: recipientId, type: 'connection_request', title: `${sender?.fullName ?? 'Someone'} sent you a connection request`, body: message || 'Would like to connect on Brainiac.', actorId: requesterId, link: '/network/requests' })
  return mapConnection(row)
}

export async function acceptConnection(connectionId: string, actorId: string) {
  const [row] = await db.select().from(connections).where(eq(connections.id, connectionId)).limit(1)
  if (!row) throw notFound('Connection request not found')
  if (row.recipientId !== actorId) throw forbidden('Only the recipient can accept this request.')
  const [updated] = await db.update(connections).set({ status: 'accepted', updatedAt: new Date() }).where(eq(connections.id, connectionId)).returning()
  const [accepter] = await db.select({ fullName: users.fullName }).from(users).where(eq(users.id, actorId)).limit(1)
  await createNotification({ userId: row.requesterId, type: 'connection_accepted', title: `${accepter?.fullName ?? 'Someone'} accepted your connection request`, body: 'You can now message each other.', actorId, link: `/profile/${actorId}` })
  return mapConnection(updated)
}

export async function rejectConnection(connectionId: string, actorId: string) {
  const [row] = await db.select().from(connections).where(eq(connections.id, connectionId)).limit(1)
  if (!row) throw notFound('Connection request not found')
  if (row.recipientId !== actorId) throw forbidden('Only the recipient can reject this request.')
  const [updated] = await db.update(connections).set({ status: 'rejected', updatedAt: new Date() }).where(eq(connections.id, connectionId)).returning()
  return mapConnection(updated)
}

export async function removeConnection(connectionId: string, actorId: string) {
  const [row] = await db.select().from(connections).where(eq(connections.id, connectionId)).limit(1)
  if (!row) return
  if (row.requesterId !== actorId && row.recipientId !== actorId) throw forbidden('Not allowed')
  await db.delete(connections).where(eq(connections.id, connectionId))
}

export async function blockUser(actorId: string, userId: string) {
  if (actorId === userId) throw badRequest('You cannot block yourself.')
  const [existing] = await db.select().from(connections).where(pairWhere(actorId, userId)).limit(1)
  if (existing) {
    await db.update(connections).set({ status: 'blocked', requesterId: actorId, recipientId: userId, updatedAt: new Date() }).where(eq(connections.id, existing.id))
  } else {
    await db.insert(connections).values({ id: id('cn'), requesterId: actorId, recipientId: userId, status: 'blocked', createdAt: new Date(), updatedAt: new Date() })
  }
}

export async function unblockUser(actorId: string, userId: string) {
  await db.delete(connections).where(and(eq(connections.status, 'blocked'), pairWhere(actorId, userId)))
}

export async function statusWith(actorId: string, userId: string) {
  const [row] = await db.select().from(connections).where(pairWhere(actorId, userId)).limit(1)
  return row ? row.status : null
}
