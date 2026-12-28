import { Router } from 'express'
import { asyncHandler } from '../../lib/asyncHandler.js'
import { requireAuth } from '../../middleware/auth.js'
import { requireAuthUser } from '../../lib/request.js'
import * as svc from './service.js'

export const notificationsRouter = Router()

notificationsRouter.get('/notifications', requireAuth, asyncHandler(async (req, res) => {
  res.json(await svc.listNotifications(requireAuthUser(req).id))
}))
notificationsRouter.post('/notifications/:id/read', requireAuth, asyncHandler(async (req, res) => {
  await svc.markNotificationRead(requireAuthUser(req).id, req.params.id)
  res.status(204).send()
}))
notificationsRouter.post('/notifications/read-all', requireAuth, asyncHandler(async (req, res) => {
  await svc.markAllNotificationsRead(requireAuthUser(req).id)
  res.status(204).send()
}))
