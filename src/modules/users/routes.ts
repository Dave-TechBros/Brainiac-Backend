import { Router } from 'express'
import { z } from 'zod'
import { asyncHandler } from '../../lib/asyncHandler.js'
import { parseBody } from '../../lib/validate.js'
import { requireAuth } from '../../middleware/auth.js'
import { requireAuthUser, optionalAuthUser } from '../../lib/request.js'
import * as svc from './service.js'

const profilePatchSchema = z.object({
  fullName: z.string().trim().min(2).max(80).optional(),
  headline: z.string().trim().min(3).max(140).optional(),
  bio: z.string().max(1000).optional(),
  location: z.object({ city: z.string().trim().min(1), state: z.string().trim().min(1), country: z.string().trim().min(1) }).optional(),
  profession: z.string().max(120).optional(),
  skills: z.array(z.string().trim().min(1).max(80)).optional(),
  industries: z.array(z.string().trim().min(1).max(120)).optional(),
  openToCollaboration: z.boolean().optional(),
  experience: z.array(z.object({ id: z.string().optional(), role: z.string().trim().min(1), organization: z.string().trim().min(1), period: z.string().trim().min(1), description: z.string().optional() })).optional(),
  education: z.array(z.string().trim().min(1)).optional(),
  avatarUrl: z.string().url().nullable().optional(),
  coverUrl: z.string().url().nullable().optional(),
})

const settingsPatchSchema = z.object({
  emailNotifications: z.boolean().optional(),
  messageNotifications: z.boolean().optional(),
  connectionNotifications: z.boolean().optional(),
  ideaDigest: z.boolean().optional(),
  profileVisibility: z.enum(['public', 'connections']).optional(),
  showEmail: z.boolean().optional(),
  showConnections: z.boolean().optional(),
  allowMessagesFrom: z.enum(['everyone', 'connections']).optional(),
  reducedMotion: z.boolean().optional(),
  highContrast: z.boolean().optional(),
  compactDensity: z.boolean().optional(),
  fontSize: z.enum(['normal', 'large']).optional(),
  theme: z.enum(['light', 'dark', 'system']).optional(),
})

export const usersRouter = Router()

usersRouter.get('/', requireAuth, asyncHandler(async (req, res) => {
  const auth = requireAuthUser(req)
  const q = typeof req.query.q === 'string' ? req.query.q : undefined
  res.json(await svc.listUsers(auth.id, auth.role, q))
}))

usersRouter.get('/suggested', requireAuth, asyncHandler(async (req, res) => {
  const auth = requireAuthUser(req)
  const limit = req.query.limit ? Number(req.query.limit) : 4
  res.json(await svc.suggestedUsers(auth.id, limit))
}))

usersRouter.get('/:id', requireAuth, asyncHandler(async (req, res) => {
  const auth = requireAuthUser(req)
  res.json(await svc.getUserById(req.params.id, auth.id, auth.role))
}))

usersRouter.patch('/:id', requireAuth, asyncHandler(async (req, res) => {
  const auth = requireAuthUser(req)
  const body = parseBody(profilePatchSchema, req.body)
  res.json(await svc.updateProfile(auth.id, auth.role, req.params.id, body))
}))

usersRouter.patch('/:id/settings', requireAuth, asyncHandler(async (req, res) => {
  const auth = requireAuthUser(req)
  const body = parseBody(settingsPatchSchema, req.body)
  res.json(await svc.updateSettings(auth.id, auth.role, req.params.id, body))
}))
