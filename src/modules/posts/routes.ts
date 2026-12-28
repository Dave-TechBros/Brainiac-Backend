import { Router } from 'express'
import { z } from 'zod'
import { asyncHandler } from '../../lib/asyncHandler.js'
import { parseBody } from '../../lib/validate.js'
import { requireAuth } from '../../middleware/auth.js'
import { optionalAuthUser, requireAuthUser } from '../../lib/request.js'
import * as svc from './service.js'

const postSchema = z.object({
  content: z.string().trim().min(1).max(3000),
  topics: z.array(z.string().trim().min(1).max(80)).max(5).optional(),
  visibility: z.enum(['public', 'connections']).optional(),
  media: z.array(z.object({ id: z.string(), url: z.string().url(), name: z.string(), type: z.enum(['image', 'file']) })).optional(),
})

export const postsRouter = Router()

postsRouter.get('/', requireAuth, asyncHandler(async (req, res) => {
  const auth = optionalAuthUser(req)
  res.json(await svc.listPosts(auth?.id, req.query))
}))

postsRouter.get('/:id', requireAuth, asyncHandler(async (req, res) => {
  const auth = optionalAuthUser(req)
  res.json(await svc.getPostById(req.params.id, auth?.id))
}))

postsRouter.post('/', requireAuth, asyncHandler(async (req, res) => {
  const auth = requireAuthUser(req)
  res.status(201).json(await svc.createPost(auth.id, parseBody(postSchema, req.body)))
}))

postsRouter.patch('/:id', requireAuth, asyncHandler(async (req, res) => {
  const auth = requireAuthUser(req)
  res.json(await svc.updatePost(req.params.id, auth.id, auth.role, parseBody(postSchema.partial(), req.body)))
}))

postsRouter.delete('/:id', requireAuth, asyncHandler(async (req, res) => {
  const auth = requireAuthUser(req)
  await svc.deletePost(req.params.id, auth.id, auth.role)
  res.status(204).send()
}))

postsRouter.put('/:id/reactions', requireAuth, asyncHandler(async (req, res) => {
  const auth = requireAuthUser(req)
  const body = parseBody(z.object({ reaction: z.enum(['like','insightful','celebrate']).nullable() }), req.body)
  res.json(await svc.reactToPost(req.params.id, auth.id, body.reaction))
}))

postsRouter.post('/:id/share', requireAuth, asyncHandler(async (req, res) => {
  const auth = requireAuthUser(req)
  res.json(await svc.sharePost(req.params.id, auth.id))
}))
