import { and, desc, eq, ilike, inArray, ne, or, sql } from 'drizzle-orm'
import { db } from '../../db/index.js'
import { connections, userEducation, userExperience, userIndustries, userSettings, userSkills, users } from '../../db/schema.js'
import { forbidden, notFound } from '../../lib/errors.js'
import { id } from '../../lib/ids.js'
import { mapSettings, mapUser } from '../common/mappers.js'

function completionFrom(parts: { headline: string; bio: string; city: string; state: string; profession: string; skills: number; industries: number; experience: number; education: number }) {
  const base = [parts.headline, parts.bio, parts.city, parts.state, parts.profession].filter((v) => v && v.trim()).length
  const extra = [parts.skills > 0, parts.industries > 0, parts.experience > 0, parts.education > 0].filter(Boolean).length
  return Math.min(100, 30 + (base + extra) * 7)
}

async function getConnectionCounts(userId: string) {
  const rows = await db.select({ status: connections.status, requesterId: connections.requesterId, recipientId: connections.recipientId }).from(connections).where(or(eq(connections.requesterId, userId), eq(connections.recipientId, userId)))
  const connectionsCount = rows.filter((r) => r.status === 'accepted').length
  return { connectionsCount, followersCount: connectionsCount, followingCount: connectionsCount }
}

function defaultSettings(userId: string) {
  return {
    userId, emailNotifications: true, messageNotifications: true, connectionNotifications: true, ideaDigest: true,
    profileVisibility: 'public' as const, showEmail: false, showConnections: true, allowMessagesFrom: 'everyone',
    reducedMotion: false, highContrast: false, compactDensity: false, fontSize: 'normal', theme: 'system', updatedAt: new Date(),
  }
}

function sanitizeForViewer(user: any, viewerId?: string, viewerRole?: 'member' | 'admin') {
  if (!viewerId) return { ...user, email: '', settings: mapSettings(defaultSettings(user.id) as any) }
  if (viewerId === user.id || viewerRole === 'admin') return user
  return {
    ...user,
    email: user.settings?.showEmail ? user.email : '',
    settings: mapSettings(defaultSettings(user.id) as any),
  }
}

export async function getUserById(userId: string, viewerId?: string, viewerRole?: 'member' | 'admin') {
  const [row] = await db.select().from(users).where(eq(users.id, userId)).limit(1)
  if (!row) throw notFound('Profile not found')
  const [settings] = await db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1)
  const skills = (await db.select({ skill: userSkills.skill }).from(userSkills).where(eq(userSkills.userId, userId))).map((r) => r.skill)
  const industries = (await db.select({ industry: userIndustries.industry }).from(userIndustries).where(eq(userIndustries.userId, userId))).map((r) => r.industry)
  const experience = await db.select().from(userExperience).where(eq(userExperience.userId, userId)).orderBy(userExperience.sortOrder)
  const education = await db.select().from(userEducation).where(eq(userEducation.userId, userId)).orderBy(userEducation.sortOrder)
  const counts = await getConnectionCounts(userId)
  const safeSettings = settings ?? (await db.insert(userSettings).values({ userId, updatedAt: new Date() }).returning())[0]
  const mapped = mapUser(row, safeSettings, skills, industries, experience, education, counts)
  return sanitizeForViewer(mapped, viewerId, viewerRole)
}

export async function listUsers(viewerId?: string, viewerRole?: 'member' | 'admin', q?: string) {
  const needle = (q || '').trim()
  let rows
  if (needle) {
    const pattern = `%${needle}%`
    rows = await db.select().from(users).where(or(ilike(users.fullName, pattern), ilike(users.headline, pattern), ilike(users.city, pattern), ilike(users.state, pattern), ilike(users.profession, pattern))).orderBy(desc(users.createdAt)).limit(50)
    // also skill match
    const skillUserIds = (await db.select({ userId: userSkills.userId }).from(userSkills).where(ilike(userSkills.skill, pattern)).limit(50)).map((r) => r.userId)
    if (skillUserIds.length) {
      const extra = await db.select().from(users).where(inArray(users.id, skillUserIds))
      const seen = new Set(rows.map((r) => r.id))
      for (const r of extra) if (!seen.has(r.id)) rows.push(r)
    }
  } else {
    rows = await db.select().from(users).orderBy(desc(users.createdAt)).limit(200)
  }
  return Promise.all(rows.map((r) => getUserById(r.id, viewerId, viewerRole)))
}

export async function suggestedUsers(currentUserId: string, limit = 4) {
  const connRows = await db.select().from(connections).where(or(eq(connections.requesterId, currentUserId), eq(connections.recipientId, currentUserId)))
  const excluded = new Set<string>([currentUserId])
  for (const c of connRows) { excluded.add(c.requesterId); excluded.add(c.recipientId) }
  const rows = await db.select().from(users).where(and(ne(users.id, currentUserId), ne(users.role, 'admin'))).orderBy(desc(users.verified), desc(users.createdAt)).limit(50)
  const filtered = rows.filter((r) => !excluded.has(r.id)).slice(0, limit)
  return Promise.all(filtered.map((r) => getUserById(r.id, currentUserId, 'member')))
}

type ProfilePatch = Partial<{ fullName: string; headline: string; bio: string; location: { city: string; state: string; country: string }; profession: string; skills: string[]; industries: string[]; openToCollaboration: boolean; experience: Array<{ id?: string; role: string; organization: string; period: string; description?: string }>; education: string[]; avatarUrl: string | null; coverUrl: string | null }>

export async function updateProfile(actorId: string, actorRole: 'member' | 'admin', userId: string, patch: ProfilePatch) {
  if (actorId !== userId && actorRole !== 'admin') throw forbidden('You can only edit your own profile.')
  const existing = await getUserById(userId, actorId, actorRole)
  const next = {
    fullName: patch.fullName ?? existing.fullName,
    headline: patch.headline ?? existing.headline,
    bio: patch.bio ?? existing.bio,
    city: patch.location?.city ?? (patch as any).city ?? existing.location.city,
    state: patch.location?.state ?? (patch as any).state ?? existing.location.state,
    country: patch.location?.country ?? (patch as any).country ?? existing.location.country,
    profession: patch.profession ?? existing.profession,
    openToCollaboration: patch.openToCollaboration ?? existing.openToCollaboration,
    avatarUrl: patch.avatarUrl === undefined ? existing.avatarUrl : patch.avatarUrl,
    coverUrl: patch.coverUrl === undefined ? existing.coverUrl : patch.coverUrl,
  }
  const skills = patch.skills ?? existing.skills
  const industries = patch.industries ?? existing.industries
  const experience = patch.experience ?? existing.experience
  const education = patch.education ?? existing.education
  const profileCompletion = completionFrom({ headline: next.headline, bio: next.bio, city: next.city, state: next.state, profession: next.profession, skills: skills.length, industries: industries.length, experience: experience.length, education: education.length })

  await db.transaction(async (tx) => {
    await tx.update(users).set({ ...next, profileCompletion, updatedAt: new Date() }).where(eq(users.id, userId))
    if (patch.skills) {
      await tx.delete(userSkills).where(eq(userSkills.userId, userId))
      if (skills.length) await tx.insert(userSkills).values(skills.map((skill: string) => ({ userId, skill })))
    }
    if (patch.industries) {
      await tx.delete(userIndustries).where(eq(userIndustries.userId, userId))
      if (industries.length) await tx.insert(userIndustries).values(industries.map((industry: string) => ({ userId, industry })))
    }
    if (patch.experience) {
      await tx.delete(userExperience).where(eq(userExperience.userId, userId))
      if (experience.length) await tx.insert(userExperience).values(experience.map((e: any, i: number) => ({ id: e.id || id('exp'), userId, role: e.role, organization: e.organization, period: e.period, description: e.description ?? null, sortOrder: i })))
    }
    if (patch.education) {
      await tx.delete(userEducation).where(eq(userEducation.userId, userId))
      if (education.length) await tx.insert(userEducation).values(education.map((entry: string, i: number) => ({ id: id('edu'), userId, entry, sortOrder: i })))
    }
  })
  return getUserById(userId, actorId, actorRole)
}

export async function updateSettings(actorId: string, actorRole: 'member' | 'admin', userId: string, patch: Record<string, unknown>) {
  if (actorId !== userId && actorRole !== 'admin') throw forbidden('You can only edit your own settings.')
  const [existing] = await db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1)
  if (!existing) await db.insert(userSettings).values({ userId, updatedAt: new Date() })
  const allowed = ['emailNotifications','messageNotifications','connectionNotifications','ideaDigest','profileVisibility','showEmail','showConnections','allowMessagesFrom','reducedMotion','highContrast','compactDensity','fontSize','theme'] as const
  const data: Record<string, unknown> = { updatedAt: new Date() }
  for (const key of allowed) if (key in patch) data[key] = (patch as any)[key]
  await db.update(userSettings).set(data).where(eq(userSettings.userId, userId))
  const [row] = await db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1)
  return mapSettings(row)
}
