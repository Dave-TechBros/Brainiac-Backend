import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { app, resetAndSeed } from './helpers.js'

async function login(email: string, password = 'password123') {
  const res = await request(app).post('/api/v1/auth/login').send({ email, password })
  expect(res.status).toBe(200)
  return res.body as { token: string; user: any }
}

beforeEach(async () => {
  await resetAndSeed()
})

describe('API contract smoke', () => {
  it('signup/login/me works', async () => {
    const signup = await request(app).post('/api/v1/auth/signup').send({
      fullName: 'Test User', email: 'testuser@brainiac.ng', password: 'password123', headline: 'Builder', city: 'Lagos', state: 'Lagos'
    })
    expect(signup.status).toBe(201)
    expect(signup.body.token).toBeTruthy()
    const me = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${signup.body.token}`)
    expect(me.status).toBe(200)
    expect(me.body.email).toBe('testuser@brainiac.ng')
  })

  it('posts CRUD + reaction', async () => {
    const ada = await login('ada@brainiac.ng')
    const created = await request(app).post('/api/v1/posts').set('Authorization', `Bearer ${ada.token}`).send({ content: 'Contract post', topics: ['Test'], visibility: 'public' })
    expect(created.status).toBe(201)
    const reacted = await request(app).put(`/api/v1/posts/${created.body.id}/reactions`).set('Authorization', `Bearer ${ada.token}`).send({ reaction: 'like' })
    expect(reacted.status).toBe(200)
    expect(reacted.body.myReaction).toBe('like')
    const got = await request(app).get(`/api/v1/posts/${created.body.id}`).set('Authorization', `Bearer ${ada.token}`)
    expect(got.status).toBe(200)
    const del = await request(app).delete(`/api/v1/posts/${created.body.id}`).set('Authorization', `Bearer ${ada.token}`)
    expect(del.status).toBe(204)
  })

  it('ideas create/list/get', async () => {
    const ada = await login('ada@brainiac.ng')
    const created = await request(app).post('/api/v1/ideas').set('Authorization', `Bearer ${ada.token}`).send({
      title: 'Solar cold room network',
      description: 'A practical cold room network for markets.',
      problem: 'Food spoilage causes major losses for vendors daily.',
      solution: 'Shared solar cold rooms with affordable subscription plans.',
      category: 'Clean Energy',
      industry: 'Energy',
      targetAudience: 'Market vendors',
      stage: 'prototype',
      requiredSkills: ['Operations'],
      collaborationTypes: ['investor'],
      location: { city: 'Lagos', state: 'Lagos', country: 'Nigeria' },
      remoteFriendly: true,
      attachments: [],
      visibility: 'public',
      fundingNeeded: { amount: 5000000, currency: 'NGN' }
    })
    expect(created.status).toBe(201)
    const list = await request(app).get('/api/v1/ideas?page=1&pageSize=10').set('Authorization', `Bearer ${ada.token}`)
    expect(list.status).toBe(200)
    expect(Array.isArray(list.body.items)).toBe(true)
    const got = await request(app).get(`/api/v1/ideas/${created.body.id}`).set('Authorization', `Bearer ${ada.token}`)
    expect(got.status).toBe(200)
    expect(got.body.title).toContain('Solar cold room')
  })

  it('comments/messages/notifications/saved flow', async () => {
    const ada = await login('ada@brainiac.ng')
    const tunde = await login('tunde@brainiac.ng')
    const post = (await request(app).get('/api/v1/posts').set('Authorization', `Bearer ${ada.token}`)).body.items[0]
    const comment = await request(app).post(`/api/v1/posts/${post.id}/comments`).set('Authorization', `Bearer ${tunde.token}`).send({ content: 'Nice post' })
    expect(comment.status).toBe(201)
    const msg = await request(app).post('/api/v1/messages').set('Authorization', `Bearer ${tunde.token}`).send({ recipientId: ada.user.id, body: 'Hello Ada' })
    expect(msg.status).toBe(201)
    const convs = await request(app).get('/api/v1/conversations').set('Authorization', `Bearer ${ada.token}`)
    expect(convs.status).toBe(200)
    expect(convs.body.length).toBeGreaterThan(0)
    const notifs = await request(app).get('/api/v1/notifications').set('Authorization', `Bearer ${ada.token}`)
    expect(notifs.status).toBe(200)
    const saved = await request(app).post('/api/v1/saved').set('Authorization', `Bearer ${ada.token}`).send({ targetType: 'post', targetId: post.id })
    expect([200,201]).toContain(saved.status)
    const check = await request(app).get(`/api/v1/saved/check?targetType=post&targetId=${post.id}`).set('Authorization', `Bearer ${ada.token}`)
    expect(check.status).toBe(200)
    expect(check.body).toBe(true)
  })

  it('admin reports endpoint requires admin', async () => {
    const ada = await login('ada@brainiac.ng')
    const admin = await login('tokunbo@brainiac.ng')
    const forbidden = await request(app).get('/api/v1/admin/reports').set('Authorization', `Bearer ${ada.token}`)
    expect(forbidden.status).toBe(403)
    const ok = await request(app).get('/api/v1/admin/reports').set('Authorization', `Bearer ${admin.token}`)
    expect(ok.status).toBe(200)
    expect(Array.isArray(ok.body)).toBe(true)
  })
})
