import { desc, eq } from 'drizzle-orm'
import { db } from '../../db/index.js'
import { reports } from '../../db/schema.js'
import { notFound } from '../../lib/errors.js'
import { id } from '../../lib/ids.js'
import { mapReport } from '../common/mappers.js'

export async function createReport(reporterId: string, input: { targetType: 'post'|'idea'|'user'; targetId: string; reason: string; details: string }) {
  const [row] = await db.insert(reports).values({ id: id('r'), reporterId, targetType: input.targetType, targetId: input.targetId, reason: input.reason, details: input.details ?? '', status: 'open', createdAt: new Date(), updatedAt: new Date() }).returning()
  return mapReport(row)
}

export async function listReports() {
  const rows = await db.select().from(reports).orderBy(desc(reports.createdAt)).limit(500)
  return rows.map(mapReport)
}

export async function updateReportStatus(reportId: string, status: 'open'|'reviewing'|'resolved'|'dismissed') {
  const [row] = await db.update(reports).set({ status, updatedAt: new Date() }).where(eq(reports.id, reportId)).returning()
  if (!row) throw notFound('Report not found')
  return mapReport(row)
}
