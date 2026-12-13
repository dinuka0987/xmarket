import { defineConfig, devices } from '@playwright/test';
import { fileURLToPath } from 'node:url';
const cwd = fileURLToPath(new URL('../', import.meta.url));
const isolated = !!process.env.CI || process.env.XMARKET_E2E_ISOLATED === 'true';
const frontendPort = isolated ? 5175 : 5173;
const backendPort = isolated ? 4005 : 4000;
const origin = `http://localhost:${frontendPort}`;
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  use: { baseURL: origin, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: `npm run dev -w frontend -- --port ${frontendPort}`,
      cwd,
      url: origin,
      reuseExistingServer: !isolated,
      ...(isolated
        ? {
            env: {
              DEV_API_TARGET: `http://localhost:${backendPort}`,
              VITE_FIREBASE_API_KEY: '',
              VITE_FIREBASE_AUTH_DOMAIN: '',
              VITE_FIREBASE_PROJECT_ID: '',
              VITE_FIREBASE_APP_ID: '',
            },
          }
        : {}),
    },
    {
      command: 'npm run dev -w backend',
      cwd,
      url: `http://localhost:${backendPort}/api/health`,
      reuseExistingServer: !isolated,
      ...(isolated
        ? {
            env: {
              PORT: String(backendPort),
              APP_ORIGIN: origin,
              NODE_ENV: 'test',
              FINNHUB_API_KEY: '',
              TWELVE_DATA_API_KEY: '',
              GEMINI_API_KEY: '',
              OPENAI_API_KEY: '',
              FIREBASE_PROJECT_ID: '',
            },
          }
        : {}),
    },
  ],
  timeout: 30000,
});
