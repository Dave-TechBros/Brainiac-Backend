import { Router } from 'express'
import { z } from 'zod'
import { asyncHandler } from '../../lib/asyncHandler.js'
import { parseBody } from '../../lib/validate.js'
import { requireAuth } from '../../middleware/auth.js'
import { requireAuthUser } from '../../lib/request.js'
import * as svc from './service.js'

const schema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(10).max(2000),
  ideaId: z.string().optional(),
  collaboratorIds: z.array(z.string()).default([]),
  status: z.enum(['planning','active','completed']),
})

export const projectsRouter = Router()

projectsRouter.get('/', requireAuth, asyncHandler(async (req, res) => {
  res.json(await svc.listProjects(requireAuthUser(req).id))
}))
projectsRouter.post('/', requireAuth, asyncHandler(async (req, res) => {
  const body = parseBody(schema, req.body)
  res.status(201).json(await svc.createProject(requireAuthUser(req).id, { ...body, collaboratorIds: body.collaboratorIds ?? [] }))
}))
projectsRouter.patch('/:id', requireAuth, asyncHandler(async (req, res) => {
  const auth = requireAuthUser(req)
  res.json(await svc.updateProject(req.params.id, auth.id, auth.role, parseBody(schema.partial(), req.body)))
}))
projectsRouter.delete('/:id', requireAuth, asyncHandler(async (req, res) => {
  const auth = requireAuthUser(req)
  await svc.deleteProject(req.params.id, auth.id, auth.role)
  res.status(204).send()
}))
