import { randomUUID } from 'crypto'

export function id(prefix: string) {
  return `${prefix}-${randomUUID()}`
}
