import http from 'node:http'
import { createApp } from './app.js'
import { env } from './config/env.js'
import { closeDb } from './db/index.js'
import { ensureSeedData } from './db/seed.js'
import { attachWebSocketServer } from './realtime/ws.js'

async function main() {
  if (env.seedDemoData) {
    await ensureSeedData().catch((err) => {
      console.warn('Seed skipped/failed:', (err as Error).message)
    })
  }
  const app = createApp()
  const server = http.createServer(app)
  attachWebSocketServer(server)

  server.listen(env.PORT, () => {
    console.log(`Brainiac backend listening on http://localhost:${env.PORT}`)
  })

  const shutdown = async () => {
    server.close(async () => {
      await closeDb()
      process.exit(0)
    })
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
