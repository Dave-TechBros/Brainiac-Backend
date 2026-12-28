import request from 'supertest'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { app, resetAndSeed } from './helpers.js'

beforeAll(async () => {
  // migrations assumed applied to test DB
})

beforeEach(async () => {
  await resetAndSeed()
})

describe('auth and core flows', () => {
  it('logs in demo user and returns session', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ email: 'ada@brainiac.ng', password: 'password123' })
    expect(res.status).toBe(200)
    expect(res.body.token).toBeTruthy()
    expect(res.body.user.email).toBe('ada@brainiac.ng')
  })

  it('rejects invalid login', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ email: 'ada@brainiac.ng', password: 'wrongpass' })
    expect(res.status).toBe(401)
    expect(res.body.code).toBe('UNAUTHORIZED')
  })

  it('requires auth for protected routes', async () => {
    const res = await request(app).get('/api/v1/posts')
    expect(res.status).toBe(401)
  })

  it('creates post and lists it', async () => {
    const login = await request(app).post('/api/v1/auth/login').send({ email: 'ada@brainiac.ng', password: 'password123' })
    const token = login.body.token
    const create = await request(app).post('/api/v1/posts').set('Authorization', `Bearer ${token}`).send({ content: 'Hello from test', topics: ['Testing'], visibility: 'public' })
    expect(create.status).toBe(201)
    expect(create.body.content).toContain('Hello from test')
    const list = await request(app).get('/api/v1/posts').set('Authorization', `Bearer ${token}`)
    expect(list.status).toBe(200)
    expect(list.body.items.some((p: any) => p.content.includes('Hello from test'))).toBe(true)
  })

  it('enforces idea ownership for delete', async () => {
    const ada = (await request(app).post('/api/v1/auth/login').send({ email: 'ada@brainiac.ng', password: 'password123' })).body
    const tunde = (await request(app).post('/api/v1/auth/login').send({ email: 'tunde@brainiac.ng', password: 'password123' })).body
    const ideas = await request(app).get('/api/v1/ideas').set('Authorization', `Bearer ${ada.token}`)
    const aminaIdea = ideas.body.items.find((i: any) => i.creatorId !== ada.user.id)
    const del = await request(app).delete(`/api/v1/ideas/${aminaIdea.id}`).set('Authorization', `Bearer ${tunde.token}`)
    expect([403,404]).toContain(del.status)
  })
})
