import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
// Resolve from this module so npm workspace commands and compiled startup use
// the same root configuration. Existing deployment environment variables win.
dotenv.config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)), quiet: true });
export const environmentSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    APP_ORIGIN: z
      .string()
      .url()
      .default('http://localhost:5173')
      .refine((value) => {
        const url = new URL(value);
        return ['http:', 'https:'].includes(url.protocol) && url.origin === value;
      }, 'APP_ORIGIN must be an HTTP(S) origin without a trailing slash or path.'),
    JWT_SECRET: z.string().min(32),
    DATABASE_URL: z.string().min(1),
    TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
    SERVE_FRONTEND: z.enum(['true', 'false']).optional(),
    ENABLE_API_DOCS: z.enum(['true', 'false']).optional(),
  })
  .superRefine((value, context) => {
    if (value.NODE_ENV !== 'production') return;
    if (!value.APP_ORIGIN.startsWith('https://'))
      context.addIssue({
        code: 'custom',
        path: ['APP_ORIGIN'],
        message: 'Production requires an HTTPS origin.',
      });
    if (/replace|change.?me|test.only|example/i.test(value.JWT_SECRET))
      context.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message: 'Production requires a generated session secret.',
      });
  });
export const config = environmentSchema.parse(process.env);
export const db = new PrismaClient();
