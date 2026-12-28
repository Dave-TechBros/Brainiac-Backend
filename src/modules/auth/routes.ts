import { Router } from 'express'
import { z } from 'zod'
import { asyncHandler } from '../../lib/asyncHandler.js'
import { parseBody } from '../../lib/validate.js'
import { requireAuth } from '../../middleware/auth.js'
import { requireAuthUser } from '../../lib/request.js'
import * as svc from './service.js'

const loginSchema = z.object({ email: z.string().trim().email(), password: z.string().min(6) })
const signupSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  password: z.string().min(8).max(100),
  headline: z.string().trim().min(3).max(140),
  city: z.string().trim().min(2).max(120),
  state: z.string().min(1).max(120),
})
const resetSchema = z.object({ email: z.string().trim().email() })

export const authRouter = Router()

authRouter.post('/login', asyncHandler(async (req, res) => {
  const body = parseBody(loginSchema, req.body)
  res.json(await svc.login(body))
}))

authRouter.post('/signup', asyncHandler(async (req, res) => {
  const body = parseBody(signupSchema, req.body)
  res.status(201).json(await svc.signup(body))
}))

authRouter.post('/logout', requireAuth, asyncHandler(async (_req, res) => {
  res.status(204).send()
}))

authRouter.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const auth = requireAuthUser(req)
  res.json(await svc.me(auth.id, auth.role))
}))

authRouter.post('/password-reset', asyncHandler(async (req, res) => {
  const { email } = parseBody(resetSchema, req.body)
  res.json(await svc.requestPasswordReset(email))
}))

authRouter.post('/verify-email', asyncHandler(async (req, res) => {
  const { token } = parseBody(z.object({ token: z.string().min(10) }), req.body)
  res.json(await svc.verifyEmail(token))
}))
