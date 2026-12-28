import type { Server } from 'node:http'
import { WebSocketServer, WebSocket } from 'ws'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'

type Client = WebSocket & { userId?: string }

let wss: WebSocketServer | null = null

export function attachWebSocketServer(server: Server) {
  wss = new WebSocketServer({ server, path: env.WS_PATH })

  wss.on('connection', (socket: Client, req) => {
    try {
      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
      const token = url.searchParams.get('token') || (req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : null)
      if (!token) {
        socket.close(1008, 'Unauthorized')
        return
      }
      const payload = jwt.verify(token, env.JWT_SECRET) as { sub: string }
      socket.userId = payload.sub
      socket.send(JSON.stringify({ type: 'connected', payload: { userId: payload.sub } }))
    } catch {
      socket.close(1008, 'Unauthorized')
    }
  })
}

export function emitToUser(userId: string, type: string, payload: unknown) {
  if (!wss) return
  const message = JSON.stringify({ type, payload })
  for (const client of wss.clients) {
    const c = client as Client
    if (c.readyState === WebSocket.OPEN && c.userId === userId) c.send(message)
  }
}
