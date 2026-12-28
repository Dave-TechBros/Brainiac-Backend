import { Router } from 'express'
import { z } from 'zod'
import { asyncHandler } from '../../lib/asyncHandler.js'
import { parseBody } from '../../lib/validate.js'
import { requireAuth } from '../../middleware/auth.js'
import { requireAuthUser } from '../../lib/request.js'
import * as svc from './service.js'

export const connectionsRouter = Router()

connectionsRouter.get('/connections', requireAuth, asyncHandler(async (req, res) => {
  const status = req.query.status as any
  res.json(await svc.listConnections(requireAuthUser(req).id, status))
}))
connectionsRouter.post('/connections', requireAuth, asyncHandler(async (req, res) => {
  const body = parseBody(z.object({ recipientId: z.string().min(1), message: z.string().max(500).optional() }), req.body)
  res.status(201).json(await svc.sendConnection(requireAuthUser(req).id, body.recipientId, body.message))
}))
connectionsRouter.post('/connections/:id/accept', requireAuth, asyncHandler(async (req, res) => {
  res.json(await svc.acceptConnection(req.params.id, requireAuthUser(req).id))
}))
connectionsRouter.post('/connections/:id/reject', requireAuth, asyncHandler(async (req, res) => {
  res.json(await svc.rejectConnection(req.params.id, requireAuthUser(req).id))
}))
connectionsRouter.delete('/connections/:id', requireAuth, asyncHandler(async (req, res) => {
  await svc.removeConnection(req.params.id, requireAuthUser(req).id)
  res.status(204).send()
}))
connectionsRouter.post('/users/:userId/block', requireAuth, asyncHandler(async (req, res) => {
  await svc.blockUser(requireAuthUser(req).id, req.params.userId)
  res.status(204).send()
}))
connectionsRouter.post('/users/:userId/unblock', requireAuth, asyncHandler(async (req, res) => {
  await svc.unblockUser(requireAuthUser(req).id, req.params.userId)
  res.status(204).send()
}))
connectionsRouter.get('/connections/status/:userId', requireAuth, asyncHandler(async (req, res) => {
  res.json(await svc.statusWith(requireAuthUser(req).id, req.params.userId))
}))
