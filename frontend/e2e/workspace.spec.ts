import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
async function registerAccount(page: Page) {
  await page.goto('/auth?mode=register');
  await page.getByLabel('Full name').fill('Browser Test');
  await page
    .getByLabel('Email address')
    .fill(`e2e-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`);
  await page.getByLabel('Password', { exact: true }).fill('Strong-browser-password-123!');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Market overview.' })).toBeVisible();
}
// Browser tests exercise our UI and persistence without using paid provider quotas.
// More specific chart/search fixtures below override these unavailable responses.
test.beforeEach(async ({ page }) => {
  await page.routeWebSocket('**/ws', (socket) => socket.onMessage(() => {}));
  const unavailable = {
    status: 503,
    json: { error: { message: 'Market provider is not configured for this test.' } },
  };
  await page.route('**/api/stocks/**', (route) => route.fulfill(unavailable));
  await page.route('**/api/news**', (route) => route.fulfill(unavailable));
  await page.route('**/api/ai/chat', (route) =>
    route.fulfill({
      status: 503,
      json: {
        error: {
          message: 'XMarket Intelligence is temporarily unavailable. Please try again later.',
        },
      },
    }),
  );
});
test('dashboard is responsive and labels missing provider data', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/auth$/);
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.getByLabel('Email address')).toBeVisible();
  await registerAccount(page);
  await expect(page.getByRole('heading', { name: 'Market overview.' })).toBeVisible();
  await expect(page.getByText('Awaiting connection')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('link', { name: 'Stocks', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Discover stocks.' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});
test('registration, watchlist, portfolio, alerts, AI configuration and logout', async ({
  page,
  request,
}) => {
  const email = `e2e-${Date.now()}@example.com`;
  await page.goto('/auth?mode=register');
  await page.getByLabel('Full name').fill('Browser Test');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('Strong-browser-password-123!');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Market overview.' })).toBeVisible();
  await page.getByRole('link', { name: 'Watchlist', exact: true }).click();
  await page.getByLabel('New watchlist name').fill('My research');
  await page.getByRole('button', { name: 'Create watchlist' }).click();
  await page.getByLabel('Stock ticker').fill('AAPL');
  await page.getByRole('button', { name: 'Add stock' }).click();
  await expect(page.getByRole('link', { name: 'AAPL', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('link', { name: 'AAPL', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Portfolio', exact: true }).click();
  await page.getByLabel('Portfolio name').fill('Long term');
  await page.getByRole('button', { name: 'Create portfolio' }).click();
  await page.getByRole('button', { name: 'Record a transaction', exact: true }).click();
  await page.getByLabel('Symbol', { exact: true }).fill('AAPL');
  await page.getByLabel('Quantity', { exact: true }).fill('2');
  await page.getByLabel('Price (USD)').fill('100');
  await page.getByRole('button', { name: 'Record transaction' }).click();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'BUY', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Alerts', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Alerts & notifications.' })).toBeVisible();
  await page.getByRole('button', { name: 'Create a price alert', exact: true }).click();
  await page.getByLabel('Symbol', { exact: true }).fill('AAPL');
  await page.getByLabel('Threshold').fill('250');
  await page.getByRole('button', { name: 'Create alert' }).click();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(page.getByText('ABOVE 250')).toBeVisible();
  await page.getByRole('link', { name: /AI insights/ }).click();
  await page.getByLabel('Ask Market AI').fill('Explain diversification');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('alert')).toContainText('temporarily unavailable');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await page.goto('/auth');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('Strong-browser-password-123!');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Market overview.' })).toBeVisible();
  void request;
});
test('search and stock charts handle provider responses', async ({ page }) => {
  await registerAccount(page);
  await page.route('**/api/stocks/search?*', (route) =>
    route.fulfill({ json: { data: [{ symbol: 'TEST', description: 'Test fixture company' }] } }),
  );
  await page.route('**/api/stocks/TEST', (route) =>
    route.fulfill({
      json: {
        data: {
          quote: {
            symbol: 'TEST',
            price: 100,
            change: 1,
            changePercent: 1,
            high: 101,
            low: 98,
            previousClose: 99,
            timestamp: '2025-01-01T12:00:00Z',
            source: 'Test fixture',
            freshness: 'historical',
            currency: 'USD',
          },
          profile: { name: 'Test fixture company' },
        },
      },
    }),
  );
  await page.route('**/api/stocks/TEST/history?*', (route) =>
    route.fulfill({
      json: {
        data: [
          { time: 1735689600, open: 99, high: 101, low: 98, close: 100, volume: 1000 },
          { time: 1735776000, open: 100, high: 103, low: 99, close: 102, volume: 1500 },
        ],
      },
    }),
  );
  await page.goto('/stocks');
  await page.getByRole('main').getByLabel('Search stocks').fill('TEST');
  await page.getByRole('link', { name: 'TEST Test fixture company' }).click();
  await expect(page.getByRole('heading', { name: 'Test fixture company.' })).toBeVisible();
  await expect(page.getByLabel('Historical stock price chart')).toBeVisible();
  await page.getByLabel('Chart type').selectOption('candlestick');
  await page.getByRole('button', { name: '1M', exact: true }).click();
  await expect(page.getByLabel('Historical stock price chart')).toBeVisible();
});
