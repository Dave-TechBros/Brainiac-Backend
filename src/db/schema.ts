import { relations, sql } from 'drizzle-orm'
import {
  boolean, index, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex, varchar,
} from 'drizzle-orm/pg-core'

export const roleEnum = pgEnum('user_role', ['member', 'admin'])
export const visibilityEnum = pgEnum('visibility', ['public', 'connections'])
export const reactionTypeEnum = pgEnum('reaction_type', ['like', 'insightful', 'celebrate'])
export const developmentStageEnum = pgEnum('development_stage', ['concept', 'prototype', 'mvp', 'launched', 'scaling'])
export const collaborationTypeEnum = pgEnum('collaboration_type', ['co-founder', 'investor', 'developer', 'designer', 'mentor', 'strategic-partner', 'distribution'])
export const connectionStatusEnum = pgEnum('connection_status', ['pending', 'accepted', 'rejected', 'blocked'])
export const targetTypeEnum = pgEnum('target_type', ['post', 'idea', 'user'])
export const commentTargetTypeEnum = pgEnum('comment_target_type', ['post', 'idea'])
export const savedTargetTypeEnum = pgEnum('saved_target_type', ['post', 'idea'])
export const reportStatusEnum = pgEnum('report_status', ['open', 'reviewing', 'resolved', 'dismissed'])
export const notificationTypeEnum = pgEnum('notification_type', ['connection_request', 'connection_accepted', 'comment', 'reaction', 'message', 'idea_saved', 'mention', 'system'])
export const ideaStatusEnum = pgEnum('idea_status', ['open', 'in_discussion', 'closed'])
export const projectStatusEnum = pgEnum('project_status', ['planning', 'active', 'completed'])
export const campaignStatusEnum = pgEnum('campaign_status', ['active', 'paused', 'ended'])
export const mediaTypeEnum = pgEnum('media_type', ['image', 'file'])
export const userStatusEnum = pgEnum('user_status', ['active', 'suspended', 'deactivated'])

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  email: varchar('email', { length: 320 }).notNull(),
  passwordHash: text('password_hash').notNull(),
  fullName: varchar('full_name', { length: 120 }).notNull(),
  headline: varchar('headline', { length: 160 }).notNull().default('New member on Brainiac'),
  bio: text('bio').notNull().default(''),
  city: varchar('city', { length: 120 }).notNull().default('Lagos'),
  state: varchar('state', { length: 120 }).notNull().default('Lagos'),
  country: varchar('country', { length: 120 }).notNull().default('Nigeria'),
  avatarUrl: text('avatar_url'),
  coverUrl: text('cover_url'),
  profession: varchar('profession', { length: 120 }).notNull().default(''),
  profileCompletion: integer('profile_completion').notNull().default(35),
  verified: boolean('verified').notNull().default(false),
  role: roleEnum('role').notNull().default('member'),
  status: userStatusEnum('status').notNull().default('active'),
  openToCollaboration: boolean('open_to_collaboration').notNull().default(true),
  emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  emailUnique: uniqueIndex('users_email_unique').on(sql`lower(${t.email})`),
  createdAtIdx: index('users_created_at_idx').on(t.createdAt),
}))

export const userSettings = pgTable('user_settings', {
  userId: text('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  emailNotifications: boolean('email_notifications').notNull().default(true),
  messageNotifications: boolean('message_notifications').notNull().default(true),
  connectionNotifications: boolean('connection_notifications').notNull().default(true),
  ideaDigest: boolean('idea_digest').notNull().default(true),
  profileVisibility: visibilityEnum('profile_visibility').notNull().default('public'),
  showEmail: boolean('show_email').notNull().default(false),
  showConnections: boolean('show_connections').notNull().default(true),
  allowMessagesFrom: varchar('allow_messages_from', { length: 20 }).notNull().default('everyone'),
  reducedMotion: boolean('reduced_motion').notNull().default(false),
  highContrast: boolean('high_contrast').notNull().default(false),
  compactDensity: boolean('compact_density').notNull().default(false),
  fontSize: varchar('font_size', { length: 20 }).notNull().default('normal'),
  theme: varchar('theme', { length: 20 }).notNull().default('system'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const userSkills = pgTable('user_skills', {
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  skill: varchar('skill', { length: 80 }).notNull(),
}, (t) => ({
  pk: primaryKey({ columns: [t.userId, t.skill] }),
  skillIdx: index('user_skills_skill_idx').on(t.skill),
}))

export const userIndustries = pgTable('user_industries', {
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  industry: varchar('industry', { length: 120 }).notNull(),
}, (t) => ({
  pk: primaryKey({ columns: [t.userId, t.industry] }),
}))

export const userExperience = pgTable('user_experience', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  role: varchar('role', { length: 160 }).notNull(),
  organization: varchar('organization', { length: 160 }).notNull(),
  period: varchar('period', { length: 120 }).notNull(),
  description: text('description'),
  sortOrder: integer('sort_order').notNull().default(0),
})

export const userEducation = pgTable('user_education', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  entry: varchar('entry', { length: 240 }).notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
})

export const posts = pgTable('posts', {
  id: text('id').primaryKey(),
  authorId: text('author_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  content: text('content').notNull(),
  visibility: visibilityEnum('visibility').notNull().default('public'),
  shareCount: integer('share_count').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  authorIdx: index('posts_author_idx').on(t.authorId),
  createdIdx: index('posts_created_idx').on(t.createdAt),
}))

export const postTopics = pgTable('post_topics', {
  postId: text('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
  topic: varchar('topic', { length: 80 }).notNull(),
}, (t) => ({
  pk: primaryKey({ columns: [t.postId, t.topic] }),
  topicIdx: index('post_topics_topic_idx').on(t.topic),
}))

export const postReactions = pgTable('post_reactions', {
  postId: text('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  reaction: reactionTypeEnum('reaction').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  pk: primaryKey({ columns: [t.postId, t.userId] }),
}))

export const ideas = pgTable('ideas', {
  id: text('id').primaryKey(),
  creatorId: text('creator_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 160 }).notNull(),
  description: text('description').notNull(),
  problem: text('problem').notNull(),
  solution: text('solution').notNull(),
  category: varchar('category', { length: 120 }).notNull(),
  industry: varchar('industry', { length: 120 }).notNull(),
  targetAudience: text('target_audience').notNull(),
  stage: developmentStageEnum('stage').notNull(),
  locationCity: varchar('location_city', { length: 120 }),
  locationState: varchar('location_state', { length: 120 }),
  locationCountry: varchar('location_country', { length: 120 }),
  remoteFriendly: boolean('remote_friendly').notNull().default(false),
  visibility: visibilityEnum('visibility').notNull().default('public'),
  fundingAmount: integer('funding_amount'),
  fundingCurrency: varchar('funding_currency', { length: 8 }),
  status: ideaStatusEnum('status').notNull().default('open'),
  views: integer('views').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  creatorIdx: index('ideas_creator_idx').on(t.creatorId),
  createdIdx: index('ideas_created_idx').on(t.createdAt),
  categoryIdx: index('ideas_category_idx').on(t.category),
  stageIdx: index('ideas_stage_idx').on(t.stage),
}))
export const ideaSkills = pgTable('idea_skills', {
  ideaId: text('idea_id').notNull().references(() => ideas.id, { onDelete: 'cascade' }),
  skill: varchar('skill', { length: 80 }).notNull(),
}, (t) => ({ pk: primaryKey({ columns: [t.ideaId, t.skill] }) }))

export const ideaCollaborationTypes = pgTable('idea_collaboration_types', {
  ideaId: text('idea_id').notNull().references(() => ideas.id, { onDelete: 'cascade' }),
  collaborationType: collaborationTypeEnum('collaboration_type').notNull(),
}, (t) => ({ pk: primaryKey({ columns: [t.ideaId, t.collaborationType] }) }))

export const comments = pgTable('comments', {
  id: text('id').primaryKey(),
  targetType: commentTargetTypeEnum('target_type').notNull(),
  targetId: text('target_id').notNull(),
  authorId: text('author_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  content: text('content').notNull(),
  parentId: text('parent_id'),
  likes: integer('likes').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  targetIdx: index('comments_target_idx').on(t.targetType, t.targetId),
  authorIdx: index('comments_author_idx').on(t.authorId),
}))

export const connections = pgTable('connections', {
  id: text('id').primaryKey(),
  requesterId: text('requester_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  recipientId: text('recipient_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  status: connectionStatusEnum('status').notNull().default('pending'),
  message: text('message'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  pairIdx: index('connections_pair_idx').on(t.requesterId, t.recipientId),
  recipientIdx: index('connections_recipient_idx').on(t.recipientId),
}))

export const conversations = pgTable('conversations', {
  id: text('id').primaryKey(),
  subject: varchar('subject', { length: 200 }),
  ideaId: text('idea_id').references(() => ideas.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({ updatedIdx: index('conversations_updated_idx').on(t.updatedAt) }))

export const conversationParticipants = pgTable('conversation_participants', {
  conversationId: text('conversation_id').notNull().references(() => conversations.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  joinedAt: timestamp('joined_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  pk: primaryKey({ columns: [t.conversationId, t.userId] }),
  userIdx: index('conversation_participants_user_idx').on(t.userId),
}))

export const messages = pgTable('messages', {
  id: text('id').primaryKey(),
  conversationId: text('conversation_id').notNull().references(() => conversations.id, { onDelete: 'cascade' }),
  senderId: text('sender_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  body: text('body').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  convIdx: index('messages_conversation_idx').on(t.conversationId),
  createdIdx: index('messages_created_idx').on(t.createdAt),
}))

export const messageAttachments = pgTable('message_attachments', {
  id: text('id').primaryKey(),
  messageId: text('message_id').notNull().references(() => messages.id, { onDelete: 'cascade' }),
  url: text('url').notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  type: mediaTypeEnum('type').notNull(),
})

export const messageReads = pgTable('message_reads', {
  messageId: text('message_id').notNull().references(() => messages.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  readAt: timestamp('read_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({ pk: primaryKey({ columns: [t.messageId, t.userId] }) }))

export const notifications = pgTable('notifications', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  type: notificationTypeEnum('type').notNull(),
  title: varchar('title', { length: 200 }).notNull(),
  body: text('body').notNull(),
  actorId: text('actor_id').references(() => users.id, { onDelete: 'set null' }),
  link: text('link'),
  read: boolean('read').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  userIdx: index('notifications_user_idx').on(t.userId),
  createdIdx: index('notifications_created_idx').on(t.createdAt),
}))

export const savedItems = pgTable('saved_items', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  targetType: savedTargetTypeEnum('target_type').notNull(),
  targetId: text('target_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  userTargetUnique: uniqueIndex('saved_items_user_target_unique').on(t.userId, t.targetType, t.targetId),
  userIdx: index('saved_items_user_idx').on(t.userId),
}))

export const reports = pgTable('reports', {
  id: text('id').primaryKey(),
  reporterId: text('reporter_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  targetType: targetTypeEnum('target_type').notNull(),
  targetId: text('target_id').notNull(),
  reason: varchar('reason', { length: 200 }).notNull(),
  details: text('details').notNull().default(''),
  status: reportStatusEnum('status').notNull().default('open'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({ statusIdx: index('reports_status_idx').on(t.status) }))

export const sponsoredCampaigns = pgTable('sponsored_campaigns', {
  id: text('id').primaryKey(),
  title: varchar('title', { length: 200 }).notNull(),
  sponsorName: varchar('sponsor_name', { length: 200 }).notNull(),
  targetType: savedTargetTypeEnum('target_type').notNull(),
  targetId: text('target_id').notNull(),
  budgetNaira: integer('budget_naira').notNull(),
  status: campaignStatusEnum('status').notNull().default('active'),
  startDate: timestamp('start_date', { withTimezone: true }).notNull(),
  endDate: timestamp('end_date', { withTimezone: true }).notNull(),
  impressions: integer('impressions').notNull().default(0),
  clicks: integer('clicks').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({ statusIdx: index('sponsored_campaigns_status_idx').on(t.status) }))

export const projects = pgTable('projects', {
  id: text('id').primaryKey(),
  ownerId: text('owner_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 160 }).notNull(),
  description: text('description').notNull(),
  ideaId: text('idea_id').references(() => ideas.id, { onDelete: 'set null' }),
  status: projectStatusEnum('status').notNull().default('planning'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({ ownerIdx: index('projects_owner_idx').on(t.ownerId) }))

export const projectCollaborators = pgTable('project_collaborators', {
  projectId: text('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
}, (t) => ({ pk: primaryKey({ columns: [t.projectId, t.userId] }) }))

export const postMedia = pgTable('post_media', {
  id: text('id').primaryKey(),
  postId: text('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
  url: text('url').notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  type: mediaTypeEnum('type').notNull(),
})

export const ideaAttachments = pgTable('idea_attachments', {
  id: text('id').primaryKey(),
  ideaId: text('idea_id').notNull().references(() => ideas.id, { onDelete: 'cascade' }),
  url: text('url').notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  type: mediaTypeEnum('type').notNull(),
})

export const passwordResetTokens = pgTable('password_reset_tokens', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({ userIdx: index('password_reset_tokens_user_idx').on(t.userId) }))

export const emailVerificationTokens = pgTable('email_verification_tokens', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})
