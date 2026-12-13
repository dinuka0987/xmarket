import { useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { api } from '../services/api';
import type { Quote, Watchlist, Portfolio } from '../types';
import { applyQuoteBatch, cacheQuotes, type QuoteMap } from '../services/live-quotes';
import { useMarketConnection } from '../stores/market';

const universe = ['SPY', 'QQQ', 'DIA', 'NVDA', 'AAPL', 'MSFT', 'AMZN', 'GOOGL', 'META', 'TSLA'];
const quoteSchema = z.object({
  symbol: z.string(),
  price: z.number().positive(),
  change: z.number(),
  changePercent: z.number(),
  high: z.number(),
  low: z.number(),
  previousClose: z.number(),
  timestamp: z.string().datetime(),
  source: z.string(),
  freshness: z.string(),
  currency: z.string(),
});
const quoteFrame = z.object({ type: z.literal('quotes'), data: z.array(quoteSchema).max(40) });
const statusFrame = z.object({
  type: z.literal('status'),
  mode: z.enum(['connecting', 'streaming', 'polling']),
});
export function useLiveQuotes() {
  return useQuery<QuoteMap>({
    queryKey: ['live-quotes'],
    queryFn: async () => ({}),
    initialData: {},
    enabled: false,
  }).data;
}
export function useLiveMarket() {
  const client = useQueryClient();
  const activeSymbol = useMarketConnection((state) => state.activeSymbol);
  const overview = useQuery({
    queryKey: ['overview'],
    queryFn: () => api<Quote[]>('/stocks/market-overview'),
    refetchInterval: 60000,
    retry: false,
  });
  const watchlists = useQuery({
    queryKey: ['watchlists'],
    queryFn: () => api<Watchlist[]>('/watchlists'),
    refetchInterval: 60000,
    retry: false,
  });
  const portfolios = useQuery({
    queryKey: ['portfolios'],
    queryFn: () => api<Portfolio[]>('/portfolios'),
    refetchInterval: 60000,
    retry: false,
  });
  const symbols = [
    ...new Set([
      ...(activeSymbol ? [activeSymbol] : []),
      ...universe,
      ...(watchlists.data ?? []).flatMap((list) => list.stocks.map((stock) => stock.symbol)),
      ...(portfolios.data ?? []).flatMap((portfolio) =>
        portfolio.transactions.map((trade) => trade.symbol),
      ),
    ]),
  ]
    .slice(0, 40)
    .sort();
  const subscription = symbols.join(',');
  const socketRef = useRef<WebSocket | null>(null);
  const subscriptionRef = useRef(subscription);
  subscriptionRef.current = subscription;
  const extra = symbols.filter((symbol) => !universe.includes(symbol)).join(',');
  const extraQuotes = useQuery({
    queryKey: ['extra-quotes', extra],
    queryFn: () => api<Quote[]>('/stocks/quotes?symbols=' + encodeURIComponent(extra)),
    enabled: !!extra,
    refetchInterval: 60000,
    retry: false,
  });
  useEffect(() => {
    if (overview.data) cacheQuotes(client, overview.data);
  }, [client, overview.data]);
  useEffect(() => {
    if (extraQuotes.data) cacheQuotes(client, extraQuotes.data);
  }, [client, extraQuotes.data]);
  useEffect(() => {
    let closed = false;
    let socket: WebSocket | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let retry = 0;
    let lastScreenRefresh = 0;
    const connect = () => {
      if (closed) return;
      useMarketConnection.getState().setMode('connecting');
      socket = new WebSocket(
        `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/ws`,
      );
      socketRef.current = socket;
      socket.onopen = () => {
        retry = 0;
        socket?.send(
          JSON.stringify({ type: 'subscribe', symbols: subscriptionRef.current.split(',') }),
        );
      };
      socket.onmessage = (raw) => {
        try {
          const body: unknown = JSON.parse(raw.data);
          const status = statusFrame.safeParse(body);
          if (status.success) {
            useMarketConnection.getState().setMode(status.data.mode);
            return;
          }
          const update = quoteFrame.safeParse(body);
          if (!update.success) return;
          applyQuoteBatch(client, update.data.data);
          if (Date.now() - lastScreenRefresh > 15000) {
            lastScreenRefresh = Date.now();
            void client.invalidateQueries({ queryKey: ['screener'] });
          }
        } catch {
          /* Invalid frames do not disable REST fallback. */
        }
      };
      socket.onerror = () => useMarketConnection.getState().setMode('polling');
      socket.onclose = () => {
        if (closed) return;
        useMarketConnection.getState().setMode('polling');
        timer = setTimeout(
          () => {
            void api('/auth/me')
              .then(connect)
              .catch(() => {
                if (!closed) useMarketConnection.getState().setMode('polling');
              });
          },
          Math.min(30000, 1000 * 2 ** Math.min(retry++, 5)),
        );
      };
    };
    connect();
    return () => {
      closed = true;
      socketRef.current = null;
      if (timer) clearTimeout(timer);
      if (socket) {
        socket.onclose = null;
        if (socket.readyState === WebSocket.OPEN) socket.close();
        else socket.onopen = () => socket?.close();
      }
    };
  }, [client]);
  useEffect(() => {
    if (socketRef.current?.readyState === WebSocket.OPEN)
      socketRef.current.send(
        JSON.stringify({ type: 'subscribe', symbols: subscription.split(',') }),
      );
  }, [subscription]);
}
