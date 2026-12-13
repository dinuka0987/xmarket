import { Queue, Worker } from 'bullmq';
import { db } from '../config/index.js';
import { market } from '../providers/market.js';
const redis = new URL(process.env.REDIS_URL ?? 'redis://localhost:6379');
const connection = {
  host: redis.hostname,
  port: Number(redis.port || 6379),
  username: redis.username || undefined,
  password: redis.password || undefined,
  ...(redis.protocol === 'rediss:' ? { tls: {} } : {}),
};
const queue = new Queue('price-alerts', { connection });
await queue.upsertJobScheduler('check-every-minute', { every: 60000 }, { name: 'check' });
const worker = new Worker(
  'price-alerts',
  async () => {
    const alerts = await db.priceAlert.findMany({ where: { enabled: true } });
    for (const symbol of [...new Set(alerts.map((a) => a.symbol))]) {
      try {
        const quote = await market.quote(symbol);
        for (const alert of alerts.filter((a) => a.symbol === symbol)) {
          const threshold = Number(alert.targetPrice);
          const triggered =
            alert.condition === 'ABOVE'
              ? quote.price >= threshold
              : alert.condition === 'BELOW'
                ? quote.price <= threshold
                : alert.condition === 'PERCENT_UP'
                  ? quote.changePercent >= threshold
                  : quote.changePercent <= -threshold;
          if (triggered)
            await db.$transaction(async (tx) => {
              const claimed = await tx.priceAlert.updateMany({
                where: { id: alert.id, enabled: true },
                data: { enabled: false },
              });
              if (claimed.count)
                await tx.notification.create({
                  data: {
                    userId: alert.userId,
                    title: `${symbol} price alert`,
                    message: `${symbol}: $${quote.price}. ${alert.condition} ${threshold}. Source: ${quote.source}, ${quote.timestamp}. Latest available quote; delivery may be delayed.`,
                  },
                });
            });
        }
      } catch {
        console.error(`Alert check unavailable for ${symbol}`);
      }
    }
  },
  { connection, concurrency: 1 },
);
worker.on('failed', (_job, error) => console.error('Alert job failed', error.name));
process.on('SIGTERM', async () => {
  await worker.close();
  await queue.close();
  await db.$disconnect();
});
