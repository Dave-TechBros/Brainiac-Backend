export function parsePagination(query: any) {
  const page = Math.max(1, Number(query.page || 1) || 1)
  const pageSize = Math.max(1, Math.min(50, Number(query.pageSize || 10) || 10))
  const offset = (page - 1) * pageSize
  return { page, pageSize, offset }
}

export function paginated<T>(items: T[], page: number, pageSize: number, total: number) {
  return { items, page, pageSize, total, hasMore: page * pageSize < total }
}
