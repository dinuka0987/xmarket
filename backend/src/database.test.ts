import { describe, it, expect, afterAll, vi } from 'vitest';
vi.mock('./services/firebase.js', () => ({ verifyFirebaseToken: vi.fn() }));
import { verifyFirebaseToken } from './services/firebase.js';
import request from 'supertest';
import { app } from './app.js';
import { db } from './config/index.js';
const email = `integration-${Date.now()}@example.com`;
const email2 = `integration-other-${Date.now()}@example.com`;
describe.skipIf(!process.env.TEST_DATABASE_URL)('PostgreSQL authenticated flows', () => {
  const agent = request.agent(app),
    other = request.agent(app);
  let watchId = '',
    portfolioId = '';
  afterAll(async () => {
    await db.user.deleteMany({ where: { email: { in: [email, email2] } } });
    await db.$disconnect();
  });
  it('registers users with hashed passwords and HTTP-only cookies', async () => {
    for (const [client, e] of [
      [agent, email],
      [other, email2],
    ] as const) {
      const r = await client
        .post('/api/auth/register')
        .set('Origin', 'http://localhost:5173')
        .send({ name: 'Test User', email: e, password: 'Strong-test-password-123!' });
      expect(r.status).toBe(201);
      expect(r.headers['set-cookie'].join(' ')).toContain('HttpOnly');
      expect(r.body.data.passwordHash).toBeUndefined();
    }
    const user = await db.user.findUniqueOrThrow({ where: { email } });
    expect(user.passwordHash).toContain('$argon2');
  });
  it('persists watchlists and blocks another user', async () => {
    const r = await agent
      .post('/api/watchlists')
      .set('Origin', 'http://localhost:5173')
      .send({ name: 'Research' });
    expect(r.status).toBe(201);
    watchId = r.body.data.id;
    expect(
      (
        await other
          .put('/api/watchlists/' + watchId)
          .set('Origin', 'http://localhost:5173')
          .send({ name: 'Stolen' })
      ).status,
    ).toBe(404);
    await agent
      .post(`/api/watchlists/${watchId}/stocks`)
      .set('Origin', 'http://localhost:5173')
      .send({ symbol: 'AAPL' });
    const lists = await agent.get('/api/watchlists');
    expect(lists.body.data[0].stocks[0].symbol).toBe('AAPL');
  });
  it('records transactions and rejects overselling', async () => {
    portfolioId = (
      await agent
        .post('/api/portfolios')
        .set('Origin', 'http://localhost:5173')
        .send({ name: 'Long term' })
    ).body.data.id;
    const body = {
      symbol: 'AAPL',
      transactionType: 'BUY',
      quantity: 2,
      price: 100,
      transactionDate: '2025-01-01',
    };
    expect(
      (
        await agent
          .post(`/api/portfolios/${portfolioId}/transactions`)
          .set('Origin', 'http://localhost:5173')
          .send(body)
      ).status,
    ).toBe(201);
    expect(
      (
        await agent
          .post(`/api/portfolios/${portfolioId}/transactions`)
          .set('Origin', 'http://localhost:5173')
          .send({ ...body, transactionType: 'SELL', quantity: 3 })
      ).status,
    ).toBe(400);
    expect((await other.get('/api/portfolios/' + portfolioId)).status).toBe(404);
  });
  it('persists alerts', async () => {
    const r = await agent
      .post('/api/alerts')
      .set('Origin', 'http://localhost:5173')
      .send({ symbol: 'AAPL', condition: 'ABOVE', targetPrice: 200 });
    expect(r.status).toBe(201);
    expect((await other.get('/api/alerts')).body.data).toHaveLength(0);
  });
  it('rotates refresh tokens and revokes sessions on logout', async () => {
    expect(
      (await agent.post('/api/auth/refresh').set('Origin', 'http://localhost:5173')).status,
    ).toBe(200);
    expect((await agent.get('/api/auth/me')).status).toBe(200);
    await agent.post('/api/auth/logout').set('Origin', 'http://localhost:5173');
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });
  it('logs back in', async () => {
    const r = await agent
      .post('/api/auth/login')
      .set('Origin', 'http://localhost:5173')
      .send({ email, password: 'Strong-test-password-123!' });
    expect(r.status).toBe(200);
  });
  it('links a verified Firebase identity without losing existing portfolios', async () => {
    vi.mocked(verifyFirebaseToken).mockResolvedValue({
      uid: 'firebase-' + email,
      email,
      email_verified: true,
      name: 'Google Test',
      auth_time: Math.floor(Date.now() / 1000),
    } as Awaited<ReturnType<typeof verifyFirebaseToken>>);
    const r = await agent
      .post('/api/auth/firebase')
      .set('Origin', 'http://localhost:5173')
      .send({ idToken: 'test-fixture-token' });
    expect(r.status).toBe(200);
    expect(r.body.data.email).toBe(email);
    expect(r.body.data.passwordHash).toBeUndefined();
    const user = await db.user.findUniqueOrThrow({ where: { email } });
    expect(user.firebaseUid).toBe('firebase-' + email);
    expect((await agent.get('/api/portfolios')).body.data[0].id).toBe(portfolioId);
  });
  it('does not link an unverified email to an existing account', async () => {
    vi.mocked(verifyFirebaseToken).mockResolvedValue({
      uid: 'unverified-identity',
      email: email2,
      email_verified: false,
    } as Awaited<ReturnType<typeof verifyFirebaseToken>>);
    const r = await agent
      .post('/api/auth/firebase')
      .set('Origin', 'http://localhost:5173')
      .send({ idToken: 'unverified-fixture-token' });
    expect(r.status).toBe(409);
  });
});
