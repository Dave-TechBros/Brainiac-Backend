import type { NextFunction, Request, Response } from 'express'
import { ZodError } from 'zod'
import { AppError } from '../lib/errors.js'

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ code: 'NOT_FOUND', message: 'Route not found' })
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.status).json({
      code: err.code,
      message: err.message,
      ...(err.fieldErrors ? { fieldErrors: err.fieldErrors } : {}),
    })
  }

  if (err instanceof ZodError) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of err.issues) {
      const key = issue.path.join('.') || 'form'
      if (!fieldErrors[key]) fieldErrors[key] = issue.message
    }
    return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Invalid request', fieldErrors })
  }

  const status = typeof (err as { status?: unknown })?.status === 'number' ? (err as { status: number }).status : 500
  const message = status >= 500 ? 'Internal server error' : ((err as Error)?.message || 'Request failed')
  if (status >= 500) console.error(err)
  return res.status(status).json({ code: status >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR', message })
}
