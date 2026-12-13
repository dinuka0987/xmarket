import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

export async function smokeDeployment(base, { attempts = 30, delay = 2000 } = {}) {
  const origin = new URL(base).origin;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const response = await fetch(origin + '/api/ready', {
        signal: AbortSignal.timeout(5000),
        redirect: 'error',
      });
      assert.equal(response.status, 200);
      assert.equal((await response.json()).data.status, 'ready');
      break;
    } catch {
      if (attempt === attempts - 1)
        throw new Error('Deployment did not become ready. Check the web service and database.');
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  for (const path of ['/', '/auth', '/portfolio', '/stocks/BRK.B']) {
    const response = await fetch(origin + path, {
      signal: AbortSignal.timeout(10000),
      redirect: 'error',
    });
    assert.equal(response.status, 200, `${path} must load directly.`);
    const html = await response.text();
    assert.match(html, /<title>XMarket/);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.headers.get('cross-origin-opener-policy'), 'same-origin-allow-popups');
    assert.match(
      response.headers.get('content-security-policy') || '',
      /identitytoolkit\.googleapis\.com/,
    );
    if (path === '/') {
      const asset = html.match(/src="(\/assets\/[^\"]+\.js)"/);
      assert.ok(asset, 'The deployed HTML must reference a built application bundle.');
      const bundle = await fetch(origin + asset[1], {
        signal: AbortSignal.timeout(10000),
        redirect: 'error',
      });
      assert.equal(bundle.status, 200);
      assert.match(bundle.headers.get('cache-control'), /immutable/);
    }
  }
  for (const [path, expected] of [
    ['/api/health', 200],
    ['/api/watchlists', 401],
    ['/api/docs', 404],
    ['/assets/missing.js', 404],
  ]) {
    const response = await fetch(origin + path, {
      signal: AbortSignal.timeout(10000),
      redirect: 'error',
    });
    assert.equal(response.status, expected, `${path} returned an unexpected status.`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) throw new Error('Provide the deployed application origin.');
  await smokeDeployment(process.argv[2]);
  console.log(
    'Deployed site passed readiness, navigation, asset, auth and security-header checks.',
  );
}
