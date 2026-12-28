import { Router } from 'express'
import { z } from 'zod'
import { asyncHandler } from '../../lib/asyncHandler.js'
import { parseBody } from '../../lib/validate.js'
import { requireAdmin, requireAuth } from '../../middleware/auth.js'
import * as svc from './service.js'

export const sponsoredRouter = Router()

sponsoredRouter.get('/admin/sponsored', requireAuth, requireAdmin, asyncHandler(async (_req, res) => {
  res.json(await svc.listCampaigns())
}))
sponsoredRouter.post('/admin/sponsored', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const body = parseBody(z.object({
    title: z.string().min(1).max(200),
    sponsorName: z.string().min(1).max(200),
    targetType: z.enum(['post','idea']),
    targetId: z.string().min(1),
    budgetNaira: z.number().int().nonnegative(),
    status: z.enum(['active','paused','ended']),
    startDate: z.string().min(1),
    endDate: z.string().min(1),
  }), req.body)
  res.status(201).json(await svc.createCampaign(body))
}))
sponsoredRouter.patch('/admin/sponsored/:id', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const body = parseBody(z.object({ status: z.enum(['active','paused','ended']) }), req.body)
  res.json(await svc.updateCampaignStatus(req.params.id, body.status))
}))
