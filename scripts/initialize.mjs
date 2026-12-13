import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url);
const envPath = new URL('.env', root);
if (!fs.existsSync(envPath)) {
  const template = fs.readFileSync(new URL('.env.example', root), 'utf8');
  fs.writeFileSync(
    envPath,
    template.replace(
      'replace-with-a-random-secret-at-least-32-characters',
      crypto.randomBytes(48).toString('hex'),
    ),
  );
  console.log(`Created ${fileURLToPath(envPath)} with a generated local JWT secret.`);
} else {
  console.log('Existing .env preserved.');
}
console.log('Next: npm run db:generate, start PostgreSQL, npm run db:migrate, npm run dev.');
