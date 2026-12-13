import { Router } from 'express';
import { z } from 'zod';
import { db } from '../config/index.js';
import { auth } from '../middleware/auth.js';
import { AppError } from '../utils/errors.js';
import { calculatePositions } from '../services/portfolio.js';
import { market, symbolSchema } from '../providers/market.js';
export const resources = Router();
resources.use(
  ['/watchlists', '/portfolios', '/alerts', '/notifications', '/settings', '/screener/saved'],
  auth,
);
const name = z.object({ name: z.string().trim().min(1).max(80) });
async function owned(kind: 'watchlist' | 'portfolio', id: string, userId: string) {
  const row =
    kind === 'watchlist'
      ? await db.watchlist.findFirst({ where: { id, userId } })
      : await db.portfolio.findFirst({ where: { id, userId } });
  if (!row) throw new AppError(404, 'Resource not found.');
  return row;
}
resources.get('/watchlists', async (req, res) => {
  res.json({
    data: await db.watchlist.findMany({
      where: { userId: req.userId },
      include: { stocks: { orderBy: { position: 'asc' } } },
      orderBy: { createdAt: 'asc' },
    }),
  });
});
resources.post('/watchlists', async (req, res) => {
  res.status(201).json({
    data: await db.watchlist.create({
      data: { ...name.parse(req.body), userId: req.userId },
      include: { stocks: true },
    }),
  });
});
resources.put('/watchlists/:id', async (req, res) => {
  const id = String(req.params.id);
  await owned('watchlist', id, req.userId);
  res.json({ data: await db.watchlist.update({ where: { id }, data: name.parse(req.body) }) });
});
resources.delete('/watchlists/:id', async (req, res) => {
  const id = String(req.params.id);
  await owned('watchlist', id, req.userId);
  await db.watchlist.delete({ where: { id } });
  res.json({ data: { ok: true } });
});
resources.post('/watchlists/:id/stocks', async (req, res) => {
  const id = String(req.params.id);
  await owned('watchlist', id, req.userId);
  const { symbol } = z.object({ symbol: symbolSchema }).parse(req.body);
  const position = await db.watchlistStock.count({ where: { watchlistId: id } });
  res.status(201).json({
    data: await db.watchlistStock.upsert({
      where: { watchlistId_symbol: { watchlistId: id, symbol } },
      create: { watchlistId: id, symbol, position },
      update: {},
    }),
  });
});
resources.put('/watchlists/:id/order', async (req, res) => {
  const id = String(req.params.id);
  await owned('watchlist', id, req.userId);
  const { symbols } = z.object({ symbols: z.array(symbolSchema).max(200) }).parse(req.body);
  await db.$transaction(
    symbols.map((symbol, position) =>
      db.watchlistStock.updateMany({ where: { watchlistId: id, symbol }, data: { position } }),
    ),
  );
  res.json({ data: { ok: true } });
});
resources.delete('/watchlists/:id/stocks/:symbol', async (req, res) => {
  const id = String(req.params.id);
  await owned('watchlist', id, req.userId);
  await db.watchlistStock.deleteMany({
    where: { watchlistId: id, symbol: symbolSchema.parse(req.params.symbol) },
  });
  res.json({ data: { ok: true } });
});
resources.get('/portfolios', async (req, res) => {
  res.json({
    data: await db.portfolio.findMany({
      where: { userId: req.userId },
      include: { transactions: { orderBy: [{ transactionDate: 'asc' }, { createdAt: 'asc' }] } },
    }),
  });
});
resources.post('/portfolios', async (req, res) => {
  res.status(201).json({
    data: await db.portfolio.create({
      data: {
        ...name.extend({ baseCurrency: z.literal('USD').default('USD') }).parse(req.body),
        userId: req.userId,
      },
    }),
  });
});
resources.get('/portfolios/:id', async (req, res) => {
  const id = String(req.params.id);
  await owned('portfolio', id, req.userId);
  res.json({
    data: await db.portfolio.findUnique({
      where: { id },
      include: { transactions: { orderBy: [{ transactionDate: 'asc' }, { createdAt: 'asc' }] } },
    }),
  });
});
export const transactionSchema = z.object({
  symbol: symbolSchema,
  transactionType: z.enum(['BUY', 'SELL']),
  quantity: z.coerce.number().positive().max(1e10),
  price: z.coerce.number().positive().max(1e10),
  fees: z.coerce.number().min(0).max(1e8).default(0),
  currency: z.literal('USD').default('USD'),
  transactionDate: z.coerce
    .date()
    .refine(
      (value) => value.getTime() <= Date.now() + 86400000,
      'Transaction dates cannot be more than one day in the future.',
    ),
});
resources.post('/portfolios/:id/transactions', async (req, res) => {
  const id = String(req.params.id);
  await owned('portfolio', id, req.userId);
  const data = transactionSchema.parse(req.body);
  const result = await db.$transaction(
    async (tx) => {
      const p = await tx.portfolio.findUniqueOrThrow({ where: { id } });
      const rows = await tx.transaction.findMany({
        where: { portfolioId: id },
        orderBy: [{ transactionDate: 'asc' }, { createdAt: 'asc' }],
      });
      try {
        calculatePositions(
          [...rows, data].sort((a, b) => a.transactionDate.getTime() - b.transactionDate.getTime()),
          p.baseCurrency,
        );
      } catch (e) {
        throw new AppError(400, (e as Error).message);
      }
      return tx.transaction.create({ data: { ...data, portfolioId: id } });
    },
    { isolationLevel: 'Serializable' },
  );
  res.status(201).json({ data: result });
});
resources.get('/portfolios/:id/performance', async (req, res) => {
  const id = String(req.params.id);
  await owned('portfolio', id, req.userId);
  const p = await db.portfolio.findUniqueOrThrow({
    where: { id },
    include: { transactions: { orderBy: [{ transactionDate: 'asc' }, { createdAt: 'asc' }] } },
  });
  const positions = calculatePositions(p.transactions, p.baseCurrency);
  const valued = await Promise.all(
    positions.map(async (p) => {
      try {
        const q = await market.quote(p.symbol);
        return {
          ...p,
          quote: q,
          value: Number(p.quantity) * q.price,
          unrealized: Number(p.quantity) * q.price - Number(p.cost),
        };
      } catch {
        return { ...p, quote: null, value: null, unrealized: null };
      }
    }),
  );
  res.json({
    data: {
      positions: valued,
      estimated: true,
      complete: valued.every((p) => p.value !== null),
      currency: p.baseCurrency,
    },
  });
});
resources.get('/alerts', async (req, res) =>
  res.json({
    data: await db.priceAlert.findMany({
      where: { userId: req.userId },
      orderBy: { createdAt: 'desc' },
    }),
  }),
);
const alert = z.object({
  symbol: symbolSchema,
  condition: z.enum(['ABOVE', 'BELOW', 'PERCENT_UP', 'PERCENT_DOWN']),
  targetPrice: z.coerce.number().positive().max(1e12),
  enabled: z.boolean().default(true),
});
resources.post('/alerts', async (req, res) =>
  res.status(201).json({
    data: await db.priceAlert.create({ data: { ...alert.parse(req.body), userId: req.userId } }),
  }),
);
resources.put('/alerts/:id', async (req, res) => {
  const data = alert.partial().parse(req.body);
  const result = await db.priceAlert.updateMany({
    where: { id: String(req.params.id), userId: req.userId },
    data,
  });
  if (!result.count) throw new AppError(404, 'Alert not found');
  res.json({ data: { ok: true } });
});
resources.delete('/alerts/:id', async (req, res) => {
  await db.priceAlert.deleteMany({ where: { id: String(req.params.id), userId: req.userId } });
  res.json({ data: { ok: true } });
});
resources.get('/notifications', async (req, res) =>
  res.json({
    data: await db.notification.findMany({
      where: { userId: req.userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
  }),
);
resources.put('/notifications/:id/read', async (req, res) => {
  await db.notification.updateMany({
    where: { id: String(req.params.id), userId: req.userId },
    data: { isRead: true },
  });
  res.json({ data: { ok: true } });
});
resources.get('/settings', async (req, res) =>
  res.json({ data: await db.userSettings.findUnique({ where: { userId: req.userId } }) }),
);
resources.put('/settings', async (req, res) => {
  const data = z
    .object({
      theme: z.enum(['dark', 'light']).optional(),
      preferredCurrency: z.enum(['USD']).optional(),
      notificationPreferences: z.record(z.string(), z.boolean()).optional(),
    })
    .parse(req.body);
  res.json({
    data: await db.userSettings.upsert({
      where: { userId: req.userId },
      create: { ...data, userId: req.userId },
      update: data,
    }),
  });
});
resources.get('/screener/saved', async (req, res) =>
  res.json({ data: await db.savedScreener.findMany({ where: { userId: req.userId } }) }),
);
resources.post('/screener/saved', async (req, res) => {
  const data = name
    .extend({ filters: z.record(z.string(), z.union([z.string(), z.number()])) })
    .parse(req.body);
  res
    .status(201)
    .json({ data: await db.savedScreener.create({ data: { ...data, userId: req.userId } }) });
});
