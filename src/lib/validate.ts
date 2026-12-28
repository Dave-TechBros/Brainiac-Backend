import type { ZodSchema } from 'zod'
import { badRequest } from './errors.js'

export function parseBody<T>(schema: ZodSchema<T>, data: unknown): T {
  const result = schema.safeParse(data)
  if (!result.success) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of result.error.issues) {
      const key = issue.path.join('.') || 'form'
      if (!fieldErrors[key]) fieldErrors[key] = issue.message
    }
    throw badRequest('Please correct the highlighted fields.', fieldErrors)
  }
  return result.data
}
