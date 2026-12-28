import { eq } from 'drizzle-orm'
import { db } from './index.js'
import {
  comments, connections, conversationParticipants, conversations, emailVerificationTokens, ideaAttachments,
  ideaCollaborationTypes, ideaSkills, ideas, messageAttachments, messageReads, messages, notifications,
  passwordResetTokens, postMedia, postReactions, postTopics, posts, projectCollaborators, projects,
  reports, savedItems, sponsoredCampaigns, userEducation, userExperience, userIndustries, userSettings, userSkills, users,
} from './schema.js'
import { hashPassword } from '../lib/password.js'
import { id } from '../lib/ids.js'

const DEMO_PASSWORD = 'password123'

export async function ensureSeedData() {
  const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, 'ada@brainiac.ng')).limit(1)
  if (existing.length) return
  await seedDemoData()
}

export async function resetDatabase() {
  await db.delete(messageReads)
  await db.delete(messageAttachments)
  await db.delete(messages)
  await db.delete(conversationParticipants)
  await db.delete(conversations)
  await db.delete(notifications)
  await db.delete(savedItems)
  await db.delete(comments)
  await db.delete(postReactions)
  await db.delete(postTopics)
  await db.delete(postMedia)
  await db.delete(posts)
  await db.delete(ideaAttachments)
  await db.delete(ideaSkills)
  await db.delete(ideaCollaborationTypes)
  await db.delete(ideas)
  await db.delete(connections)
  await db.delete(reports)
  await db.delete(projectCollaborators)
  await db.delete(projects)
  await db.delete(sponsoredCampaigns)
  await db.delete(passwordResetTokens)
  await db.delete(emailVerificationTokens)
  await db.delete(userExperience)
  await db.delete(userEducation)
  await db.delete(userSkills)
  await db.delete(userIndustries)
  await db.delete(userSettings)
  await db.delete(users)
}

export async function seedDemoData() {
  const now = new Date()
  const ago = (mins: number) => new Date(now.getTime() - mins * 60 * 1000)
  const pw = await hashPassword(DEMO_PASSWORD)
  const adminPw = await hashPassword('password123')

  const demoUsers = [
    { id: 'u-ada', email: 'ada@brainiac.ng', passwordHash: pw, fullName: 'Adaeze Okonkwo', headline: 'Product Designer building useful fintech tools in Lagos', bio: 'I design simple digital products for African businesses.', city: 'Yaba', state: 'Lagos', country: 'Nigeria', avatarUrl: null, coverUrl: null, profession: 'Product Design', profileCompletion: 86, verified: true, role: 'member' as const, openToCollaboration: true, createdAt: ago(60*24*90), updatedAt: now },
    { id: 'u-tunde', email: 'tunde@brainiac.ng', passwordHash: pw, fullName: 'Tunde Adebayo', headline: 'Full-stack engineer helping startups ship faster', bio: 'Engineer focused on practical products.', city: 'Ikeja', state: 'Lagos', country: 'Nigeria', avatarUrl: null, coverUrl: null, profession: 'Software Engineering', profileCompletion: 82, verified: true, role: 'member' as const, openToCollaboration: true, createdAt: ago(60*24*80), updatedAt: now },
    { id: 'u-amina', email: 'amina@brainiac.ng', passwordHash: pw, fullName: 'Amina Bello', headline: 'Agritech founder working on post-harvest cold chain', bio: 'Building cold-chain access for farmers.', city: 'Zaria', state: 'Kaduna', country: 'Nigeria', avatarUrl: null, coverUrl: null, profession: 'Agritech', profileCompletion: 88, verified: true, role: 'member' as const, openToCollaboration: true, createdAt: ago(60*24*70), updatedAt: now },
    { id: 'u-chidi', email: 'chidi@brainiac.ng', passwordHash: pw, fullName: 'Chidi Nwosu', headline: 'Operations lead passionate about logistics in the South-East', bio: 'Operations and logistics.', city: 'Aba', state: 'Abia', country: 'Nigeria', avatarUrl: null, coverUrl: null, profession: 'Operations', profileCompletion: 70, verified: false, role: 'member' as const, openToCollaboration: true, createdAt: ago(60*24*60), updatedAt: now },
    { id: 'u-zainab', email: 'zainab@brainiac.ng', passwordHash: pw, fullName: 'Zainab Yusuf', headline: 'Growth marketer helping Nigerian SMEs find customers', bio: 'Growth and marketing.', city: 'Wuse', state: 'FCT Abuja', country: 'Nigeria', avatarUrl: null, coverUrl: null, profession: 'Marketing', profileCompletion: 75, verified: false, role: 'member' as const, openToCollaboration: true, createdAt: ago(60*24*50), updatedAt: now },
    { id: 'u-kemi', email: 'kemi@brainiac.ng', passwordHash: pw, fullName: 'Kemi Adeyemi', headline: 'Angel investor backing practical African products', bio: 'Investor focused on useful products.', city: 'Lekki', state: 'Lagos', country: 'Nigeria', avatarUrl: null, coverUrl: null, profession: 'Investment', profileCompletion: 80, verified: true, role: 'member' as const, openToCollaboration: true, createdAt: ago(60*24*40), updatedAt: now },
    { id: 'u-emeka', email: 'emeka@brainiac.ng', passwordHash: pw, fullName: 'Emeka Obi', headline: 'Edtech builder focused on vocational skills', bio: 'Building learning products.', city: 'Enugu', state: 'Enugu', country: 'Nigeria', avatarUrl: null, coverUrl: null, profession: 'Edtech', profileCompletion: 73, verified: false, role: 'member' as const, openToCollaboration: true, createdAt: ago(60*24*30), updatedAt: now },
    { id: 'u-tokunbo', email: 'tokunbo@brainiac.ng', passwordHash: adminPw, fullName: 'Tokunbo Balogun', headline: 'Brainiac administrator', bio: 'Platform operations.', city: 'Ikeja', state: 'Lagos', country: 'Nigeria', avatarUrl: null, coverUrl: null, profession: 'Operations', profileCompletion: 90, verified: true, role: 'admin' as const, openToCollaboration: false, createdAt: ago(60*24*120), updatedAt: now },
  ]
  await db.insert(users).values(demoUsers)

  await db.insert(userSettings).values(demoUsers.map((u) => ({
    userId: u.id,
    emailNotifications: true, messageNotifications: true, connectionNotifications: true, ideaDigest: true,
    profileVisibility: 'public' as const, showEmail: false, showConnections: true, allowMessagesFrom: 'everyone',
    reducedMotion: false, highContrast: false, compactDensity: false, fontSize: 'normal', theme: 'system', updatedAt: now,
  })))

  const skills: Record<string, string[]> = {
    'u-ada': ['Product Design', 'UI/UX Design', 'User Research'],
    'u-tunde': ['Full-stack Engineering', 'Mobile Development', 'System Design'],
    'u-amina': ['Agronomy', 'Operations', 'Supply Chain'],
    'u-chidi': ['Operations', 'Logistics', 'Sales & BD'],
    'u-zainab': ['Digital Marketing', 'Brand Strategy', 'Growth'],
    'u-kemi': ['Fundraising', 'Financial Modelling', 'Strategy'],
    'u-emeka': ['Product Management', 'Edtech', 'Community'],
    'u-tokunbo': ['Operations', 'Moderation'],
  }
  await db.insert(userSkills).values(Object.entries(skills).flatMap(([userId, arr]) => arr.map((skill) => ({ userId, skill }))))
  await db.insert(userIndustries).values([
    { userId: 'u-ada', industry: 'Fintech' }, { userId: 'u-ada', industry: 'SaaS' },
    { userId: 'u-tunde', industry: 'Fintech' }, { userId: 'u-tunde', industry: 'Developer Tools' },
    { userId: 'u-amina', industry: 'Agritech' }, { userId: 'u-amina', industry: 'Clean Energy' },
    { userId: 'u-chidi', industry: 'Logistics' }, { userId: 'u-zainab', industry: 'SME' },
    { userId: 'u-kemi', industry: 'Investment' }, { userId: 'u-emeka', industry: 'Edtech' },
  ])
  await db.insert(userExperience).values([
    { id: id('exp'), userId: 'u-ada', role: 'Senior Product Designer', organization: 'Paystack (demo)', period: '2022 - Present', description: 'Designing payment experiences.', sortOrder: 0 },
    { id: id('exp'), userId: 'u-tunde', role: 'Software Engineer', organization: 'Flutterwave (demo)', period: '2021 - Present', description: 'Building APIs.', sortOrder: 0 },
  ])
  await db.insert(userEducation).values([
    { id: id('edu'), userId: 'u-ada', entry: 'B.Sc. Computer Science, University of Lagos', sortOrder: 0 },
    { id: id('edu'), userId: 'u-tunde', entry: 'B.Eng. Electrical Engineering, OAU', sortOrder: 0 },
  ])

  const seedPosts = [
    { id: 'p-1', authorId: 'u-ada', content: 'Building for Nigerian users means designing for trust first. Clear language, visible support, and predictable flows matter more than fancy UI.', visibility: 'public' as const, shareCount: 3, createdAt: ago(180), updatedAt: ago(180) },
    { id: 'p-2', authorId: 'u-tunde', content: 'One lesson from shipping products in Lagos: offline-friendly flows and fast loading screens are not optional. They are core product features.', visibility: 'public' as const, shareCount: 5, createdAt: ago(240), updatedAt: ago(240) },
    { id: 'p-3', authorId: 'u-zainab', content: 'SMEs do not need more dashboards. They need simple tools that help them sell, collect payments, and retain customers.', visibility: 'public' as const, shareCount: 2, createdAt: ago(360), updatedAt: ago(360) },
  ]
  await db.insert(posts).values(seedPosts)
  await db.insert(postTopics).values([
    { postId: 'p-1', topic: 'Product Design' }, { postId: 'p-1', topic: 'Fintech' },
    { postId: 'p-2', topic: 'Engineering' }, { postId: 'p-2', topic: 'Nigeria' },
    { postId: 'p-3', topic: 'SME' }, { postId: 'p-3', topic: 'Growth' },
  ])
  await db.insert(postReactions).values([
    { postId: 'p-1', userId: 'u-tunde', reaction: 'like', createdAt: ago(170) },
    { postId: 'p-1', userId: 'u-amina', reaction: 'insightful', createdAt: ago(160) },
    { postId: 'p-2', userId: 'u-ada', reaction: 'insightful', createdAt: ago(230) },
  ])

  const seedIdeas = [
    { id: 'i-1', creatorId: 'u-amina', title: 'Pay-as-you-go solar kiosks for roadside businesses', description: 'Solar kiosks that let roadside vendors pay small daily amounts for reliable power.', problem: 'Roadside businesses rely on expensive fuel generators.', solution: 'Deploy modular solar kiosks with pay-as-you-go metering and local agent support.', category: 'Clean Energy', industry: 'Energy', targetAudience: 'Roadside vendors and small shops', stage: 'prototype' as const, locationCity: 'Lagos', locationState: 'Lagos', locationCountry: 'Nigeria', remoteFriendly: true, visibility: 'public' as const, fundingAmount: 40000000, fundingCurrency: 'NGN', status: 'open' as const, views: 142, createdAt: ago(60*24*5), updatedAt: ago(60*24*2) },
    { id: 'i-2', creatorId: 'u-chidi', title: 'Shared solar cold-chain hubs for smallholder farmers', description: 'Community cold rooms near farm clusters, booked by crate and paid with mobile money.', problem: 'Farmers lose produce because there is no affordable cold storage.', solution: 'Build shared solar cold rooms with simple booking and pickup tracking.', category: 'Agritech', industry: 'Agriculture', targetAudience: 'Smallholder farmers and produce aggregators', stage: 'mvp' as const, locationCity: 'Zaria', locationState: 'Kaduna', locationCountry: 'Nigeria', remoteFriendly: false, visibility: 'public' as const, fundingAmount: 18000000, fundingCurrency: 'NGN', status: 'open' as const, views: 98, createdAt: ago(60*24*8), updatedAt: ago(60*24*1) },
    { id: 'i-3', creatorId: 'u-emeka', title: 'Mobile-first apprenticeship marketplace for technicians', description: 'A platform connecting young technicians to verified apprenticeships and mentors.', problem: 'Skilled technicians struggle to find structured apprenticeships.', solution: 'Match apprentices with verified workshops and track progress.', category: 'Edtech', industry: 'Education', targetAudience: 'Young technicians and workshops', stage: 'concept' as const, locationCity: 'Enugu', locationState: 'Enugu', locationCountry: 'Nigeria', remoteFriendly: true, visibility: 'public' as const, fundingAmount: 7000000, fundingCurrency: 'NGN', status: 'in_discussion' as const, views: 54, createdAt: ago(60*24*12), updatedAt: ago(60*24*3) },
  ]
  await db.insert(ideas).values(seedIdeas)
  await db.insert(ideaSkills).values([
    { ideaId: 'i-1', skill: 'Hardware' }, { ideaId: 'i-1', skill: 'Operations' }, { ideaId: 'i-1', skill: 'Sales & BD' },
    { ideaId: 'i-2', skill: 'Operations' }, { ideaId: 'i-2', skill: 'Cold Chain' }, { ideaId: 'i-2', skill: 'Mobile Development' },
    { ideaId: 'i-3', skill: 'Product Management' }, { ideaId: 'i-3', skill: 'Community' },
  ])
  await db.insert(ideaCollaborationTypes).values([
    { ideaId: 'i-1', collaborationType: 'investor' }, { ideaId: 'i-1', collaborationType: 'distribution' },
    { ideaId: 'i-2', collaborationType: 'investor' }, { ideaId: 'i-2', collaborationType: 'developer' },
    { ideaId: 'i-3', collaborationType: 'developer' }, { ideaId: 'i-3', collaborationType: 'mentor' },
  ])

  await db.insert(connections).values([
    { id: 'cn-1', requesterId: 'u-ada', recipientId: 'u-tunde', status: 'accepted', createdAt: ago(60*24*10), updatedAt: ago(60*24*9) },
    { id: 'cn-2', requesterId: 'u-amina', recipientId: 'u-ada', status: 'pending', message: 'Would love to connect.', createdAt: ago(60*24*2), updatedAt: ago(60*24*2) },
  ])

  await db.insert(conversations).values([
    { id: 'conv-1', subject: null, ideaId: null, createdAt: ago(120), updatedAt: ago(20) },
  ])
  await db.insert(conversationParticipants).values([
    { conversationId: 'conv-1', userId: 'u-ada', joinedAt: ago(120) },
    { conversationId: 'conv-1', userId: 'u-tunde', joinedAt: ago(120) },
  ])
  await db.insert(messages).values([
    { id: 'm-1', conversationId: 'conv-1', senderId: 'u-tunde', body: 'Hi Adaeze, loved your post about trust in fintech.', createdAt: ago(60) },
    { id: 'm-2', conversationId: 'conv-1', senderId: 'u-ada', body: 'Thanks Tunde! Happy to chat more.', createdAt: ago(20) },
  ])

  await db.insert(notifications).values([
    { id: 'n-1', userId: 'u-ada', type: 'connection_request', title: 'Amina Bello sent you a connection request', body: 'Would love to connect.', actorId: 'u-amina', link: '/network/requests', read: false, createdAt: ago(60*24*2) },
    { id: 'n-2', userId: 'u-ada', type: 'message', title: 'New message from Tunde Adebayo', body: 'Hi Adaeze, loved your post about trust in fintech.', actorId: 'u-tunde', link: '/messages/conv-1', read: true, createdAt: ago(60) },
  ])

  await db.insert(savedItems).values([
    { id: 's-1', userId: 'u-ada', targetType: 'idea', targetId: 'i-2', createdAt: ago(60*24*1) },
    { id: 's-2', userId: 'u-ada', targetType: 'post', targetId: 'p-2', createdAt: ago(60*24*1) },
  ])

  await db.insert(comments).values([
    { id: 'c-1', targetType: 'post', targetId: 'p-1', authorId: 'u-tunde', content: 'This is so true. Trust is the real UX.', parentId: null, likes: 2, createdAt: ago(150) },
  ])

  await db.insert(projects).values([
    { id: 'pr-1', ownerId: 'u-ada', title: 'Fintech onboarding toolkit', description: 'A toolkit for clearer onboarding flows.', ideaId: null, status: 'planning', createdAt: ago(60*24*3), updatedAt: ago(60*24*3) },
  ])
  await db.insert(projectCollaborators).values([{ projectId: 'pr-1', userId: 'u-tunde' }])

  await db.insert(sponsoredCampaigns).values([
    { id: 'sc-1', title: 'Clean Energy Spotlight', sponsorName: 'SolarWorks Nigeria', targetType: 'idea', targetId: 'i-1', budgetNaira: 250000, status: 'active', startDate: ago(60*24*7), endDate: new Date(now.getTime() + 60*24*14*60*1000), impressions: 1200, clicks: 84, createdAt: ago(60*24*7) },
  ])

  await db.insert(reports).values([
    { id: 'r-1', reporterId: 'u-tunde', targetType: 'post', targetId: 'p-3', reason: 'Spam or misleading content', details: 'Looks promotional.', status: 'open', createdAt: ago(60*24*1), updatedAt: ago(60*24*1) },
  ])
}
