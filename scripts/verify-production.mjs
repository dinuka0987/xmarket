import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { randomBytes } from 'node:crypto';
import { smokeDeployment } from './smoke-deployment.mjs';

const testSecret = randomBytes(48).toString('hex');
const deployment = {
  ...process.env,
  NODE_ENV: 'production',
  APP_ORIGIN: 'https://app.xmarket.test',
  DOMAIN: 'app.xmarket.test',
  JWT_SECRET: testSecret,
  DATABASE_URL: 'postgresql://xmarket:valid-password@db:5432/xmarket',
  REDIS_URL: 'redis://redis:6379',
  AI_PROVIDER: 'gemini',
  GEMINI_API_KEY: 'test-provider-key',
  FINNHUB_API_KEY: 'test-market-key',
  TWELVE_DATA_API_KEY: 'test-history-key',
  FIREBASE_PROJECT_ID: 'test-project',
  VITE_FIREBASE_PROJECT_ID: 'test-project',
  VITE_FIREBASE_API_KEY: 'test-web-key',
  VITE_FIREBASE_AUTH_DOMAIN: 'test-project.firebaseapp.com',
  VITE_FIREBASE_APP_ID: 'test-web-app',
  FIREBASE_CLIENT_EMAIL: 'test-service-account',
  FIREBASE_PRIVATE_KEY: 'test-private-key',
  POSTGRES_PASSWORD: randomBytes(24).toString('hex'),
  TRUST_PROXY: '1',
};
for (const valid of [true, false]) {
  const check = spawnSync(
    process.execPath,
    ['scripts/check-production.mjs', '.production-test-not-a-file'],
    {
      env: {
        ...deployment,
        ...(valid
          ? {}
          : {
              APP_ORIGIN: 'http://localhost:5173',
              JWT_SECRET: 'replace-with-a-new-random-secret-at-least-32-characters',
            }),
      },
      encoding: 'utf8',
    },
  );
  assert.equal(
    check.status,
    valid ? 0 : 1,
    'Production preflight must reject copied local/example settings.',
  );
  assert.ok(
    !(check.stdout + check.stderr).includes(testSecret),
    'Preflight must not print secrets.',
  );
}

// Start our own production process; never stop an existing development server.
const reservation = createServer().listen(0, '127.0.0.1');
await once(reservation, 'listening');
const { port } = reservation.address();
await new Promise((resolve) => reservation.close(resolve));
const origin = 'https://app.xmarket.test';
const child = spawn(process.execPath, ['backend/dist/server.js'], {
  env: {
    ...process.env,
    NODE_ENV: 'production',
    PORT: String(port),
    APP_ORIGIN: origin,
    JWT_SECRET: randomBytes(48).toString('hex'),
    DATABASE_URL: process.env.TEST_DATABASE_URL || 'postgresql://test:test@127.0.0.1:1/xmarket',
    SERVE_FRONTEND: 'true',
    ENABLE_API_DOCS: 'false',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
const exited = once(child, 'exit');
let ready = false;
child.stdout.on('data', (chunk) => {
  if (String(chunk).includes('API listening')) ready = true;
});
child.stderr.resume();
try {
  for (let attempt = 0; attempt < 100 && !ready && child.exitCode === null; attempt++)
    await new Promise((resolve) => setTimeout(resolve, 100));
  assert.ok(ready, 'Production server must start with a built frontend.');
  const base = `http://127.0.0.1:${port}`;
  for (const path of ['/', '/auth', '/stocks/AAPL', '/stocks/BRK.B', '/portfolio']) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200, `${path} must support direct navigation.`);
    assert.match(await response.text(), /<title>XMarket/);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.headers.get('cross-origin-opener-policy'), 'same-origin-allow-popups');
    assert.match(
      response.headers.get('content-security-policy'),
      /identitytoolkit\.googleapis\.com/,
    );
  }
  const home = await (await fetch(base)).text();
  const asset = home.match(/src="(\/assets\/[^\"]+\.js)"/)[1];
  const cached = await fetch(base + asset);
  assert.equal(cached.status, 200);
  assert.match(cached.headers.get('cache-control'), /immutable/);
  const missing = await fetch(base + '/assets/missing.js');
  assert.equal(missing.status, 404, 'Missing assets must not return the SPA HTML.');
  for (const path of [
    '/api/health',
    '/api/watchlists',
    '/api/docs',
    '/api/openapi.json',
    '/api/missing',
  ]) {
    const response = await fetch(base + path);
    assert.equal(
      response.status,
      path === '/api/health' ? 200 : path === '/api/watchlists' ? 401 : 404,
    );
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.match(response.headers.get('content-type'), /application\/json/);
  }
  const blocked = await fetch(base + '/api/auth/login', {
    method: 'POST',
    headers: { Origin: 'https://unrelated.test', 'Content-Type': 'application/json' },
    body: '{}',
  });
  assert.equal(blocked.status, 403);
  const validation = await fetch(base + '/api/auth/login', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: '{}',
  });
  assert.equal(validation.status, 400);
  assert.equal((await validation.json()).error.details, undefined);
  if (process.env.TEST_DATABASE_URL) await smokeDeployment(base, { attempts: 3, delay: 100 });
  console.log(
    'Production smoke checks passed: SPA routing, asset caching, API boundaries, private responses, Firebase popup headers and CSP.',
  );
} finally {
  child.kill('SIGTERM');
  await exited;
}
