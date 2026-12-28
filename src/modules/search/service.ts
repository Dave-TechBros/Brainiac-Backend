import { and, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm'
import { db } from '../../db/index.js'
import { ideaAttachments, ideaCollaborationTypes, ideaSkills, ideas, postMedia, postReactions, postTopics, posts, savedItems, sponsoredCampaigns, users } from '../../db/schema.js'
import { canViewVisibility } from '../common/authz.js'
import { mapIdea, mapPost } from '../common/mappers.js'
import { getUserById } from '../users/service.js'

const TRENDING_TOPICS = ['Nigerian Startups','Fintech','Agritech','Remote Work','Small Business','Funding in Africa','Product Design','Solar Energy','Creator Economy','Public Policy']

export async function globalSearch(viewerId: string, q: string) {
  const needle = q.trim()
  if (!needle) return { users: [], posts: [], ideas: [], topics: [] }
  const pattern = `%${needle}%`

  const userRows = await db.select().from(users).where(or(ilike(users.fullName, pattern), ilike(users.headline, pattern), ilike(users.city, pattern), ilike(users.state, pattern), ilike(users.profession, pattern))).limit(10)
  const usersResult = []
  for (const row of userRows) {
    usersResult.push(await getUserById(row.id, viewerId))
  }

  const postRows = await db.select().from(posts).where(ilike(posts.content, pattern)).orderBy(desc(posts.createdAt)).limit(20)
  const postIds = postRows.map((p) => p.id)
  const topicRows = postIds.length ? await db.select().from(postTopics).where(inArray(postTopics.postId, postIds)) : []
  const mediaRows = postIds.length ? await db.select().from(postMedia).where(inArray(postMedia.postId, postIds)) : []
  const reactionRows = postIds.length ? await db.select().from(postReactions).where(inArray(postReactions.postId, postIds)) : []
  const { comments } = await import('../../db/schema.js')
  const commentRows = postIds.length ? await db.select({ targetId: comments.targetId, count: sql<number>`count(*)::int` }).from(comments).where(and(eq(comments.targetType,'post'), inArray(comments.targetId, postIds))).groupBy(comments.targetId) : []
  const campaigns = postIds.length ? await db.select().from(sponsoredCampaigns).where(and(eq(sponsoredCampaigns.targetType,'post'), eq(sponsoredCampaigns.status,'active'), inArray(sponsoredCampaigns.targetId, postIds))) : []
  const topicsByPost = new Map<string,string[]>(); for (const t of topicRows) topicsByPost.set(t.postId, [...(topicsByPost.get(t.postId)||[]), t.topic])
  const mediaByPost = new Map<string,any[]>(); for (const m of mediaRows) mediaByPost.set(m.postId, [...(mediaByPost.get(m.postId)||[]), { id:m.id, url:m.url, name:m.name, type:m.type }])
  const reactionsByPost = new Map<string,{like:number;insightful:number;celebrate:number}>(); const my = new Map<string,string>()
  for (const r of reactionRows) { const curr = reactionsByPost.get(r.postId)||{like:0,insightful:0,celebrate:0}; curr[r.reaction]++; reactionsByPost.set(r.postId,curr); my.set(`${r.postId}:${r.userId}`, r.reaction) }
  const commentCount = new Map<string,number>(); for (const c of commentRows as any[]) commentCount.set(c.targetId, Number(c.count))
  const sponsoredByPost = new Map<string,any>(); for (const c of campaigns) sponsoredByPost.set(c.targetId, { campaignId:c.id, sponsorName:c.sponsorName, label:'Sponsored' as const })

  const postsResult = []
  for (const row of postRows) {
    if (!(await canViewVisibility(viewerId, row.authorId, row.visibility))) continue
    postsResult.push(mapPost(row, topicsByPost.get(row.id)||[], mediaByPost.get(row.id)||[], reactionsByPost.get(row.id)||{like:0,insightful:0,celebrate:0}, (my.get(`${row.id}:${viewerId}`) as any)||null, commentCount.get(row.id)||0, sponsoredByPost.get(row.id)))
    if (postsResult.length >= 5) break
  }

  const ideaRows = await db.select().from(ideas).where(or(ilike(ideas.title, pattern), ilike(ideas.description, pattern), ilike(ideas.category, pattern), ilike(ideas.industry, pattern))).orderBy(desc(ideas.createdAt)).limit(20)
  const ideaIds = ideaRows.map((i)=>i.id)
  const skillRows = ideaIds.length ? await db.select().from(ideaSkills).where(inArray(ideaSkills.ideaId, ideaIds)) : []
  const collabRows = ideaIds.length ? await db.select().from(ideaCollaborationTypes).where(inArray(ideaCollaborationTypes.ideaId, ideaIds)) : []
  const attachRows = ideaIds.length ? await db.select().from(ideaAttachments).where(inArray(ideaAttachments.ideaId, ideaIds)) : []
  const saveRows = ideaIds.length ? await db.select({ targetId: savedItems.targetId, count: sql<number>`count(*)::int` }).from(savedItems).where(and(eq(savedItems.targetType,'idea'), inArray(savedItems.targetId, ideaIds))).groupBy(savedItems.targetId) : []
  const ideaCampaigns = ideaIds.length ? await db.select().from(sponsoredCampaigns).where(and(eq(sponsoredCampaigns.targetType,'idea'), eq(sponsoredCampaigns.status,'active'), inArray(sponsoredCampaigns.targetId, ideaIds))) : []
  const skills = new Map<string,string[]>(); for(const r of skillRows) skills.set(r.ideaId,[...(skills.get(r.ideaId)||[]), r.skill])
  const collabs = new Map<string,string[]>(); for(const r of collabRows) collabs.set(r.ideaId,[...(collabs.get(r.ideaId)||[]), r.collaborationType])
  const attachments = new Map<string,any[]>(); for(const r of attachRows) attachments.set(r.ideaId,[...(attachments.get(r.ideaId)||[]), {id:r.id,url:r.url,name:r.name,type:r.type}])
  const saves = new Map<string,number>(); for(const r of saveRows) saves.set(r.targetId, Number(r.count))
  const sponsoredByIdea = new Map<string,any>(); for(const c of ideaCampaigns) sponsoredByIdea.set(c.targetId,{campaignId:c.id,sponsorName:c.sponsorName,label:'Sponsored' as const})
  const ideasResult = []
  for (const row of ideaRows) {
    if (!(await canViewVisibility(viewerId, row.creatorId, row.visibility))) continue
    ideasResult.push(mapIdea(row, skills.get(row.id)||[], collabs.get(row.id)||[], attachments.get(row.id)||[], saves.get(row.id)||0, sponsoredByIdea.get(row.id)))
    if (ideasResult.length >= 5) break
  }

  const topics = TRENDING_TOPICS.filter((t) => t.toLowerCase().includes(needle.toLowerCase()))
  return { users: usersResult.slice(0,5), posts: postsResult, ideas: ideasResult, topics }
}
