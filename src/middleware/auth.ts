import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { eq } from 'drizzle-orm'
import { env } from '../config/env.js'
import { db } from '../db/index.js'
import { users } from '../db/schema.js'
import { forbidden, unauthorized } from '../lib/errors.js'

export interface AuthUser {
  id: string
  role: 'member' | 'admin'
  email: string
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthUser
    }
  }
}

export function signToken(user: AuthUser) {
  return jwt.sign({ sub: user.id, role: user.role, email: user.email }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] })
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.header('authorization')
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return next(unauthorized())

  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as { sub: string; role: 'member' | 'admin'; email: string }
    const [user] = await db.select({ id: users.id, role: users.role, email: users.email, status: users.status }).from(users).where(eq(users.id, payload.sub)).limit(1)
    if (!user || user.status !== 'active') return next(unauthorized('Session is invalid or expired'))
    req.auth = { id: user.id, role: user.role, email: user.email }
    return next()
  } catch {
    return next(unauthorized('Session is invalid or expired'))
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.header('authorization')
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return next()
  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as { sub: string }
    const [user] = await db.select({ id: users.id, role: users.role, email: users.email, status: users.status }).from(users).where(eq(users.id, payload.sub)).limit(1)
    if (user && user.status === 'active') req.auth = { id: user.id, role: user.role, email: user.email }
  } catch {
    // ignore invalid optional token
  }
  next()
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (!req.auth) return next(unauthorized())
  if (req.auth.role !== 'admin') return next(forbidden('Admin access required'))
  return next()
}
