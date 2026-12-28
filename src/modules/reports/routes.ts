import { Router } from 'express'
import { z } from 'zod'
import { asyncHandler } from '../../lib/asyncHandler.js'
import { parseBody } from '../../lib/validate.js'
import { requireAdmin, requireAuth } from '../../middleware/auth.js'
import { requireAuthUser } from '../../lib/request.js'
import * as svc from './service.js'

export const reportsRouter = Router()

reportsRouter.post('/reports', requireAuth, asyncHandler(async (req, res) => {
  const body = parseBody(z.object({ targetType: z.enum(['post','idea','user']), targetId: z.string().min(1), reason: z.string().min(1).max(200), details: z.string().max(1000).optional().default('') }), req.body)
  res.status(201).json(await svc.createReport(requireAuthUser(req).id, { ...body, details: body.details ?? '' }))
}))
reportsRouter.get('/admin/reports', requireAuth, requireAdmin, asyncHandler(async (_req, res) => {
  res.json(await svc.listReports())
}))
reportsRouter.patch('/admin/reports/:id', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const body = parseBody(z.object({ status: z.enum(['open','reviewing','resolved','dismissed']) }), req.body)
  res.json(await svc.updateReportStatus(req.params.id, body.status))
}))
