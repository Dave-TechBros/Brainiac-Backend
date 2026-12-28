import { and, desc, eq, inArray, or } from 'drizzle-orm'
import { db } from '../../db/index.js'
import { projectCollaborators, projects } from '../../db/schema.js'
import { forbidden, notFound } from '../../lib/errors.js'
import { id } from '../../lib/ids.js'
import { mapProject } from '../common/mappers.js'

export async function listProjects(userId: string) {
  const owned = await db.select().from(projects).where(eq(projects.ownerId, userId))
  const collabRows = await db.select({ projectId: projectCollaborators.projectId }).from(projectCollaborators).where(eq(projectCollaborators.userId, userId))
  const collabIds = collabRows.map((r) => r.projectId)
  const collab = collabIds.length ? await db.select().from(projects).where(inArray(projects.id, collabIds)) : []
  const byId = new Map<string, typeof owned[number]>()
  for (const p of [...owned, ...collab]) byId.set(p.id, p)
  const rows = [...byId.values()].sort((a,b) => b.createdAt.getTime() - a.createdAt.getTime())
  return Promise.all(rows.map(async (row) => {
    const collabs = await db.select({ userId: projectCollaborators.userId }).from(projectCollaborators).where(eq(projectCollaborators.projectId, row.id))
    return mapProject(row, collabs.map((c) => c.userId))
  }))
}

export async function createProject(ownerId: string, input: { title: string; description: string; ideaId?: string; collaboratorIds: string[]; status: 'planning'|'active'|'completed' }) {
  const projectId = id('pr')
  const now = new Date()
  await db.transaction(async (tx) => {
    await tx.insert(projects).values({ id: projectId, ownerId, title: input.title.trim(), description: input.description.trim(), ideaId: input.ideaId ?? null, status: input.status, createdAt: now, updatedAt: now })
    const unique = [...new Set(input.collaboratorIds.filter((x) => x && x !== ownerId))]
    if (unique.length) await tx.insert(projectCollaborators).values(unique.map((userId) => ({ projectId, userId })))
  })
  const [row] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1)
  const collabs = await db.select({ userId: projectCollaborators.userId }).from(projectCollaborators).where(eq(projectCollaborators.projectId, projectId))
  return mapProject(row!, collabs.map((c) => c.userId))
}

export async function updateProject(projectId: string, actorId: string, actorRole: 'member'|'admin', patch: Partial<{ title: string; description: string; collaboratorIds: string[]; status: 'planning'|'active'|'completed' }>) {
  const [row] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1)
  if (!row) throw notFound('Project not found')
  if (row.ownerId !== actorId && actorRole !== 'admin') throw forbidden('Only the owner can update this project.')
  await db.transaction(async (tx) => {
    await tx.update(projects).set({
      ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
      ...(patch.description !== undefined ? { description: patch.description.trim() } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      updatedAt: new Date(),
    }).where(eq(projects.id, projectId))
    if (patch.collaboratorIds) {
      await tx.delete(projectCollaborators).where(eq(projectCollaborators.projectId, projectId))
      const unique = [...new Set(patch.collaboratorIds.filter((x) => x && x !== row.ownerId))]
      if (unique.length) await tx.insert(projectCollaborators).values(unique.map((userId) => ({ projectId, userId })))
    }
  })
  const [updated] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1)
  const collabs = await db.select({ userId: projectCollaborators.userId }).from(projectCollaborators).where(eq(projectCollaborators.projectId, projectId))
  return mapProject(updated!, collabs.map((c) => c.userId))
}

export async function deleteProject(projectId: string, actorId: string, actorRole: 'member'|'admin') {
  const [row] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1)
  if (!row) return
  if (row.ownerId !== actorId && actorRole !== 'admin') throw forbidden('Only the owner can delete this project.')
  await db.delete(projects).where(eq(projects.id, projectId))
}
