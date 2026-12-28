import { Router } from 'express'
import { asyncHandler } from '../../lib/asyncHandler.js'
import { requireAuth } from '../../middleware/auth.js'
import { requireAuthUser } from '../../lib/request.js'
import * as svc from './service.js'

export const searchRouter = Router()

searchRouter.get('/', requireAuth, asyncHandler(async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q : ''
  res.json(await svc.globalSearch(requireAuthUser(req).id, q))
}))
