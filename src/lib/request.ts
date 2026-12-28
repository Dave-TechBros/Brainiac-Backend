import type { Request } from 'express'
import { unauthorized } from './errors.js'

export function requireAuthUser(req: Request) {
  if (!req.auth) throw unauthorized()
  return req.auth
}

export function optionalAuthUser(req: Request) {
  return req.auth
}
