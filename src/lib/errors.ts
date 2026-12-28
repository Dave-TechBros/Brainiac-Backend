export class AppError extends Error {
  status: number
  code: string
  fieldErrors?: Record<string, string>

  constructor(status: number, code: string, message: string, fieldErrors?: Record<string, string>) {
    super(message)
    this.name = 'AppError'
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
  }
}

export function notFound(message = 'Resource not found') {
  return new AppError(404, 'NOT_FOUND', message)
}
export function badRequest(message: string, fieldErrors?: Record<string, string>) {
  return new AppError(400, 'BAD_REQUEST', message, fieldErrors)
}
export function unauthorized(message = 'Authentication required') {
  return new AppError(401, 'UNAUTHORIZED', message)
}
export function forbidden(message = 'You do not have permission to perform this action') {
  return new AppError(403, 'FORBIDDEN', message)
}
export function conflict(message: string) {
  return new AppError(409, 'CONFLICT', message)
}
