import { describe, expect, it } from 'vitest';
import { environmentSchema } from './index.js';

const production = {
  NODE_ENV: 'production',
  APP_ORIGIN: 'https://app.xmarket.test',
  DATABASE_URL: 'postgresql://user:password@db/xmarket',
  JWT_SECRET: '8b7b984f2fdd5dd084ef4fa56cf3f9dd7fa3b12acdf75315379c66591d06f8d1',
};
describe('production startup configuration', () => {
  it('requires HTTPS so secure session cookies can work', () => {
    expect(environmentSchema.safeParse(production).success).toBe(true);
    expect(
      environmentSchema.safeParse({ ...production, APP_ORIGIN: 'http://app.xmarket.test' }).success,
    ).toBe(false);
  });
  it('rejects copied example secrets and origins that break origin checks', () => {
    expect(
      environmentSchema.safeParse({
        ...production,
        JWT_SECRET: 'replace-with-a-random-secret-at-least-32-characters',
      }).success,
    ).toBe(false);
    for (const origin of [
      'https://app.xmarket.test/',
      'https://app.xmarket.test/path',
      'ftp://app.xmarket.test',
    ])
      expect(environmentSchema.safeParse({ ...production, APP_ORIGIN: origin }).success).toBe(
        false,
      );
  });
});
