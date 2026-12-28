export function now() {
  return new Date()
}
export function iso(date: Date | null | undefined) {
  return date ? date.toISOString() : null
}
