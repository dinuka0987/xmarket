import { defineConfig } from 'vitest/config';
process.env.JWT_SECRET='test-only-secret-with-at-least-thirty-two-characters';
process.env.DATABASE_URL=process.env.TEST_DATABASE_URL??'postgresql://xmarket:xmarket@localhost:5432/xmarket';
process.env.APP_ORIGIN='http://localhost:5173';
export default defineConfig({test:{fileParallelism:false,exclude:['node_modules/**','dist/**']}});
