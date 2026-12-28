import type { InferSelectModel } from 'drizzle-orm'
import { comments, connections, conversations, ideas, messages, notifications, posts, projects, reports, savedItems, sponsoredCampaigns, userEducation, userExperience, userSettings, users } from '../../db/schema.js'

export type UserRow = InferSelectModel<typeof users>
export type SettingsRow = InferSelectModel<typeof userSettings>
export type PostRow = InferSelectModel<typeof posts>
export type IdeaRow = InferSelectModel<typeof ideas>
export type CommentRow = InferSelectModel<typeof comments>
export type ConnectionRow = InferSelectModel<typeof connections>
export type ConversationRow = InferSelectModel<typeof conversations>
export type MessageRow = InferSelectModel<typeof messages>
export type NotificationRow = InferSelectModel<typeof notifications>
export type SavedRow = InferSelectModel<typeof savedItems>
export type ReportRow = InferSelectModel<typeof reports>
export type CampaignRow = InferSelectModel<typeof sponsoredCampaigns>
export type ProjectRow = InferSelectModel<typeof projects>
export type ExpRow = InferSelectModel<typeof userExperience>
export type EduRow = InferSelectModel<typeof userEducation>

export function mapSettings(row: SettingsRow) {
  return {
    emailNotifications: row.emailNotifications,
    messageNotifications: row.messageNotifications,
    connectionNotifications: row.connectionNotifications,
    ideaDigest: row.ideaDigest,
    profileVisibility: row.profileVisibility,
    showEmail: row.showEmail,
    showConnections: row.showConnections,
    allowMessagesFrom: row.allowMessagesFrom as 'everyone' | 'connections',
    reducedMotion: row.reducedMotion,
    highContrast: row.highContrast,
    compactDensity: row.compactDensity,
    fontSize: row.fontSize as 'normal' | 'large',
    theme: row.theme as 'light' | 'dark' | 'system',
  }
}

export function mapUser(row: UserRow, settings: SettingsRow, skills: string[], industries: string[], experience: ExpRow[], education: EduRow[], counts: { connectionsCount: number; followersCount: number; followingCount: number }) {
  return {
    id: row.id,
    email: row.email,
    fullName: row.fullName,
    headline: row.headline,
    bio: row.bio,
    location: { city: row.city, state: row.state, country: row.country },
    avatarUrl: row.avatarUrl,
    coverUrl: row.coverUrl,
    profession: row.profession,
    skills,
    industries,
    profileCompletion: row.profileCompletion,
    verified: row.verified,
    role: row.role,
    openToCollaboration: row.openToCollaboration,
    connectionsCount: counts.connectionsCount,
    followersCount: counts.followersCount,
    followingCount: counts.followingCount,
    experience: experience.map((e) => ({ id: e.id, role: e.role, organization: e.organization, period: e.period, description: e.description ?? undefined })),
    education: education.map((e) => e.entry),
    createdAt: row.createdAt.toISOString(),
    settings: mapSettings(settings),
  }
}

export function mapPost(row: PostRow, topics: string[], media: Array<{ id: string; url: string; name: string; type: 'image' | 'file' }>, reactions: { like: number; insightful: number; celebrate: number }, myReaction: 'like' | 'insightful' | 'celebrate' | null, commentCount: number, sponsored?: { campaignId: string; sponsorName: string; label: 'Sponsored' }) {
  return {
    id: row.id,
    authorId: row.authorId,
    content: row.content,
    media,
    topics,
    visibility: row.visibility,
    reactions,
    myReaction,
    commentCount,
    shareCount: row.shareCount,
    ...(sponsored ? { sponsored } : {}),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export function mapIdea(row: IdeaRow, requiredSkills: string[], collaborationTypes: string[], attachments: Array<{ id: string; url: string; name: string; type: 'image' | 'file' }>, saves: number, sponsored?: { campaignId: string; sponsorName: string; label: 'Sponsored' }) {
  return {
    id: row.id,
    creatorId: row.creatorId,
    title: row.title,
    description: row.description,
    problem: row.problem,
    solution: row.solution,
    category: row.category,
    industry: row.industry,
    targetAudience: row.targetAudience,
    stage: row.stage,
    requiredSkills,
    collaborationTypes,
    location: row.locationCity ? { city: row.locationCity, state: row.locationState || '', country: row.locationCountry || 'Nigeria' } : null,
    remoteFriendly: row.remoteFriendly,
    attachments,
    visibility: row.visibility,
    fundingNeeded: row.fundingAmount != null ? { amount: row.fundingAmount, currency: (row.fundingCurrency || 'NGN') as 'NGN' } : null,
    status: row.status,
    views: row.views,
    saves,
    ...(sponsored ? { sponsored } : {}),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export function mapComment(row: CommentRow) {
  return {
    id: row.id,
    targetType: row.targetType,
    targetId: row.targetId,
    authorId: row.authorId,
    content: row.content,
    parentId: row.parentId,
    likes: row.likes,
    createdAt: row.createdAt.toISOString(),
  }
}

export function mapConnection(row: ConnectionRow) {
  return {
    id: row.id,
    requesterId: row.requesterId,
    recipientId: row.recipientId,
    status: row.status,
    ...(row.message ? { message: row.message } : {}),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export function mapMessage(row: MessageRow, attachments: Array<{ id: string; url: string; name: string; type: 'image' | 'file' }> = [], readAt: Date | null = null) {
  return {
    id: row.id,
    conversationId: row.conversationId,
    senderId: row.senderId,
    body: row.body,
    ...(attachments.length ? { attachments } : {}),
    createdAt: row.createdAt.toISOString(),
    readAt: readAt ? readAt.toISOString() : null,
  }
}

export function mapConversation(row: ConversationRow, participantIds: string[], lastMessage?: ReturnType<typeof mapMessage>) {
  return {
    id: row.id,
    participantIds,
    ...(row.subject ? { subject: row.subject } : {}),
    ...(row.ideaId ? { ideaId: row.ideaId } : {}),
    ...(lastMessage ? { lastMessage } : {}),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export function mapNotification(row: NotificationRow) {
  return {
    id: row.id,
    userId: row.userId,
    type: row.type,
    title: row.title,
    body: row.body,
    ...(row.actorId ? { actorId: row.actorId } : {}),
    ...(row.link ? { link: row.link } : {}),
    read: row.read,
    createdAt: row.createdAt.toISOString(),
  }
}

export function mapSaved(row: SavedRow) {
  return {
    id: row.id,
    userId: row.userId,
    targetType: row.targetType,
    targetId: row.targetId,
    createdAt: row.createdAt.toISOString(),
  }
}

export function mapReport(row: ReportRow) {
  return {
    id: row.id,
    reporterId: row.reporterId,
    targetType: row.targetType,
    targetId: row.targetId,
    reason: row.reason,
    details: row.details,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  }
}

export function mapCampaign(row: CampaignRow) {
  return {
    id: row.id,
    title: row.title,
    sponsorName: row.sponsorName,
    targetType: row.targetType,
    targetId: row.targetId,
    budgetNaira: row.budgetNaira,
    status: row.status,
    startDate: row.startDate.toISOString(),
    endDate: row.endDate.toISOString(),
    impressions: row.impressions,
    clicks: row.clicks,
    createdAt: row.createdAt.toISOString(),
  }
}

export function mapProject(row: ProjectRow, collaboratorIds: string[]) {
  return {
    id: row.id,
    ownerId: row.ownerId,
    title: row.title,
    description: row.description,
    ...(row.ideaId ? { ideaId: row.ideaId } : {}),
    collaboratorIds,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  }
}
