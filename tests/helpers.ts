import { beforeAll, beforeEach } from 'vitest'
import { createApp } from '../src/app.js'
import { resetDatabase, seedDemoData } from '../src/db/seed.js'

export const app = createApp()

export async function resetAndSeed() {
  await resetDatabase()
  await seedDemoData()
}
