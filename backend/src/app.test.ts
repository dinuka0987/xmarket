import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from './app.js';
describe('API boundaries', () => {
  it('treats a missing refresh cookie as an expired session', async () => {
    const r = await request(app).post('/api/auth/refresh').set('Origin', 'http://localhost:5173');
    expect(r.status).toBe(401);
  });
  it('returns a validation error for malformed JSON', async () => {
    const r = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'http://localhost:5173')
      .set('Content-Type', 'application/json')
      .send('{invalid');
    expect(r.status).toBe(400);
    expect(r.body.error.message).toContain('valid JSON');
  });
  it('reports configuration without exposing credentials', async () => {
    const r = await request(app).get('/api/health');
    expect(r.status).toBe(200);
    expect(JSON.stringify(r.body)).not.toContain(process.env.JWT_SECRET);
  });
  it('requires authentication for private resources', async () => {
    for (const path of [
      '/api/watchlists',
      '/api/portfolios',
      '/api/alerts',
      '/api/settings',
      '/api/notifications',
    ])
      expect((await request(app).get(path)).status).toBe(401);
  });
  it('blocks cross-origin state changes', async () => {
    const r = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'https://evil.example')
      .send({});
    expect(r.status).toBe(403);
  });
  it('validates registration before database access', async () => {
    const r = await request(app)
      .post('/api/auth/register')
      .set('Origin', 'http://localhost:5173')
      .send({ email: 'bad', password: 'x' });
    expect(r.status).toBe(400);
  });
  it('validates stock symbols', async () =>
    expect((await request(app).get('/api/stocks/invalid!')).status).toBe(400));
  it('protects AI endpoints', async () =>
    expect(
      (
        await request(app)
          .post('/api/ai/chat')
          .set('Origin', 'http://localhost:5173')
          .send({ message: 'test' })
      ).status,
    ).toBe(401));
  it('uses secure response headers', async () => {
    const r = await request(app).get('/api/health');
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.headers['x-powered-by']).toBeUndefined();
  });
});
