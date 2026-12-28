import { and, asc, desc, eq, inArray } from 'drizzle-orm'
import { db } from '../../db/index.js'
import { conversationParticipants, conversations, messageAttachments, messageReads, messages, users } from '../../db/schema.js'
import { badRequest, forbidden, notFound } from '../../lib/errors.js'
import { id } from '../../lib/ids.js'
import { isBlockedEitherWay } from '../common/authz.js'
import { mapConversation, mapMessage } from '../common/mappers.js'
import { createNotification } from '../notifications/service.js'
import { emitToUser } from '../../realtime/ws.js'

async function ensureParticipant(conversationId: string, userId: string) {
  const [row] = await db.select().from(conversationParticipants).where(and(eq(conversationParticipants.conversationId, conversationId), eq(conversationParticipants.userId, userId))).limit(1)
  if (!row) throw forbidden('You do not have access to this conversation.')
}

async function getConversationParticipantIds(conversationId: string) {
  const rows = await db.select({ userId: conversationParticipants.userId }).from(conversationParticipants).where(eq(conversationParticipants.conversationId, conversationId))
  return rows.map((r) => r.userId)
}

async function getLastMessage(conversationId: string, viewerId: string) {
  const [row] = await db.select().from(messages).where(eq(messages.conversationId, conversationId)).orderBy(desc(messages.createdAt)).limit(1)
  if (!row) return undefined
  const attachments = await db.select().from(messageAttachments).where(eq(messageAttachments.messageId, row.id))
  let readAt: Date | null = null
  if (row.senderId === viewerId) {
    // read if any other participant has read
    const reads = await db.select().from(messageReads).where(eq(messageReads.messageId, row.id))
    readAt = reads.find((r) => r.userId !== viewerId)?.readAt ?? null
  } else {
    const [read] = await db.select().from(messageReads).where(and(eq(messageReads.messageId, row.id), eq(messageReads.userId, viewerId))).limit(1)
    readAt = read?.readAt ?? null
  }
  return mapMessage(row, attachments.map(a => ({ id:a.id, url:a.url, name:a.name, type:a.type })), readAt)
}

export async function listConversations(userId: string) {
  const participantRows = await db.select({ conversationId: conversationParticipants.conversationId }).from(conversationParticipants).where(eq(conversationParticipants.userId, userId))
  const ids = participantRows.map((r) => r.conversationId)
  if (!ids.length) return []
  const rows = await db.select().from(conversations).where(inArray(conversations.id, ids)).orderBy(desc(conversations.updatedAt))
  const result = []
  for (const row of rows) {
    const participantIds = await getConversationParticipantIds(row.id)
    const lastMessage = await getLastMessage(row.id, userId)
    result.push(mapConversation(row, participantIds, lastMessage))
  }
  return result
}

export async function getConversation(conversationId: string, userId: string) {
  await ensureParticipant(conversationId, userId)
  const [row] = await db.select().from(conversations).where(eq(conversations.id, conversationId)).limit(1)
  if (!row) throw notFound('Conversation not found')
  const participantIds = await getConversationParticipantIds(conversationId)
  const msgRows = await db.select().from(messages).where(eq(messages.conversationId, conversationId)).orderBy(asc(messages.createdAt))
  const msgIds = msgRows.map((m) => m.id)
  const attachmentRows = msgIds.length ? await db.select().from(messageAttachments).where(inArray(messageAttachments.messageId, msgIds)) : []
  const readRows = msgIds.length ? await db.select().from(messageReads).where(inArray(messageReads.messageId, msgIds)) : []
  const attachmentsByMsg = new Map<string, any[]>()
  for (const a of attachmentRows) attachmentsByMsg.set(a.messageId, [...(attachmentsByMsg.get(a.messageId)||[]), { id:a.id, url:a.url, name:a.name, type:a.type }])
  const readsByMsg = new Map<string, Date[]>()
  for (const r of readRows) readsByMsg.set(r.messageId, [...(readsByMsg.get(r.messageId)||[]), r.readAt])
  const mappedMessages = msgRows.map((m) => {
    // For sender, readAt means other participant read; for receiver, their own read.
    let readAt: Date | null = null
    if (m.senderId === userId) {
      const otherReads = readRows.filter((r) => r.messageId === m.id && r.userId !== userId)
      readAt = otherReads[0]?.readAt ?? null
    } else {
      const own = readRows.find((r) => r.messageId === m.id && r.userId === userId)
      readAt = own?.readAt ?? null
    }
    return mapMessage(m, attachmentsByMsg.get(m.id) || [], readAt)
  })
  const lastMessage = mappedMessages[mappedMessages.length - 1]
  return { conversation: mapConversation(row, participantIds, lastMessage), messages: mappedMessages }
}


async function getOrCreateConversation(actorId: string, recipientId: string, ideaId?: string) {
  const myConvs = await db.select({ conversationId: conversationParticipants.conversationId }).from(conversationParticipants).where(eq(conversationParticipants.userId, actorId))
  const myIds = myConvs.map((r) => r.conversationId)
  if (myIds.length) {
    const shared = await db.select({ conversationId: conversationParticipants.conversationId }).from(conversationParticipants)
      .where(and(eq(conversationParticipants.userId, recipientId), inArray(conversationParticipants.conversationId, myIds)))
    for (const row of shared) {
      const [conv] = await db.select().from(conversations).where(eq(conversations.id, row.conversationId)).limit(1)
      if (!conv) continue
      if ((ideaId || null) === (conv.ideaId || null)) return conv.id
    }
  }
  const convId = id('conv')
  const now = new Date()
  await db.transaction(async (tx) => {
    await tx.insert(conversations).values({ id: convId, ideaId: ideaId ?? null, createdAt: now, updatedAt: now })
    await tx.insert(conversationParticipants).values([
      { conversationId: convId, userId: actorId, joinedAt: now },
      { conversationId: convId, userId: recipientId, joinedAt: now },
    ])
  })
  return convId
}
export async function startConversation(actorId: string, recipientId: string, ideaId?: string, body?: string) {
  if (actorId === recipientId) throw badRequest('You cannot message yourself.')
  if (await isBlockedEitherWay(actorId, recipientId)) throw forbidden('Messaging is not available between these users.')
  const convId = await getOrCreateConversation(actorId, recipientId, ideaId)
  if (body?.trim()) await sendMessage(actorId, { conversationId: convId, body: body.trim() })
  const detail = await getConversation(convId, actorId)
  return detail.conversation
}

export async function sendMessage(actorId: string, input: { conversationId?: string; recipientId?: string; ideaId?: string; body: string; attachments?: Array<{ id:string; url:string; name:string; type:'image'|'file' }> }) {
  let conversationId = input.conversationId
  if (!conversationId) {
    if (!input.recipientId) throw badRequest('recipientId or conversationId is required')
    if (actorId === input.recipientId) throw badRequest('You cannot message yourself.')
    if (await isBlockedEitherWay(actorId, input.recipientId)) throw forbidden('Messaging is not available between these users.')
    conversationId = await getOrCreateConversation(actorId, input.recipientId, input.ideaId)
  }
  await ensureParticipant(conversationId, actorId)
  const [conv] = await db.select().from(conversations).where(eq(conversations.id, conversationId)).limit(1)
  if (!conv) throw notFound('Conversation not found')
  const participantIds = await getConversationParticipantIds(conversationId)
  const otherId = participantIds.find((p) => p !== actorId)
  if (otherId && await isBlockedEitherWay(actorId, otherId)) throw forbidden('Messaging is not available for this user.')

  const now = new Date()
  const messageId = id('m')
  const [row] = await db.insert(messages).values({ id: messageId, conversationId, senderId: actorId, body: input.body.trim(), createdAt: now }).returning()
  if (input.attachments?.length) {
    await db.insert(messageAttachments).values(input.attachments.map((a) => ({ id: a.id || id('ma'), messageId, url: a.url, name: a.name, type: a.type })))
  }
  await db.update(conversations).set({ updatedAt: now }).where(eq(conversations.id, conversationId))

  if (otherId) {
    const [sender] = await db.select({ fullName: users.fullName }).from(users).where(eq(users.id, actorId)).limit(1)
    await createNotification({ userId: otherId, type: 'message', title: `New message from ${sender?.fullName ?? 'a member'}`, body: input.body.slice(0, 100), actorId, link: `/messages/${conversationId}` })
  }
  const attachments = input.attachments?.map(a => ({ id: a.id || '', url: a.url, name: a.name, type: a.type })) || []
  const mapped = mapMessage(row, attachments, null)
  if (otherId) emitToUser(otherId, 'message.created', { ...mapped, conversationId })
  emitToUser(actorId, 'message.created', { ...mapped, conversationId })
  return mapped
}

export async function markConversationRead(conversationId: string, userId: string) {
  await ensureParticipant(conversationId, userId)
  const msgRows = await db.select({ id: messages.id, senderId: messages.senderId }).from(messages).where(eq(messages.conversationId, conversationId))
  const toMark = msgRows.filter((m) => m.senderId !== userId)
  for (const m of toMark) {
    await db.insert(messageReads).values({ messageId: m.id, userId, readAt: new Date() }).onConflictDoNothing()
  }
}
