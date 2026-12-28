import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import morgan from 'morgan'
import path from 'node:path'
import { env } from './config/env.js'
import { errorHandler, notFoundHandler } from './middleware/error.js'
import { createRateLimit } from './middleware/rateLimit.js'
import { authRouter } from './modules/auth/routes.js'
import { usersRouter } from './modules/users/routes.js'
import { postsRouter } from './modules/posts/routes.js'
import { ideasRouter } from './modules/ideas/routes.js'
import { commentsRouter } from './modules/comments/routes.js'
import { connectionsRouter } from './modules/connections/routes.js'
import { messagesRouter } from './modules/messages/routes.js'
import { notificationsRouter } from './modules/notifications/routes.js'
import { savedRouter } from './modules/saved/routes.js'
import { reportsRouter } from './modules/reports/routes.js'
import { sponsoredRouter } from './modules/sponsored/routes.js'
import { projectsRouter } from './modules/projects/routes.js'
import { searchRouter } from './modules/search/routes.js'
import { uploadsRouter } from './modules/uploads/routes.js'
import { adminRouter } from './modules/admin/routes.js'

export function createApp() {
  const app = express()
  app.set('trust proxy', 1)
  const helmetMiddleware = helmet as unknown as (options?: { crossOriginResourcePolicy?: { policy?: string } }) => express.RequestHandler
  app.use(helmetMiddleware({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
  app.use(cors({
    origin(origin, callback) {
      if (!origin || env.corsOrigins.includes(origin) || env.corsOrigins.includes('*')) return callback(null, true)
      return callback(null, false)
    },
    credentials: true,
  }))
  app.use((req, res, next) => {
    const origin = req.headers.origin
    if (origin && !env.corsOrigins.includes(origin) && !env.corsOrigins.includes('*')) {
      return res.status(403).json({ code: 'CORS_NOT_ALLOWED', message: 'Origin not allowed' })
    }
    next()
  })
  app.use(express.json({ limit: '1mb' }))
  app.use(morgan(env.isProd ? 'combined' : 'dev'))
  app.use(createRateLimit({ windowMs: env.RATE_LIMIT_WINDOW_MS, max: env.RATE_LIMIT_MAX, keyPrefix: 'global' }))

  app.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'brainiac-backend', time: new Date().toISOString() })
  })

  const api = express.Router()
  api.use('/auth', createRateLimit({ windowMs: env.RATE_LIMIT_WINDOW_MS, max: env.AUTH_RATE_LIMIT_MAX, keyPrefix: 'auth' }), authRouter)
  api.use('/users', usersRouter)
  api.use('/posts', postsRouter)
  api.use('/ideas', ideasRouter)
  api.use('/', commentsRouter)
  api.use('/', connectionsRouter)
  api.use('/', messagesRouter)
  api.use('/', notificationsRouter)
  api.use('/', savedRouter)
  api.use('/', reportsRouter)
  api.use('/', sponsoredRouter)
  api.use('/projects', projectsRouter)
  api.use('/search', searchRouter)
  api.use('/uploads', uploadsRouter)
  api.use('/admin', adminRouter)

  app.use('/api/v1', api)
  app.use('/uploads', express.static(path.resolve(env.STORAGE_LOCAL_DIR)))
  app.use(notFoundHandler)
  app.use(errorHandler)
  return app
}
