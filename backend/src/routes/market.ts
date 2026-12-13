import { Router } from 'express';
import { z } from 'zod';
import { market, symbolSchema, universe, providerFetch } from '../providers/market.js';
import { AppError } from '../utils/errors.js';
export const marketRouter = Router();
async function overview() {
  const result = await Promise.allSettled(universe.map((s) => market.quote(s)));
  return result.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
}
marketRouter.get('/stocks/search', async (req, res) => {
  const q = z.string().trim().min(1).max(80).parse(req.query.q);
  res.json({ data: await market.search(q) });
});
marketRouter.get('/stocks/market-overview', async (_req, res) => {
  if (!process.env.FINNHUB_API_KEY)
    return res
      .status(503)
      .json({
        error: { message: 'Market data is temporarily unavailable. Please try again later.' },
      });
  res.json({
    data: await overview(),
    meta: {
      universe,
      description:
        'US large-cap stocks and index-tracking ETFs. SPY, QQQ and DIA are ETF proxies, not index values.',
    },
  });
});
marketRouter.get('/stocks/quotes', async (req, res) => {
  const symbols = z
    .array(symbolSchema)
    .min(1)
    .max(40)
    .parse(z.string().parse(req.query.symbols).split(','));
  const result = await Promise.allSettled(
    [...new Set(symbols)].map((symbol) => market.quote(symbol)),
  );
  res.json({ data: result.flatMap((item) => (item.status === 'fulfilled' ? [item.value] : [])) });
});
for (const [path, sort] of [
  ['top-gainers', 'gain'],
  ['top-losers', 'loss'],
  ['most-active', 'active'],
])
  marketRouter.get('/stocks/' + path, async (_req, res) => {
    if (sort === 'active')
      return res.status(422).json({
        error: { message: 'Trading volume rankings are unavailable with this quote provider.' },
      });
    const rows = await overview();
    res.json({
      data: rows.sort((a, b) =>
        sort === 'gain' ? b.changePercent - a.changePercent : a.changePercent - b.changePercent,
      ),
      meta: { scope: 'Configured symbol universe only' },
    });
  });
marketRouter.get('/stocks/:symbol/history', async (req, res) => {
  const symbol = symbolSchema.parse(req.params.symbol);
  const range = z
    .enum(['1D', '1W', '1M', '3M', '6M', '1Y', '5Y', 'MAX'])
    .default('1Y')
    .parse(req.query.range);
  res.json({
    data: await market.history(symbol, range),
    meta: { source: 'Twelve Data', freshness: 'historical', timezone: 'UTC' },
  });
});
marketRouter.get('/stocks/market-status', async (_req, res) => {
  if (!process.env.FINNHUB_API_KEY)
    throw new AppError(503, 'Exchange status is temporarily unavailable.');
  const url = new URL('https://finnhub.io/api/v1/stock/market-status');
  url.searchParams.set('exchange', 'US');
  url.searchParams.set('token', process.env.FINNHUB_API_KEY);
  const status = z
    .object({
      exchange: z.string(),
      isOpen: z.boolean(),
      session: z.string().nullable(),
      holiday: z.string().nullable(),
      t: z.number(),
    })
    .parse(await providerFetch(url));
  res.json({
    data: {
      exchange: status.exchange,
      isOpen: status.isOpen,
      session: status.session,
      holiday: status.holiday,
      timestamp: new Date(status.t * 1000).toISOString(),
      source: 'Finnhub',
    },
  });
});
marketRouter.get('/stocks/:symbol', async (req, res) => {
  const symbol = symbolSchema.parse(req.params.symbol);
  const quote = await market.quote(symbol);
  const profile = await market.profile(symbol).catch(() => null);
  res.json({ data: { quote, profile } });
});
marketRouter.get('/news', async (_req, res) => res.json({ data: await market.news() }));
marketRouter.get('/news/:symbol', async (req, res) =>
  res.json({ data: await market.news(symbolSchema.parse(req.params.symbol)) }),
);
marketRouter.get('/screener', async (req, res) => {
  const filter = z
    .object({
      minPrice: z.coerce.number().optional(),
      maxPrice: z.coerce.number().optional(),
      minChange: z.coerce.number().optional(),
      sort: z.enum(['symbol', 'price', 'changePercent']).default('symbol'),
      direction: z.enum(['asc', 'desc']).default('asc'),
      page: z.coerce.number().int().min(1).default(1),
    })
    .parse(req.query);
  const rows = (await overview()).filter(
    (q) =>
      (filter.minPrice === undefined || q.price >= filter.minPrice) &&
      (filter.maxPrice === undefined || q.price <= filter.maxPrice) &&
      (filter.minChange === undefined || q.changePercent >= filter.minChange),
  );
  rows.sort(
    (a, b) =>
      (typeof a[filter.sort] === 'string'
        ? String(a[filter.sort]).localeCompare(String(b[filter.sort]))
        : Number(a[filter.sort]) - Number(b[filter.sort])) * (filter.direction === 'asc' ? 1 : -1),
  );
  res.json({
    data: rows.slice((filter.page - 1) * 20, filter.page * 20),
    meta: {
      total: rows.length,
      scope: universe,
      supportedFilters: ['minPrice', 'maxPrice', 'minChange'],
      source: 'Finnhub',
    },
  });
});
