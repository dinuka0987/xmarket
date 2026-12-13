import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const envFile = resolve(process.argv[2] || '.env.production');
if (existsSync(envFile)) process.loadEnvFile(envFile);
const env = process.env;
const failures = [];
const warnings = [];
const present = (name) => typeof env[name] === 'string' && !!env[name].trim();
const requireValue = (name) => {
  if (!present(name)) failures.push(`${name} is required.`);
};
for (const name of [
  'APP_ORIGIN',
  'JWT_SECRET',
  'DATABASE_URL',
  'REDIS_URL',
  'FINNHUB_API_KEY',
  'TWELVE_DATA_API_KEY',
  'FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_APP_ID',
])
  requireValue(name);
if (env.NODE_ENV !== 'production') failures.push('NODE_ENV must be production.');
try {
  const origin = new URL(env.APP_ORIGIN);
  if (
    origin.protocol !== 'https:' ||
    origin.origin !== env.APP_ORIGIN ||
    /localhost|\.example\.(com|org|net)$/.test(origin.hostname)
  )
    throw new Error();
  if (present('DOMAIN') && origin.hostname !== env.DOMAIN)
    failures.push('DOMAIN must match the hostname in APP_ORIGIN.');
} catch {
  failures.push('APP_ORIGIN must be your public HTTPS origin without a path or trailing slash.');
}
if (
  !present('JWT_SECRET') ||
  env.JWT_SECRET.length < 32 ||
  /replace|change.?me|test.only|example/i.test(env.JWT_SECRET)
)
  failures.push('JWT_SECRET must be a new random secret of at least 32 characters.');
for (const [name, protocols] of [
  ['DATABASE_URL', ['postgres:', 'postgresql:']],
  ['REDIS_URL', ['redis:', 'rediss:']],
]) {
  try {
    const url = new URL(env[name]);
    if (!protocols.includes(url.protocol) || !url.hostname || /replace|example/i.test(url.href))
      throw new Error();
    if (name === 'DATABASE_URL' && (!url.username || !url.password)) throw new Error();
  } catch {
    failures.push(`${name} must be a valid production connection URL.`);
  }
}
if (
  present('POSTGRES_PASSWORD') &&
  (env.POSTGRES_PASSWORD.length < 20 || /replace|example/i.test(env.POSTGRES_PASSWORD))
)
  failures.push('POSTGRES_PASSWORD must be a new password of at least 20 characters.');
if (!['gemini', 'openai'].includes(env.AI_PROVIDER))
  failures.push('AI_PROVIDER must be gemini or openai.');
else requireValue(env.AI_PROVIDER === 'gemini' ? 'GEMINI_API_KEY' : 'OPENAI_API_KEY');
if (env.FIREBASE_PROJECT_ID !== env.VITE_FIREBASE_PROJECT_ID)
  failures.push('Browser and server Firebase project IDs must match.');
if (
  !present('GOOGLE_APPLICATION_CREDENTIALS') &&
  !(present('FIREBASE_CLIENT_EMAIL') && present('FIREBASE_PRIVATE_KEY'))
)
  failures.push(
    'Firebase Admin needs a mounted service-account file or its email and private key.',
  );
if (!present('SMTP_HOST'))
  warnings.push(
    'SMTP is missing: native-account recovery and verification emails are unavailable.',
  );
if (env.ENABLE_API_DOCS === 'true')
  warnings.push('Interactive developer API documentation is enabled.');
if (Number(env.TRUST_PROXY || 0) !== 1)
  warnings.push('For the included reverse proxy, set TRUST_PROXY=1.');
if (env.SERVE_FRONTEND === 'false')
  warnings.push('A separate frontend host must proxy both /api and /ws.');
for (const warning of warnings) console.warn(`NOTICE: ${warning}`);
for (const failure of failures) console.error(`FAIL: ${failure}`);
if (failures.length) {
  console.error(
    `Production configuration needs ${failures.length} correction(s). No secrets were printed.`,
  );
  process.exitCode = 1;
} else {
  console.log(
    'Production configuration checks passed. Verify Firebase authorized domains, HTTPS, provider access and backups on the deployed host.',
  );
}
