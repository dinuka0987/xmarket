import type { Server } from 'node:http';
import { randomUUID } from 'node:crypto';
import { WebSocketServer } from 'ws';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { config, db } from '../config/index.js';
import { market, symbolSchema } from '../providers/market.js';
import { liveMarket } from '../services/live-market.js';

const subscription = z.union([
  z.object({ symbols: z.array(symbolSchema).min(1).max(40) }),
  z.object({ symbol: symbolSchema }),
]);
export function attachMarketSockets(server: Server) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
  server.on('upgrade', async (req, socket, head) => {
    try {
      if (req.url !== '/ws' || req.headers.origin !== config.APP_ORIGIN) throw new Error();
      const cookie = Object.fromEntries(
        (req.headers.cookie ?? '').split(';').map((c) => c.trim().split('=')),
      );
      const identity = jwt.verify(cookie.access, config.JWT_SECRET) as { sub: string; sid: string };
      if (
        !(await db.session.findFirst({
          where: { id: identity.sid, userId: identity.sub, expiresAt: { gt: new Date() } },
        }))
      )
        throw new Error();
      wss.handleUpgrade(req, socket, head, (ws) => {
        const id = randomUUID();
        let symbols: string[] = [];
        let busy = false;
        const send = (message: unknown) => {
          if (ws.readyState === 1) {
            if (ws.bufferedAmount > 1024 * 1024) {
              ws.close(1008, 'Slow consumer');
              return;
            }
            ws.send(JSON.stringify(message));
          }
        };
        ws.on('message', (raw) => {
          try {
            const parsed = subscription.parse(JSON.parse(raw.toString()));
            symbols = [...new Set('symbols' in parsed ? parsed.symbols : [parsed.symbol])];
            const accepted = liveMarket.subscribe(
              id,
              symbols,
              (quotes) => send({ type: 'quotes', data: quotes }),
              (mode) => send({ type: 'status', mode }),
            );
            if (!accepted) {
              liveMarket.unsubscribe(id);
              send({
                type: 'status',
                mode: 'polling',
                reason: 'Streaming symbol limit reached; automatic refresh remains enabled.',
              });
            }
          } catch {
            send({ type: 'error', message: 'Subscribe with one to forty valid symbols.' });
          }
        });
        const timer = setInterval(async () => {
          if (busy) return;
          busy = true;
          try {
            jwt.verify(cookie.access, config.JWT_SECRET);
            if (
              !(await db.session.findFirst({
                where: { id: identity.sid, userId: identity.sub, expiresAt: { gt: new Date() } },
              }))
            ) {
              ws.close(1008, 'Session expired');
              return;
            }
            const results = await Promise.allSettled(symbols.map((symbol) => market.quote(symbol)));
            const quotes = results.flatMap((result) =>
              result.status === 'fulfilled' ? [result.value] : [],
            );
            if (quotes.length) send({ type: 'quotes', data: quotes });
          } catch {
            ws.close(1008, 'Session expired');
          } finally {
            busy = false;
          }
        }, 60000);
        ws.on('close', () => {
          clearInterval(timer);
          liveMarket.unsubscribe(id);
        });
        ws.on('error', () => ws.terminate());
        send({ type: 'connected', pollIntervalSeconds: 60 });
      });
    } catch {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
    }
  });
  return () => {
    wss.clients.forEach((ws) => ws.close());
    wss.close();
    liveMarket.close();
  };
}
