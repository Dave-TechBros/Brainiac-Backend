import { desc, eq } from 'drizzle-orm'
import { db } from '../../db/index.js'
import { sponsoredCampaigns } from '../../db/schema.js'
import { notFound } from '../../lib/errors.js'
import { id } from '../../lib/ids.js'
import { mapCampaign } from '../common/mappers.js'

export async function listCampaigns() {
  const rows = await db.select().from(sponsoredCampaigns).orderBy(desc(sponsoredCampaigns.createdAt))
  return rows.map(mapCampaign)
}

export async function createCampaign(input: { title: string; sponsorName: string; targetType: 'post'|'idea'; targetId: string; budgetNaira: number; status: 'active'|'paused'|'ended'; startDate: string; endDate: string }) {
  const [row] = await db.insert(sponsoredCampaigns).values({
    id: id('sc'),
    title: input.title,
    sponsorName: input.sponsorName,
    targetType: input.targetType,
    targetId: input.targetId,
    budgetNaira: input.budgetNaira,
    status: input.status,
    startDate: new Date(input.startDate),
    endDate: new Date(input.endDate),
    impressions: 0,
    clicks: 0,
    createdAt: new Date(),
  }).returning()
  return mapCampaign(row)
}

export async function updateCampaignStatus(campaignId: string, status: 'active'|'paused'|'ended') {
  const [row] = await db.update(sponsoredCampaigns).set({ status }).where(eq(sponsoredCampaigns.id, campaignId)).returning()
  if (!row) throw notFound('Campaign not found')
  return mapCampaign(row)
}
