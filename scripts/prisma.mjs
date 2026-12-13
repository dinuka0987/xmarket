import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = new URL('../', import.meta.url);
const envPath = fileURLToPath(new URL('.env', root));
if (existsSync(envPath)) process.loadEnvFile(envPath);

// npm ci may install Prisma inside the backend workspace instead of hoisting it
// to root/node_modules. Resolve it from its owning package in either layout.
const backendRequire = createRequire(new URL('backend/package.json', root));
const cli = backendRequire.resolve('prisma/build/index.js');
const schema = fileURLToPath(new URL('backend/prisma/schema.prisma', root));
const result = spawnSync(process.execPath, [cli, ...process.argv.slice(2), '--schema', schema], {
  cwd: fileURLToPath(root),
  env: process.env,
  stdio: 'inherit',
});
if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}
process.exit(result.status ?? 1);
