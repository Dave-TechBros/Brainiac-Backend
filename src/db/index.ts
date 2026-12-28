import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { env } from '../config/env.js'
import * as schema from './schema.js'

const { Pool } = pg

function normalizeDatabaseUrl(url: string) {
  try {
    const u = new URL(url)
    const mode = u.searchParams.get('sslmode')
    if (mode && ['prefer', 'require', 'verify-ca'].includes(mode) && !u.searchParams.has('uselibpqcompat')) {
      // Preserve current secure behavior and silence pg v8/v9 sslmode alias warning.
      u.searchParams.set('sslmode', 'verify-full')
      return u.toString()
    }
    return url
  } catch {
    return url
  }
}

export const pool = new Pool({
  connectionString: normalizeDatabaseUrl(env.DATABASE_URL),
  max: env.isTest ? 2 : 10,
})

export const db = drizzle(pool, { schema })

export async function closeDb() {
  await pool.end()
}
