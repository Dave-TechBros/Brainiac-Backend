import { randomBytes, createHash } from 'node:crypto'
import { and, eq, gt, isNull, sql } from 'drizzle-orm'
import { db } from '../../db/index.js'
import { emailVerificationTokens, passwordResetTokens, userEducation, userExperience, userIndustries, userSettings, userSkills, users } from '../../db/schema.js'
import { badRequest, unauthorized } from '../../lib/errors.js'
import { hashPassword, verifyPassword } from '../../lib/password.js'
import { id } from '../../lib/ids.js'
import { signToken } from '../../middleware/auth.js'
import { getUserById } from '../users/service.js'

type LoginInput = { email: string; password: string }
type SignupInput = { fullName: string; email: string; password: string; headline: string; city: string; state: string }

function normalizeEmail(email: string) { return email.trim().toLowerCase() }

function profileCompletion(input: { headline?: string; bio?: string; city?: string; state?: string; profession?: string; skillsCount?: number; industriesCount?: number; experienceCount?: number; educationCount?: number }) {
  const fields = [input.headline, input.bio, input.city, input.state, input.profession]
  const present = fields.filter((v) => Boolean(v && String(v).trim())).length
  const extra = (input.skillsCount ?? 0) > 0 ? 1 : 0
  const extra2 = (input.industriesCount ?? 0) > 0 ? 1 : 0
  const extra3 = (input.experienceCount ?? 0) > 0 ? 1 : 0
  const extra4 = (input.educationCount ?? 0) > 0 ? 1 : 0
  return Math.min(100, 30 + (present + extra + extra2 + extra3 + extra4) * 7)
}

export async function signup(input: SignupInput) {
  const email = normalizeEmail(input.email)
  const [existing] = await db.select({ id: users.id }).from(users).where(sql`lower(${users.email}) = ${email}`).limit(1)
  if (existing) throw badRequest('An account with this email already exists.', { email: 'An account with this email already exists.' })

  const userId = id('u')
  const now = new Date()
  const passwordHash = await hashPassword(input.password)
  const completion = profileCompletion({ headline: input.headline, city: input.city, state: input.state })

  await db.transaction(async (tx) => {
    await tx.insert(users).values({
      id: userId,
      email,
      passwordHash,
      fullName: input.fullName.trim(),
      headline: input.headline.trim(),
      bio: '',
      city: input.city.trim(),
      state: input.state.trim(),
      country: 'Nigeria',
      profession: '',
      profileCompletion: completion,
      verified: false,
      role: 'member',
      openToCollaboration: true,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    })
    await tx.insert(userSettings).values({ userId, updatedAt: now })
  })

  const user = await getUserById(userId, userId, 'member')
  const token = signToken({ id: user.id, role: user.role, email: user.email })
  await createEmailVerificationToken(userId)
  return { token, user }
}

export async function login(input: LoginInput) {
  const email = normalizeEmail(input.email)
  const [row] = await db.select().from(users).where(sql`lower(${users.email}) = ${email}`).limit(1)
  if (!row) throw unauthorized('Invalid email or password.')
  if (row.status !== 'active') throw unauthorized('This account is not active.')
  const ok = await verifyPassword(input.password, row.passwordHash)
  if (!ok) throw unauthorized('Invalid email or password.')
  const user = await getUserById(row.id, row.id, row.role)
  const token = signToken({ id: row.id, role: row.role, email: row.email })
  return { token, user }
}

export async function me(userId: string, role: 'member' | 'admin' = 'member') {
  return getUserById(userId, userId, role)
}

export async function requestPasswordReset(emailRaw: string) {
  const email = normalizeEmail(emailRaw)
  const [row] = await db.select({ id: users.id }).from(users).where(sql`lower(${users.email}) = ${email}`).limit(1)
  if (row) {
    const token = randomBytes(32).toString('hex')
    const tokenHash = createHash('sha256').update(token).digest('hex')
    await db.insert(passwordResetTokens).values({
      id: id('prt'),
      userId: row.id,
      tokenHash,
      expiresAt: new Date(Date.now() + 1000 * 60 * 30),
      createdAt: new Date(),
    })
    // In production, send token via email provider. We intentionally do not return token.
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[password-reset] user=${row.id} token=${token}`)
    }
  }
  return { message: `If an account exists for ${emailRaw}, a recovery link has been sent. (Demo mode: no email is dispatched.)` }
}

export async function createEmailVerificationToken(userId: string) {
  const token = randomBytes(32).toString('hex')
  const tokenHash = createHash('sha256').update(token).digest('hex')
  await db.insert(emailVerificationTokens).values({
    id: id('evt'),
    userId,
    tokenHash,
    expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
    createdAt: new Date(),
  })
  if (process.env.NODE_ENV !== 'production') {
    console.log(`[email-verification] user=${userId} token=${token}`)
  }
  return token
}

export async function verifyEmail(token: string) {
  const tokenHash = createHash('sha256').update(token).digest('hex')
  const [row] = await db.select().from(emailVerificationTokens).where(and(eq(emailVerificationTokens.tokenHash, tokenHash), isNull(emailVerificationTokens.usedAt), gt(emailVerificationTokens.expiresAt, new Date()))).limit(1)
  if (!row) throw badRequest('Invalid or expired verification token.')
  await db.transaction(async (tx) => {
    await tx.update(emailVerificationTokens).set({ usedAt: new Date() }).where(eq(emailVerificationTokens.id, row.id))
    await tx.update(users).set({ emailVerifiedAt: new Date(), verified: true, updatedAt: new Date() }).where(eq(users.id, row.userId))
  })
  return { message: 'Email verified successfully.' }
}
