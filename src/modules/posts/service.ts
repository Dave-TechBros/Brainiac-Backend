import { and, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm'
import { db } from '../../db/index.js'
import { comments, connections, postMedia, postReactions, postTopics, posts, savedItems, sponsoredCampaigns, users } from '../../db/schema.js'
import { forbidden, notFound } from '../../lib/errors.js'
import { id } from '../../lib/ids.js'
import { parsePagination, paginated } from '../../lib/pagination.js'
import { canViewVisibility, isBlockedEitherWay } from '../common/authz.js'
import { mapPost } from '../common/mappers.js'
import { createNotification } from '../notifications/service.js'

type PostInput = { content: string; topics?: string[]; visibility?: 'public' | 'connections'; media?: Array<{ id: string; url: string; name: string; type: 'image' | 'file' }> }

async function getPostRows(postIds: string[]) {
  if (!postIds.length) return { topics: new Map<string,string[]>(), media: new Map<string, any[]>(), reactions: new Map<string, {like:number;insightful:number;celebrate:number}>(), byUser: new Map<string,string>(), commentCounts: new Map<string,number>(), sponsored: new Map<string, any>() }
  const topicRows = await db.select().from(postTopics).where(inArray(postTopics.postId, postIds))
  const mediaRows = await db.select().from(postMedia).where(inArray(postMedia.postId, postIds))
  const reactionRows = await db.select().from(postReactions).where(inArray(postReactions.postId, postIds))
  const commentRows = await db.select({ targetId: comments.targetId, count: sql<number>`count(*)::int` }).from(comments).where(and(eq(comments.targetType, 'post'), inArray(comments.targetId, postIds))).groupBy(comments.targetId)
  const campaigns = await db.select().from(sponsoredCampaigns).where(and(eq(sponsoredCampaigns.targetType,'post'), eq(sponsoredCampaigns.status,'active'), inArray(sponsoredCampaigns.targetId, postIds)))
  const topics = new Map<string,string[]>()
  for (const r of topicRows) topics.set(r.postId, [...(topics.get(r.postId)||[]), r.topic])
  const media = new Map<string, any[]>()
  for (const r of mediaRows) media.set(r.postId, [...(media.get(r.postId)||[]), { id:r.id, url:r.url, name:r.name, type:r.type }])
  const reactions = new Map<string, {like:number;insightful:number;celebrate:number}>()
  const byUser = new Map<string, string>() // postId:userId -> reaction
  for (const r of reactionRows) {
    const curr = reactions.get(r.postId) || { like:0, insightful:0, celebrate:0 }
    curr[r.reaction]++
    reactions.set(r.postId, curr)
    byUser.set(`${r.postId}:${r.userId}`, r.reaction)
  }
  const commentCounts = new Map<string,number>()
  for (const r of commentRows) commentCounts.set(r.targetId, Number(r.count))
  const sponsored = new Map<string, any>()
  for (const c of campaigns) sponsored.set(c.targetId, { campaignId: c.id, sponsorName: c.sponsorName, label: 'Sponsored' as const })
  return { topics, media, reactions, byUser, commentCounts, sponsored }
}

export async function listPosts(viewerId: string | undefined, filters: any) {
  const { page, pageSize, offset } = parsePagination({ page: filters.page, pageSize: filters.pageSize ?? 10 })
  let rows = await db.select().from(posts).orderBy(desc(posts.createdAt)).limit(200)
  if (filters.authorId) rows = rows.filter((p) => p.authorId === filters.authorId)
  if (filters.q) {
    const needle = String(filters.q).toLowerCase()
    const authorIds = rows.map((p) => p.authorId)
    const authorRows = authorIds.length ? await db.select({ id: users.id, fullName: users.fullName }).from(users).where(inArray(users.id, authorIds)) : []
    const nameById = new Map(authorRows.map((a) => [a.id, a.fullName.toLowerCase()]))
    const topicRows = rows.length ? await db.select().from(postTopics).where(inArray(postTopics.postId, rows.map((r)=>r.id))) : []
    const topicsByPost = new Map<string,string[]>()
    for (const t of topicRows) topicsByPost.set(t.postId, [...(topicsByPost.get(t.postId)||[]), t.topic.toLowerCase()])
    rows = rows.filter((p) => [p.content.toLowerCase(), ...(topicsByPost.get(p.id)||[]), nameById.get(p.authorId)||''].join(' ').includes(needle))
  }
  const visible: typeof rows = []
  for (const row of rows) {
    if (await canViewVisibility(viewerId, row.authorId, row.visibility)) visible.push(row)
  }
  const total = visible.length
  const slice = visible.slice(offset, offset + pageSize)
  const meta = await getPostRows(slice.map((p) => p.id))
  const items = slice.map((row) => mapPost(
    row,
    meta.topics.get(row.id) || [],
    meta.media.get(row.id) || [],
    meta.reactions.get(row.id) || { like:0, insightful:0, celebrate:0 },
    (viewerId ? (meta.byUser.get(`${row.id}:${viewerId}`) as any) : null) || null,
    meta.commentCounts.get(row.id) || 0,
    meta.sponsored.get(row.id),
  ))
  return paginated(items, page, pageSize, total)
}

export async function getPostById(postId: string, viewerId?: string) {
  const [row] = await db.select().from(posts).where(eq(posts.id, postId)).limit(1)
  if (!row) throw notFound('Post not found')
  if (!(await canViewVisibility(viewerId, row.authorId, row.visibility))) throw notFound('Post not found')
  const meta = await getPostRows([row.id])
  return mapPost(row, meta.topics.get(row.id)||[], meta.media.get(row.id)||[], meta.reactions.get(row.id)||{like:0,insightful:0,celebrate:0}, (viewerId ? (meta.byUser.get(`${row.id}:${viewerId}`) as any): null) || null, meta.commentCounts.get(row.id)||0, meta.sponsored.get(row.id))
}

export async function createPost(authorId: string, input: PostInput) {
  const now = new Date()
  const postId = id('p')
  await db.transaction(async (tx) => {
    await tx.insert(posts).values({ id: postId, authorId, content: input.content.trim(), visibility: input.visibility ?? 'public', shareCount: 0, createdAt: now, updatedAt: now })
    const topics = [...new Set((input.topics || []).map((t) => t.trim()).filter(Boolean))].slice(0,5)
    if (topics.length) await tx.insert(postTopics).values(topics.map((topic) => ({ postId, topic })))
    const media = (input.media || []).slice(0,4)
    if (media.length) await tx.insert(postMedia).values(media.map((m) => ({ id: m.id || id('pm'), postId, url: m.url, name: m.name, type: m.type })))
  })
  return getPostById(postId, authorId)
}

export async function updatePost(postId: string, actorId: string, actorRole: 'member'|'admin', patch: Partial<PostInput>) {
  const [row] = await db.select().from(posts).where(eq(posts.id, postId)).limit(1)
  if (!row) throw notFound('Post not found')
  if (row.authorId !== actorId && actorRole !== 'admin') throw forbidden('You can only edit your own posts.')
  await db.transaction(async (tx) => {
    await tx.update(posts).set({
      ...(patch.content !== undefined ? { content: patch.content.trim() } : {}),
      ...(patch.visibility !== undefined ? { visibility: patch.visibility } : {}),
      updatedAt: new Date(),
    }).where(eq(posts.id, postId))
    if (patch.topics) {
      await tx.delete(postTopics).where(eq(postTopics.postId, postId))
      const topics = [...new Set(patch.topics.map((t)=>t.trim()).filter(Boolean))].slice(0,5)
      if (topics.length) await tx.insert(postTopics).values(topics.map((topic)=>({ postId, topic })))
    }
    if (patch.media) {
      await tx.delete(postMedia).where(eq(postMedia.postId, postId))
      if (patch.media.length) await tx.insert(postMedia).values(patch.media.slice(0,4).map((m)=>({ id: m.id || id('pm'), postId, url:m.url, name:m.name, type:m.type })))
    }
  })
  return getPostById(postId, actorId)
}

export async function deletePost(postId: string, actorId: string, actorRole: 'member'|'admin') {
  const [row] = await db.select().from(posts).where(eq(posts.id, postId)).limit(1)
  if (!row) return
  if (row.authorId !== actorId && actorRole !== 'admin') throw forbidden('You can only delete your own posts.')
  await db.delete(posts).where(eq(posts.id, postId))
}

export async function reactToPost(postId: string, actorId: string, reaction: 'like'|'insightful'|'celebrate'|null) {
  const [row] = await db.select().from(posts).where(eq(posts.id, postId)).limit(1)
  if (!row) throw notFound('Post not found')
  if (!(await canViewVisibility(actorId, row.authorId, row.visibility))) throw notFound('Post not found')
  const existing = await db.select().from(postReactions).where(and(eq(postReactions.postId, postId), eq(postReactions.userId, actorId))).limit(1)
  if (!reaction) {
    if (existing.length) await db.delete(postReactions).where(and(eq(postReactions.postId, postId), eq(postReactions.userId, actorId)))
  } else if (existing.length) {
    await db.update(postReactions).set({ reaction, createdAt: new Date() }).where(and(eq(postReactions.postId, postId), eq(postReactions.userId, actorId)))
  } else {
    await db.insert(postReactions).values({ postId, userId: actorId, reaction, createdAt: new Date() })
    if (row.authorId !== actorId) {
      const [actor] = await db.select({ fullName: users.fullName }).from(users).where(eq(users.id, actorId)).limit(1)
      await createNotification({ userId: row.authorId, type: 'reaction', title: `${actor?.fullName ?? 'Someone'} reacted to your post`, body: row.content.slice(0, 90), actorId, link: `/posts/${row.id}` })
    }
  }
  return getPostById(postId, actorId)
}

export async function sharePost(postId: string, actorId: string) {
  const [row] = await db.select().from(posts).where(eq(posts.id, postId)).limit(1)
  if (!row) throw notFound('Post not found')
  if (!(await canViewVisibility(actorId, row.authorId, row.visibility))) throw notFound('Post not found')
  await db.update(posts).set({ shareCount: sql`${posts.shareCount} + 1`, updatedAt: new Date() }).where(eq(posts.id, postId))
  return getPostById(postId, actorId)
}
