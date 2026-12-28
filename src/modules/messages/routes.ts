import { Router } from 'express'
import { z } from 'zod'
import { asyncHandler } from '../../lib/asyncHandler.js'
import { parseBody } from '../../lib/validate.js'
import { requireAuth } from '../../middleware/auth.js'
import { requireAuthUser } from '../../lib/request.js'
import * as svc from './service.js'

const startSchema = z.object({ recipientId: z.string().min(1), ideaId: z.string().optional(), body: z.string().trim().max(5000).optional() })
const sendSchema = z.object({ conversationId: z.string().optional(), recipientId: z.string().optional(), ideaId: z.string().optional(), body: z.string().trim().min(1).max(5000), attachments: z.array(z.object({ id: z.string(), url: z.string().url(), name: z.string(), type: z.enum(['image','file']) })).optional() })

export const messagesRouter = Router()

messagesRouter.get('/conversations', requireAuth, asyncHandler(async (req, res) => {
  res.json(await svc.listConversations(requireAuthUser(req).id))
}))
messagesRouter.get('/conversations/:id', requireAuth, asyncHandler(async (req, res) => {
  res.json(await svc.getConversation(req.params.id, requireAuthUser(req).id))
}))
messagesRouter.post('/conversations', requireAuth, asyncHandler(async (req, res) => {
  const body = parseBody(startSchema, req.body)
  res.status(201).json(await svc.startConversation(requireAuthUser(req).id, body.recipientId, body.ideaId, body.body))
}))
messagesRouter.post('/conversations/:id/messages', requireAuth, asyncHandler(async (req, res) => {
  const body = parseBody(z.object({ body: z.string().trim().min(1).max(5000), attachments: z.array(z.object({ id: z.string(), url: z.string().url(), name: z.string(), type: z.enum(['image','file']) })).optional() }), req.body)
  res.status(201).json(await svc.sendMessage(requireAuthUser(req).id, { conversationId: req.params.id, body: body.body, attachments: body.attachments }))
}))
messagesRouter.post('/messages', requireAuth, asyncHandler(async (req, res) => {
  const body = parseBody(sendSchema, req.body)
  res.status(201).json(await svc.sendMessage(requireAuthUser(req).id, body))
}))
messagesRouter.post('/conversations/:id/read', requireAuth, asyncHandler(async (req, res) => {
  await svc.markConversationRead(req.params.id, requireAuthUser(req).id)
  res.status(204).send()
}))
