import type { NextFunction, Request, Response } from 'express'

type Bucket = { count: number; resetAt: number }
const buckets = new Map<string, Bucket>()

export function createRateLimit(options: { windowMs: number; max: number; keyPrefix: string }) {
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now()
    const ip = req.ip || req.socket.remoteAddress || 'unknown'
    const key = `${options.keyPrefix}:${ip}`
    const existing = buckets.get(key)
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs })
      return next()
    }
    existing.count += 1
    if (existing.count > options.max) {
      const retryAfter = Math.ceil((existing.resetAt - now) / 1000)
      res.setHeader('Retry-After', String(retryAfter))
      return res.status(429).json({ code: 'RATE_LIMITED', message: 'Too many requests. Please try again later.' })
    }
    return next()
  }
}

export function resetRateLimits() {
  buckets.clear()
}
