import { ensureSeedData } from './seed.js'
import { closeDb } from './index.js'

ensureSeedData().then(async () => {
  console.log('Seed complete')
  await closeDb()
}).catch(async (err) => {
  console.error(err)
  await closeDb()
  process.exit(1)
})
