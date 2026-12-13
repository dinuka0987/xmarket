import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname, basename, delimiter } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { validateDeployment } from './check-cd.mjs';
import { smokeDeployment } from './smoke-deployment.mjs';

const newImage = 'ghcr.io/test/xmarket@sha256:' + 'b'.repeat(64);
const previousImage = 'ghcr.io/test/xmarket@sha256:' + 'a'.repeat(64);
test('deployment connection checks reject unsafe or incomplete values', () => {
  const valid = {
    DEPLOY_HOST: 'app.test',
    DEPLOY_USER: 'deploy',
    DEPLOY_PORT: '22',
    DEPLOY_PATH: '/opt/xmarket',
    APP_ORIGIN: 'https://app.test',
    RELEASE_IMAGE: newImage,
    DEPLOY_KEY: '-----BEGIN OPENSSH PRIVATE KEY-----\ntest-only\n-----END OPENSSH PRIVATE KEY-----',
    DEPLOY_KNOWN_HOSTS: 'app.test ssh-ed25519 test-only',
  };
  assert.deepEqual(validateDeployment(valid), []);
  for (const [key, value] of [
    ['DEPLOY_HOST', "app.test'; bad"],
    ['DEPLOY_USER', '-root'],
    ['DEPLOY_PATH', '/'],
    ['DEPLOY_PATH', '/opt/../root'],
    ['DEPLOY_PORT', '70000'],
    ['APP_ORIGIN', 'https://app.test/path'],
    ['APP_ORIGIN', 'http://app.test'],
    ['RELEASE_IMAGE', 'ghcr.io/test/xmarket:latest'],
    ['DEPLOY_KEY', ''],
    ['DEPLOY_KNOWN_HOSTS', ''],
  ])
    assert.ok(
      validateDeployment({ ...valid, [key]: value }).length > 0,
      `${key} must be validated.`,
    );
});

test('public smoke checks retry readiness and validate the built application', async () => {
  let readiness = 0;
  let assetAvailable = true;
  const server = createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.url === '/api/ready') {
      res.statusCode = ++readiness === 1 ? 503 : 200;
      res.end(JSON.stringify({ data: { status: 'ready' } }));
    } else if (req.url === '/api/health') res.end('{}');
    else if (req.url === '/api/watchlists') {
      res.statusCode = 401;
      res.end('{}');
    } else if (req.url === '/api/docs' || req.url === '/assets/missing.js') {
      res.statusCode = 404;
      res.end('{}');
    } else if (req.url === '/assets/test.js') {
      res.statusCode = assetAvailable ? 200 : 404;
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.end('/* test fixture */');
    } else {
      res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
      res.setHeader(
        'Content-Security-Policy',
        'connect-src https://identitytoolkit.googleapis.com',
      );
      res.end('<title>XMarket</title><script src="/assets/test.js"></script>');
    }
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    await smokeDeployment(origin, { attempts: 3, delay: 1 });
    assert.equal(readiness, 2);
    assetAvailable = false;
    await assert.rejects(smokeDeployment(origin, { attempts: 1, delay: 1 }));
  } finally {
    await new Promise((resolveClose) => server.close(resolveClose));
  }
});

const bash =
  process.platform === 'win32'
    ? process.env.XMARKET_BASH || 'C:/Program Files/Git/bin/bash.exe'
    : 'bash';
const script = fileURLToPath(new URL('./deploy-production.sh', import.meta.url)).replaceAll(
  '\\',
  '/',
);
for (const scenario of ['success', 'migration', 'health', 'public']) {
  test(
    `deployment ${scenario}: preserve data and handle failed releases`,
    {
      skip:
        process.platform === 'win32' && !existsSync(bash)
          ? 'Install Git Bash or set XMARKET_BASH.'
          : false,
    },
    () => {
      const directory = mkdtempSync(join(tmpdir(), 'xmarket-deploy-test-'));
      try {
        const bin = join(directory, 'bin');
        mkdirSync(bin);
        const command = (name, body) =>
          writeFileSync(join(bin, name), '#!/usr/bin/env bash\nset -eu\n' + body, { mode: 0o755 });
        command(
          'docker',
          `printf '%s|%s\\n' "$XMARKET_IMAGE" "$*" >> "$MOCK_LOG"
if [[ "$MOCK_FAIL" == migration && "$*" == *' run --rm --no-deps migrate' ]]; then exit 1; fi
if [[ "$MOCK_FAIL" == health && "$XMARKET_IMAGE" == "$MOCK_NEW_IMAGE" && "$*" == *'web worker proxy' ]]; then exit 1; fi
exit 0
`,
        );
        command('curl', 'if [[ "$MOCK_FAIL" == public ]]; then printf 503; else printf 200; fi\n');
        command('sleep', 'exit 0\n');
        command('flock', 'exit 0\n');
        // No actual Docker, credentials, network or production files are touched.
        writeFileSync(join(directory, '.env.production'), 'NODE_ENV=production\n');
        writeFileSync(join(directory, '.deployed-image'), previousImage + '\n');
        const log = join(directory, 'commands.log');
        const result = spawnSync(
          bash,
          [
            '-c',
            'export PATH="$MOCK_BIN:$PATH"; exec bash "$@"',
            'xmarket-deployment-test',
            script,
            newImage,
            'https://app.test',
          ],
          {
            cwd: directory,
            encoding: 'utf8',
            timeout: 15000,
            env: {
              ...process.env,
              PATH: bin + delimiter + process.env.PATH,
              MOCK_BIN: bin
                .replaceAll('\\', '/')
                .replace(/^([a-z]):/i, (_, drive) => '/' + drive.toLowerCase()),
              MOCK_LOG: log.replaceAll('\\', '/'),
              MOCK_FAIL: scenario,
              MOCK_NEW_IMAGE: newImage,
            },
          },
        );
        assert.equal(result.error, undefined);
        assert.ok(
          existsSync(log),
          result.stderr || result.stdout || 'Deployment did not reach Docker.',
        );
        const logs = readFileSync(log, 'utf8');
        const deployed = readFileSync(join(directory, '.deployed-image'), 'utf8').trim();
        assert.equal(result.status, scenario === 'success' ? 0 : 1, result.stderr);
        assert.equal(deployed, scenario === 'success' ? newImage : previousImage);
        if (scenario === 'migration')
          assert.ok(
            !logs.includes('web worker proxy'),
            'Do not replace a running app after a failed migration.',
          );
        if (scenario === 'health' || scenario === 'public')
          assert.ok(
            logs.includes(previousImage + '|compose'),
            'Restore the previous application image.',
          );
        assert.ok(!logs.includes('down'), 'Deployment must not tear down data services.');
        assert.ok(!logs.includes('migrate reset'), 'Deployment must never reset the database.');
        if (scenario === 'success') {
          assert.ok(
            logs.indexOf('pull migrate web worker') < logs.indexOf('run --rm --no-deps migrate\n'),
          );
          assert.ok(
            logs.indexOf('run --rm --no-deps migrate\n') < logs.indexOf('web worker proxy'),
          );
        }
      } finally {
        const absolute = resolve(directory);
        assert.equal(dirname(absolute), resolve(tmpdir()));
        assert.ok(basename(absolute).startsWith('xmarket-deploy-test-'));
        rmSync(absolute, { recursive: true, force: true });
      }
    },
  );
}
