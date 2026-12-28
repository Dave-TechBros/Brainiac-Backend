import { and, desc, eq, inArray, sql } from 'drizzle-orm'
import { db } from '../../db/index.js'
import { ideaAttachments, ideaCollaborationTypes, ideaSkills, ideas, savedItems, sponsoredCampaigns, users } from '../../db/schema.js'
import { forbidden, notFound } from '../../lib/errors.js'
import { id } from '../../lib/ids.js'
import { parsePagination, paginated } from '../../lib/pagination.js'
import { canViewVisibility } from '../common/authz.js'
import { mapIdea } from '../common/mappers.js'

type IdeaInput = {
  title: string; description: string; problem: string; solution: string; category: string; industry: string; targetAudience: string;
  stage: 'concept'|'prototype'|'mvp'|'launched'|'scaling'; requiredSkills: string[]; collaborationTypes: Array<'co-founder'|'investor'|'developer'|'designer'|'mentor'|'strategic-partner'|'distribution'>;
  location: { city: string; state: string; country: string } | null; remoteFriendly: boolean; attachments?: Array<{ id:string; url:string; name:string; type:'image'|'file' }>; visibility: 'public'|'connections'; fundingNeeded: { amount:number; currency:'NGN' } | null;
}

async function ideaMeta(ideaIds: string[]) {
  if (!ideaIds.length) return { skills: new Map<string,string[]>(), collabs: new Map<string,string[]>(), attachments: new Map<string,any[]>(), saves: new Map<string,number>(), sponsored: new Map<string,any>() }
  const skillRows = await db.select().from(ideaSkills).where(inArray(ideaSkills.ideaId, ideaIds))
  const collabRows = await db.select().from(ideaCollaborationTypes).where(inArray(ideaCollaborationTypes.ideaId, ideaIds))
  const attachRows = await db.select().from(ideaAttachments).where(inArray(ideaAttachments.ideaId, ideaIds))
  const saveRows = await db.select({ targetId: savedItems.targetId, count: sql<number>`count(*)::int` }).from(savedItems).where(and(eq(savedItems.targetType,'idea'), inArray(savedItems.targetId, ideaIds))).groupBy(savedItems.targetId)
  const campaigns = await db.select().from(sponsoredCampaigns).where(and(eq(sponsoredCampaigns.targetType,'idea'), eq(sponsoredCampaigns.status,'active'), inArray(sponsoredCampaigns.targetId, ideaIds)))
  const skills = new Map<string,string[]>(); for (const r of skillRows) skills.set(r.ideaId, [...(skills.get(r.ideaId)||[]), r.skill])
  const collabs = new Map<string,string[]>(); for (const r of collabRows) collabs.set(r.ideaId, [...(collabs.get(r.ideaId)||[]), r.collaborationType])
  const attachments = new Map<string,any[]>(); for (const r of attachRows) attachments.set(r.ideaId, [...(attachments.get(r.ideaId)||[]), { id:r.id, url:r.url, name:r.name, type:r.type }])
  const saves = new Map<string,number>(); for (const r of saveRows) saves.set(r.targetId, Number(r.count))
  const sponsored = new Map<string,any>(); for (const c of campaigns) sponsored.set(c.targetId, { campaignId:c.id, sponsorName:c.sponsorName, label:'Sponsored' as const })
  return { skills, collabs, attachments, saves, sponsored }
}

function scoreIdea(idea: any, viewer: any, metaSkills: string[]) {
  if (!viewer) return (metaSkills.length * 0) + idea.views / 40
  const overlap = metaSkills.filter((s) => viewer.skills.includes(s)).length
  const industryMatch = viewer.industries.includes(idea.industry) ? 5 : 0
  return overlap * 8 + industryMatch + idea.views / 40
}

async function viewerProfile(userId?: string) {
  if (!userId) return null
  const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1)
  if (!u) return null
  const { userSkills, userIndustries } = await import('../../db/schema.js')
  const skills = (await db.select({ skill: userSkills.skill }).from(userSkills).where(eq(userSkills.userId, userId))).map((r) => r.skill)
  const industries = (await db.select({ industry: userIndustries.industry }).from(userIndustries).where(eq(userIndustries.userId, userId))).map((r) => r.industry)
  return { ...u, skills, industries }
}

export async function listIdeas(viewerId: string | undefined, filters: any) {
  const { page, pageSize, offset } = parsePagination({ page: filters.page, pageSize: filters.pageSize ?? 12 })
  let rows = await db.select().from(ideas).orderBy(desc(ideas.createdAt)).limit(300)
  if (filters.category) rows = rows.filter((i) => i.category === filters.category)
  if (filters.industry) rows = rows.filter((i) => String(i.industry).toLowerCase() === String(filters.industry).toLowerCase())
  if (filters.stage) rows = rows.filter((i) => i.stage === filters.stage)
  if (filters.location) {
    const loc = String(filters.location).toLowerCase()
    rows = rows.filter((i) => i.remoteFriendly || [i.locationCity||'', i.locationState||''].some((v) => v.toLowerCase().includes(loc)))
  }
  const metaAll = await ideaMeta(rows.map(r=>r.id))
  if (filters.collaborationType) rows = rows.filter((i) => (metaAll.collabs.get(i.id) || []).includes(filters.collaborationType))
  if (filters.q) {
    const needle = String(filters.q).toLowerCase()
    rows = rows.filter((i) => [i.title,i.description,i.problem,i.solution,i.category,i.industry,i.targetAudience,...(metaAll.skills.get(i.id)||[])].join(' ').toLowerCase().includes(needle))
  }
  const visible = []
  for (const row of rows) if (await canViewVisibility(viewerId, row.creatorId, row.visibility)) visible.push(row)
  const viewer = await viewerProfile(viewerId)
  const sorted = [...visible].sort((a,b) => {
    switch (filters.sort) {
      case 'recent': return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      case 'most_saved': return (metaAll.saves.get(b.id)||0) - (metaAll.saves.get(a.id)||0)
      case 'most_viewed': return b.views - a.views
      default: return (scoreIdea(b, viewer, metaAll.skills.get(b.id)||[]) + (metaAll.saves.get(b.id)||0)) - (scoreIdea(a, viewer, metaAll.skills.get(a.id)||[]) + (metaAll.saves.get(a.id)||0))
    }
  })
  const total = sorted.length
  const slice = sorted.slice(offset, offset + pageSize)
  const meta = await ideaMeta(slice.map(r=>r.id))
  return paginated(slice.map((row)=>mapIdea(row, meta.skills.get(row.id)||[], meta.collabs.get(row.id)||[], meta.attachments.get(row.id)||[], meta.saves.get(row.id)||0, meta.sponsored.get(row.id))), page, pageSize, total)
}

export async function getIdeaById(ideaId: string, viewerId?: string) {
  const [row] = await db.select().from(ideas).where(eq(ideas.id, ideaId)).limit(1)
  if (!row) throw notFound('Idea not found')
  if (!(await canViewVisibility(viewerId, row.creatorId, row.visibility))) throw notFound('Idea not found')
  const meta = await ideaMeta([row.id])
  return mapIdea(row, meta.skills.get(row.id)||[], meta.collabs.get(row.id)||[], meta.attachments.get(row.id)||[], meta.saves.get(row.id)||0, meta.sponsored.get(row.id))
}

export async function recommendedIdeas(viewerId: string | undefined, limit=3) {
  const res = await listIdeas(viewerId, { sort: 'recommended', page: 1, pageSize: limit })
  return res.items
}

export async function createIdea(creatorId: string, input: IdeaInput) {
  const now = new Date(); const ideaId = id('i')
  await db.transaction(async (tx) => {
    await tx.insert(ideas).values({
      id: ideaId, creatorId, title: input.title.trim(), description: input.description.trim(), problem: input.problem.trim(), solution: input.solution.trim(),
      category: input.category, industry: input.industry.trim(), targetAudience: input.targetAudience.trim(), stage: input.stage,
      locationCity: input.location?.city ?? null, locationState: input.location?.state ?? null, locationCountry: input.location?.country ?? null,
      remoteFriendly: input.remoteFriendly, visibility: input.visibility, fundingAmount: input.fundingNeeded?.amount ?? null, fundingCurrency: input.fundingNeeded?.currency ?? null,
      status: 'open', views: 0, createdAt: now, updatedAt: now,
    })
    if (input.requiredSkills.length) await tx.insert(ideaSkills).values([...new Set(input.requiredSkills.map(s=>s.trim()).filter(Boolean))].map(skill => ({ ideaId, skill })))
    if (input.collaborationTypes.length) await tx.insert(ideaCollaborationTypes).values([...new Set(input.collaborationTypes)].map(collaborationType => ({ ideaId, collaborationType })))
    if (input.attachments?.length) await tx.insert(ideaAttachments).values(input.attachments.map(a => ({ id: a.id || id('ia'), ideaId, url:a.url, name:a.name, type:a.type })))
  })
  return getIdeaById(ideaId, creatorId)
}

export async function updateIdea(ideaId: string, actorId: string, actorRole: 'member'|'admin', patch: Partial<IdeaInput>) {
  const [row] = await db.select().from(ideas).where(eq(ideas.id, ideaId)).limit(1)
  if (!row) throw notFound('Idea not found')
  if (row.creatorId !== actorId && actorRole !== 'admin') throw forbidden('You can only edit your own ideas.')
  await db.transaction(async (tx) => {
    await tx.update(ideas).set({
      ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
      ...(patch.description !== undefined ? { description: patch.description.trim() } : {}),
      ...(patch.problem !== undefined ? { problem: patch.problem.trim() } : {}),
      ...(patch.solution !== undefined ? { solution: patch.solution.trim() } : {}),
      ...(patch.category !== undefined ? { category: patch.category } : {}),
      ...(patch.industry !== undefined ? { industry: patch.industry.trim() } : {}),
      ...(patch.targetAudience !== undefined ? { targetAudience: patch.targetAudience.trim() } : {}),
      ...(patch.stage !== undefined ? { stage: patch.stage } : {}),
      ...(patch.location !== undefined ? { locationCity: patch.location?.city ?? null, locationState: patch.location?.state ?? null, locationCountry: patch.location?.country ?? null } : {}),
      ...(patch.remoteFriendly !== undefined ? { remoteFriendly: patch.remoteFriendly } : {}),
      ...(patch.visibility !== undefined ? { visibility: patch.visibility } : {}),
      ...(patch.fundingNeeded !== undefined ? { fundingAmount: patch.fundingNeeded?.amount ?? null, fundingCurrency: patch.fundingNeeded?.currency ?? null } : {}),
      updatedAt: new Date(),
    }).where(eq(ideas.id, ideaId))
    if (patch.requiredSkills) { await tx.delete(ideaSkills).where(eq(ideaSkills.ideaId, ideaId)); if (patch.requiredSkills.length) await tx.insert(ideaSkills).values([...new Set(patch.requiredSkills.map(s=>s.trim()).filter(Boolean))].map(skill => ({ ideaId, skill }))) }
    if (patch.collaborationTypes) { await tx.delete(ideaCollaborationTypes).where(eq(ideaCollaborationTypes.ideaId, ideaId)); if (patch.collaborationTypes.length) await tx.insert(ideaCollaborationTypes).values([...new Set(patch.collaborationTypes)].map(collaborationType => ({ ideaId, collaborationType }))) }
    if (patch.attachments) { await tx.delete(ideaAttachments).where(eq(ideaAttachments.ideaId, ideaId)); if (patch.attachments.length) await tx.insert(ideaAttachments).values(patch.attachments.map(a => ({ id: a.id || id('ia'), ideaId, url:a.url, name:a.name, type:a.type }))) }
  })
  return getIdeaById(ideaId, actorId)
}

export async function deleteIdea(ideaId: string, actorId: string, actorRole: 'member'|'admin') {
  const [row] = await db.select().from(ideas).where(eq(ideas.id, ideaId)).limit(1)
  if (!row) return
  if (row.creatorId !== actorId && actorRole !== 'admin') throw forbidden('You can only delete your own ideas.')
  await db.delete(ideas).where(eq(ideas.id, ideaId))
}

export async function incrementIdeaView(ideaId: string) {
  await db.update(ideas).set({ views: sql`${ideas.views} + 1` }).where(eq(ideas.id, ideaId))
}

export async function setIdeaStatus(ideaId: string, actorId: string, actorRole: 'member'|'admin', status: 'open'|'in_discussion'|'closed') {
  const [row] = await db.select().from(ideas).where(eq(ideas.id, ideaId)).limit(1)
  if (!row) throw notFound('Idea not found')
  if (row.creatorId !== actorId && actorRole !== 'admin') throw forbidden('Only the creator can change idea status.')
  await db.update(ideas).set({ status, updatedAt: new Date() }).where(eq(ideas.id, ideaId))
  return getIdeaById(ideaId, actorId)
}
