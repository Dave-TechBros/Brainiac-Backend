import { Router } from 'express'
import { z } from 'zod'
import { asyncHandler } from '../../lib/asyncHandler.js'
import { parseBody } from '../../lib/validate.js'
import { requireAuth } from '../../middleware/auth.js'
import { optionalAuthUser, requireAuthUser } from '../../lib/request.js'
import * as svc from './service.js'

const createSchema = z.object({ content: z.string().trim().min(1).max(1000), parentId: z.string().nullable().optional() })

export const commentsRouter = Router()

commentsRouter.get('/posts/:id/comments', requireAuth, asyncHandler(async (req, res) => {
  res.json(await svc.listComments('post', req.params.id, optionalAuthUser(req)?.id))
}))
commentsRouter.post('/posts/:id/comments', requireAuth, asyncHandler(async (req, res) => {
  const body = parseBody(createSchema, req.body)
  res.status(201).json(await svc.createComment('post', req.params.id, requireAuthUser(req).id, body.content, body.parentId))
}))
commentsRouter.get('/ideas/:id/comments', requireAuth, asyncHandler(async (req, res) => {
  res.json(await svc.listComments('idea', req.params.id, optionalAuthUser(req)?.id))
}))
commentsRouter.post('/ideas/:id/comments', requireAuth, asyncHandler(async (req, res) => {
  const body = parseBody(createSchema, req.body)
  res.status(201).json(await svc.createComment('idea', req.params.id, requireAuthUser(req).id, body.content, body.parentId))
}))
commentsRouter.delete('/comments/:id', requireAuth, asyncHandler(async (req, res) => {
  const auth = requireAuthUser(req)
  await svc.deleteComment(req.params.id, auth.id, auth.role)
  res.status(204).send()
}))
commentsRouter.post('/comments/:id/like', requireAuth, asyncHandler(async (req, res) => {
  res.json(await svc.likeComment(req.params.id))
}))
