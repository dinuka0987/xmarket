import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
// Explicit UI-only fixtures: never bundled into the application or shown as live data.
const user = {
  id: 'ui-test',
  name: 'Alex Morgan',
  email: 'ui@example.com',
  emailVerified: true,
  role: 'USER',
};
const quotes = ['SPY', 'QQQ', 'DIA', 'NVDA', 'AAPL', 'MSFT'].map((symbol, i) => ({
  symbol,
  price: 150 + i * 41.5,
  change: i % 2 ? -1.5 : 2.2,
  changePercent: i % 2 ? -0.68 : 1.24,
  high: 156 + i * 41.5,
  low: 145 + i * 41.5,
  previousClose: 148 + i * 41.5,
  timestamp: '2026-12-11T20:00:00Z',
  source: 'UI test fixture',
  freshness: 'latest-available',
  currency: 'USD',
}));
const positions = [
  {
    symbol: 'AAPL',
    quantity: '10',
    cost: '1200',
    averageCost: '120',
    realized: '45',
    value: 1800,
    unrealized: 600,
  },
  {
    symbol: 'MSFT',
    quantity: '5',
    cost: '1600',
    averageCost: '320',
    realized: '0',
    value: 2000,
    unrealized: 400,
  },
];
const portfolio = {
  id: 'portfolio-ui',
  name: 'Long-term portfolio',
  baseCurrency: 'USD',
  transactions: [
    {
      id: 'trade1',
      symbol: 'AAPL',
      transactionType: 'BUY',
      quantity: '10',
      price: '120',
      fees: '0',
      transactionDate: '2026-10-01T12:00:00Z',
    },
  ],
};
const history = Array.from({ length: 60 }, (_, i) => ({
  time: 1767225600 + i * 86400,
  open: 150 + i * 0.7 + Math.sin(i) * 3,
  high: 156 + i * 0.7 + Math.sin(i) * 3,
  low: 147 + i * 0.7 + Math.sin(i) * 3,
  close: 153 + i * 0.7 + Math.sin(i) * 3,
  volume: 15000 + i * 100,
}));
async function fixtures(page: Page, signedIn = true) {
  await page.routeWebSocket('**/ws', (socket) => socket.onMessage(() => {}));
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api', '');
    if (path === '/auth/me' && !signedIn)
      return route.fulfill({ status: 401, json: { error: { message: 'Please sign in.' } } });
    let data: unknown = [];
    if (path === '/auth/me') data = user;
    else if (path === '/stocks/market-status')
      data = { isOpen: false, timestamp: '2026-12-11T20:00:00Z', source: 'UI test fixture' };
    else if (path === '/auth/refresh')
      return route.fulfill({ status: 401, json: { error: { message: 'Session expired' } } });
    else if (path === '/stocks/market-overview' || path === '/screener') data = quotes;
    else if (path.endsWith('/history')) data = history;
    else if (path === '/stocks/search')
      data = [{ symbol: 'AAPL', description: 'Apple Inc. — UI test fixture' }];
    else if (path.startsWith('/stocks/'))
      data = {
        quote: quotes.find((q) => q.symbol === path.split('/')[2]) ?? quotes[0],
        profile: {
          name: 'Apple Inc.',
          exchange: 'NASDAQ',
          finnhubIndustry: 'Technology',
          marketCapitalization: 3000000,
          currency: 'USD',
        },
      };
    else if (path === '/portfolios') data = [portfolio];
    else if (path.endsWith('/performance'))
      data = { complete: true, positions, estimated: true, currency: 'USD' };
    else if (path === '/watchlists')
      data = [
        {
          id: 'watch-ui',
          name: 'My watchlist',
          stocks: [
            { symbol: 'AAPL', position: 0 },
            { symbol: 'MSFT', position: 1 },
          ],
        },
      ];
    else if (path.startsWith('/news'))
      data = [
        {
          id: 1,
          headline: 'Research the market with a broader perspective',
          summary: 'This headline is a test fixture for checking the editorial layout.',
          source: 'UI test fixture',
          url: 'https://example.com',
          datetime: 1797019200,
        },
        {
          id: 2,
          headline: 'Understanding the companies behind your portfolio',
          summary: 'Test content for interface review only.',
          source: 'UI test fixture',
          url: 'https://example.com/2',
          datetime: 1797019200,
        },
        {
          id: 3,
          headline: 'A closer look at long-term allocation',
          summary: 'Test content for interface review only.',
          source: 'UI test fixture',
          url: 'https://example.com/3',
          datetime: 1797019200,
        },
      ];
    else if (path === '/alerts')
      data = [
        { id: 'alert-ui', symbol: 'AAPL', condition: 'ABOVE', targetPrice: '200', enabled: true },
      ];
    else if (path === '/notifications')
      data = [
        {
          id: 'note-ui',
          title: 'AAPL price alert',
          message: 'Test notification for checking the UI.',
          isRead: false,
          createdAt: '2026-12-11T20:00:00Z',
        },
      ];
    else if (path === '/settings')
      data = { theme: 'dark', preferredCurrency: 'USD', notificationPreferences: {} };
    return route.fulfill({ json: { data } });
  });
}
test('review all workspace routes at desktop, tablet and mobile sizes', async ({ page }) => {
  await fixtures(page);
  fs.mkdirSync('artifacts', { recursive: true });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const width of [1440, 900, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const route of [
      '/',
      '/markets',
      '/stocks',
      '/stocks/AAPL',
      '/watchlist',
      '/portfolio',
      '/screener',
      '/news',
      '/ai',
      '/alerts',
      '/settings',
    ]) {
      await page.goto(route);
      await expect(page.locator('.page-heading')).toBeVisible();
      await expect(page.locator('main')).not.toContainText(
        /API_KEY|\.env|background worker|provider adapter|not configured|configured provider/i,
      );
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), {
          message: `No horizontal page overflow on ${route} at ${width}px`,
        })
        .toBe(true);
      if (route === '/' || route === '/portfolio' || route === '/ai')
        await page.screenshot({
          path: `artifacts/xmarket-${route === '/' ? 'dashboard' : route.slice(1)}-${width}.png`,
          fullPage: true,
          animations: 'disabled',
        });
    }
  }
  expect(errors).toEqual([]);
});
test('sidebar, theme, notification popover and dialogs remain interactive', async ({ page }) => {
  await fixtures(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  await expect(page.locator('.app-layout')).toHaveClass(/sidebar-collapsed/);
  await page.getByRole('button', { name: 'Expand sidebar' }).click();
  await page.getByLabel('Notifications', { exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Notifications', exact: true })).toBeVisible();
  await page.getByLabel('Notifications', { exact: true }).click();
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.screenshot({
    path: 'artifacts/xmarket-light.png',
    fullPage: true,
    animations: 'disabled',
  });
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await page.goto('/portfolio');
  await page.getByRole('button', { name: 'Record a transaction', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByLabel('Quantity', { exact: true })).toBeVisible();
  await page.getByLabel('Symbol', { exact: true }).fill('AAPL');
  await page.getByLabel('Quantity', { exact: true }).fill('1');
  await page.getByLabel('Price (USD)').fill('100');
  const submittedTrade = page.waitForRequest(
    (request) =>
      request.method() === 'POST' &&
      request.url().endsWith('/portfolios/portfolio-ui/transactions'),
  );
  await page.getByRole('button', { name: 'Record transaction', exact: true }).click();
  expect((await submittedTrade).postDataJSON()).toMatchObject({
    symbol: 'AAPL',
    quantity: '1',
    price: '100',
  });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await page.goto('/alerts');
  await page.getByRole('button', { name: 'Create a price alert', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByLabel('Threshold')).toBeVisible();
  await page.screenshot({ path: 'artifacts/xmarket-alert-dialog.png', animations: 'disabled' });
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(page.getByRole('link', { name: 'Dashboard', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Dismiss navigation' }).click();
  await expect(page.locator('.sidebar')).not.toHaveClass(/open/);
});
test('unavailable data has useful empty and error states', async ({ page }) => {
  await fixtures(page);
  await page.route('**/api/portfolios', (route) => route.fulfill({ json: { data: [] } }));
  await page.route('**/api/watchlists', (route) => route.fulfill({ json: { data: [] } }));
  await page.route('**/api/stocks/**', (route) =>
    route.fulfill({
      status: 503,
      json: { error: { message: 'Market provider unavailable for this UI test.' } },
    }),
  );
  await page.goto('/');
  await expect(page.getByText('Awaiting connection')).toBeVisible();
  await expect(page.getByText('A market that’s yours.')).toBeVisible();
  await expect(page.getByText('Your allocation, in focus')).toBeVisible();
  await expect(page.getByRole('alert').first()).toContainText('Market provider unavailable');
  await page.screenshot({
    path: 'artifacts/xmarket-empty-states.png',
    fullPage: true,
    animations: 'disabled',
  });
});
test('login-first page uses the redesigned brand without changing auth', async ({ page }) => {
  await fixtures(page, false);
  await page.goto('/');
  await expect(page).toHaveURL(/\/auth$/);
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.getByLabel('Email address')).toBeVisible();
  await expect(page.locator('.auth-card')).not.toContainText(/configured|\.env|API_KEY/);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    );
    await page.screenshot({
      path: `artifacts/xmarket-login-${width}.png`,
      fullPage: true,
      animations: 'disabled',
    });
  }
});
test('live trades update prices and portfolio estimates without reloading', async ({ page }) => {
  await fixtures(page);
  let feed: import('@playwright/test').WebSocketRoute | undefined;
  await page.routeWebSocket('**/ws', (socket) => {
    feed = socket;
    socket.onMessage(() => socket.send(JSON.stringify({ type: 'status', mode: 'streaming' })));
  });
  await page.goto('/');
  await expect(page.getByText('Trade stream connected', { exact: true })).toBeVisible();
  await expect(page.locator('.summary-grid')).toContainText('$3,800.00');
  const canvas = page.locator('.price-chart canvas').first();
  await expect(canvas).toBeVisible();
  await canvas.evaluate((node) => node.setAttribute('data-live-test', 'original'));
  feed!.send(
    JSON.stringify({
      type: 'quotes',
      data: [
        {
          ...quotes[0],
          price: 175,
          change: 25,
          changePercent: 16.67,
          timestamp: '2026-12-11T20:01:00Z',
          freshness: 'streaming',
        },
        {
          ...quotes[4],
          price: 200,
          change: 10,
          changePercent: 5.26,
          timestamp: '2026-12-11T20:01:00Z',
          freshness: 'streaming',
        },
      ],
    }),
  );
  await expect(page.locator('.index-grid').getByText('$175.00', { exact: true })).toBeVisible();
  await expect(page.locator('.summary-grid')).toContainText('$4,000.00');
  await expect(page.locator('.summary-grid')).toContainText('$2,800.00');
  await expect(page.locator('.summary-grid')).toContainText('$45.00');
  await expect(page.locator('.summary-grid')).toContainText('$1,200.00');
  await expect(page.locator('.dashboard-grid .watch-row').first()).toContainText('$200.00');
  await expect(canvas).toHaveAttribute('data-live-test', 'original');
  feed!.send(JSON.stringify({ type: 'status', mode: 'polling' }));
  await expect(page.getByText('Auto-refresh enabled', { exact: true })).toBeVisible();
});

test('AI replies are saved in conversation history and can be reopened', async ({ page }) => {
  await fixtures(page);
  const messages = [
    { role: 'user', content: 'Explain diversification' },
    {
      role: 'assistant',
      content: 'Diversification spreads exposure across different investments.',
    },
  ];
  let saved = false;
  let finish: (() => void) | undefined;
  await page.route('**/api/ai/conversations', (route) =>
    route.fulfill({
      json: { data: saved ? [{ id: 'chat-ui', title: 'Explain diversification', messages }] : [] },
    }),
  );
  await page.route('**/api/ai/chat', async (route) => {
    await new Promise<void>((resolve) => {
      finish = resolve;
    });
    saved = true;
    await route.fulfill({
      json: { data: { conversationId: 'chat-ui', content: messages[1].content } },
    });
  });
  await page.goto('/ai');
  await page.getByLabel('Ask Market AI').fill(messages[0].content);
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('button', { name: 'New conversation' })).toBeDisabled();
  await expect(page.getByLabel('Conversation history')).toBeDisabled();
  await expect.poll(() => !!finish).toBe(true);
  finish!();
  await expect(page.locator('.chat-message.assistant')).toContainText(messages[1].content);
  await expect(page.getByLabel('Conversation history')).toHaveValue('chat-ui');
  await page.getByRole('button', { name: 'New conversation' }).click();
  await expect(page.locator('.chat-message')).toHaveCount(0);
  await page.getByLabel('Conversation history').selectOption('chat-ui');
  await expect(page.locator('.chat-message.assistant')).toContainText(messages[1].content);
});

test('chart zoom-out and panning stay within the loaded history after resizing', async ({
  page,
}) => {
  await fixtures(page);
  await page.goto('/');
  const chart = page.locator('.price-chart').first();
  const canvas = chart.locator('canvas').first();
  await expect(canvas).toBeVisible();

  // Inspect the actual rendered area fill, ignoring grid lines and the dotted price line.
  const expectHistoryFillsChart = async () => {
    await expect
      .poll(async () =>
        canvas.evaluate((node: HTMLCanvasElement) => {
          const { width, height } = node;
          const pixels = node.getContext('2d')!.getImageData(0, 0, width, height).data;
          const columns: number[] = [];
          for (let x = 0; x < width; x++) {
            let orange = 0;
            for (let y = 0; y < height; y++) {
              const i = (y * width + x) * 4;
              if (
                pixels[i] > 235 &&
                pixels[i + 1] > 110 &&
                pixels[i + 1] < 165 &&
                pixels[i + 2] > 40 &&
                pixels[i + 2] < 90 &&
                pixels[i + 3] > 5
              )
                orange++;
            }
            if (orange > 10) columns.push(x);
          }
          return (
            columns.length > 0 &&
            columns[0] < width * 0.03 &&
            columns[columns.length - 1] > width * 0.95
          );
        }),
      )
      .toBe(true);
  };

  for (const width of [1440, 900, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    await chart.scrollIntoViewIfNeeded();
    await chart.hover({ position: { x: 40, y: 140 } });
    await page.mouse.wheel(0, -6000);
    await expectHistoryFillsChart();
    const box = (await canvas.boundingBox())!;
    for (const direction of [-1, 1]) {
      await page.mouse.move(box.x + box.width / 2, box.y + 140);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + direction * box.width * 0.4, box.y + 140, {
        steps: 5,
      });
      await page.mouse.up();
      await expectHistoryFillsChart();
    }
  }
});
