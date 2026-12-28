import { Router } from 'express'
import { asyncHandler } from '../../lib/asyncHandler.js'
import { requireAdmin, requireAuth } from '../../middleware/auth.js'
import { db } from '../../db/index.js'
import { connections, ideas, posts, reports, sponsoredCampaigns, users } from '../../db/schema.js'
import { count, sql } from 'drizzle-orm'

export const adminRouter = Router()

adminRouter.use(requireAuth, requireAdmin)

adminRouter.get('/stats', asyncHandler(async (_req, res) => {
  const [[u], [p], [i], [r], [c], [s]] = await Promise.all([
    db.select({ value: count() }).from(users),
    db.select({ value: count() }).from(posts),
    db.select({ value: count() }).from(ideas),
    db.select({ value: count() }).from(reports),
    db.select({ value: count() }).from(connections),
    db.select({ value: count() }).from(sponsoredCampaigns),
  ])
  const [views] = await db.select({ value: sql<number>`coalesce(sum(${ideas.views}),0)::int` }).from(ideas)
  res.json({
    users: Number(u.value),
    posts: Number(p.value),
    ideas: Number(i.value),
    reports: Number(r.value),
    connections: Number(c.value),
    campaigns: Number(s.value),
    ideaViews: Number(views.value || 0),
  })
}))
