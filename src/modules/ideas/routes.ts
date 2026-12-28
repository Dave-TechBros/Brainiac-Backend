import { Router } from 'express'
import { z } from 'zod'
import { asyncHandler } from '../../lib/asyncHandler.js'
import { parseBody } from '../../lib/validate.js'
import { requireAuth } from '../../middleware/auth.js'
import { optionalAuthUser, requireAuthUser } from '../../lib/request.js'
import * as svc from './service.js'

const ideaSchema = z.object({
  title: z.string().trim().min(6).max(120),
  description: z.string().trim().min(20).max(1200),
  problem: z.string().trim().min(15).max(1200),
  solution: z.string().trim().min(15).max(1200),
  category: z.string().min(1).max(120),
  industry: z.string().trim().min(2).max(120),
  targetAudience: z.string().trim().min(5).max(300),
  stage: z.enum(['concept', 'prototype', 'mvp', 'launched', 'scaling']),
  requiredSkills: z.array(z.string().trim().min(1).max(80)).min(1),
  collaborationTypes: z.array(z.enum(['co-founder', 'investor', 'developer', 'designer', 'mentor', 'strategic-partner', 'distribution'])).min(1),
  location: z.object({ city: z.string(), state: z.string(), country: z.string() }).nullable(),
  remoteFriendly: z.boolean(),
  attachments: z.array(z.object({ id: z.string(), url: z.string().url(), name: z.string(), type: z.enum(['image', 'file']) })).optional(),
  visibility: z.enum(['public', 'connections']),
  fundingNeeded: z.object({ amount: z.number().int().positive(), currency: z.literal('NGN') }).nullable(),
})

export const ideasRouter = Router()

ideasRouter.get('/', requireAuth, asyncHandler(async (req, res) => {
  res.json(await svc.listIdeas(optionalAuthUser(req)?.id, req.query))
}))
ideasRouter.get('/recommended', requireAuth, asyncHandler(async (req, res) => {
  const limit = req.query.limit ? Number(req.query.limit) : 3
  res.json(await svc.recommendedIdeas(optionalAuthUser(req)?.id, limit))
}))
ideasRouter.get('/:id', requireAuth, asyncHandler(async (req, res) => {
  res.json(await svc.getIdeaById(req.params.id, optionalAuthUser(req)?.id))
}))
ideasRouter.post('/', requireAuth, asyncHandler(async (req, res) => {
  const auth = requireAuthUser(req)
  res.status(201).json(await svc.createIdea(auth.id, parseBody(ideaSchema, req.body)))
}))
ideasRouter.patch('/:id', requireAuth, asyncHandler(async (req, res) => {
  const auth = requireAuthUser(req)
  res.json(await svc.updateIdea(req.params.id, auth.id, auth.role, parseBody(ideaSchema.partial(), req.body)))
}))
ideasRouter.delete('/:id', requireAuth, asyncHandler(async (req, res) => {
  const auth = requireAuthUser(req)
  await svc.deleteIdea(req.params.id, auth.id, auth.role)
  res.status(204).send()
}))
ideasRouter.post('/:id/view', asyncHandler(async (req, res) => {
  await svc.incrementIdeaView(req.params.id)
  res.status(204).send()
}))
ideasRouter.patch('/:id/status', requireAuth, asyncHandler(async (req, res) => {
  const auth = requireAuthUser(req)
  const body = parseBody(z.object({ status: z.enum(['open', 'in_discussion', 'closed']) }), req.body)
  res.json(await svc.setIdeaStatus(req.params.id, auth.id, auth.role, body.status))
}))
