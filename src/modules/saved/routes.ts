import { Router } from 'express'
import { z } from 'zod'
import { asyncHandler } from '../../lib/asyncHandler.js'
import { parseBody } from '../../lib/validate.js'
import { requireAuth } from '../../middleware/auth.js'
import { requireAuthUser } from '../../lib/request.js'
import * as svc from './service.js'

export const savedRouter = Router()

savedRouter.get('/saved', requireAuth, asyncHandler(async (req, res) => {
  res.json(await svc.listSaved(requireAuthUser(req).id))
}))
savedRouter.post('/saved', requireAuth, asyncHandler(async (req, res) => {
  const body = parseBody(z.object({ targetType: z.enum(['post','idea']), targetId: z.string().min(1) }), req.body)
  res.status(201).json(await svc.saveItem(requireAuthUser(req).id, body.targetType, body.targetId))
}))
savedRouter.delete('/saved/:targetType/:targetId', requireAuth, asyncHandler(async (req, res) => {
  const targetType = req.params.targetType as 'post'|'idea'
  await svc.unsaveItem(requireAuthUser(req).id, targetType, req.params.targetId)
  res.status(204).send()
}))
savedRouter.get('/saved/check', requireAuth, asyncHandler(async (req, res) => {
  const targetType = String(req.query.targetType) as 'post'|'idea'
  const targetId = String(req.query.targetId)
  res.json(await svc.isSaved(requireAuthUser(req).id, targetType, targetId))
}))
