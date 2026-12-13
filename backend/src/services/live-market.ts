import WebSocket from 'ws';
import { z } from 'zod';
import { market, type Quote } from '../providers/market.js';
import { quoteStore } from './quote-store.js';

export type FeedMode = 'connecting' | 'streaming' | 'polling';
interface Subscriber {
  symbols: Set<string>;
  quotes: (quotes: Quote[]) => void;
  status: (mode: FeedMode) => void;
}
const frame = z.object({
  type: z.literal('trade'),
  data: z
    .array(z.object({ s: z.string(), p: z.number().positive(), t: z.number().positive() }))
    .max(10000),
});

// One upstream connection per API process, shared across browser connections.
export class LiveMarketHub {
  private clients = new Map<string, Subscriber>();
  private socket?: WebSocket;
  private mode: FeedMode = 'polling';
  private reconnect?: ReturnType<typeof setTimeout>;
  private flush?: ReturnType<typeof setInterval>;
  private retry = 0;
  private pending = new Map<string, Quote>();
  private seeded = new Map<string, Promise<void>>();
  private subscribed = new Set<string>();
  constructor(
    private connect: (url: string) => WebSocket = (url) =>
      new WebSocket(url, { handshakeTimeout: 12000 }),
  ) {}
  subscribe(
    id: string,
    symbols: string[],
    quotes: Subscriber['quotes'],
    status: Subscriber['status'],
  ) {
    const next = new Set(symbols.slice(0, 40));
    const union = new Set(
      [...this.clients.entries()]
        .filter(([key]) => key !== id)
        .flatMap(([, client]) => [...client.symbols])
        .concat([...next]),
    );
    if (union.size > 40) {
      status('polling');
      return false;
    }
    this.clients.set(id, { symbols: next, quotes, status });
    status(this.mode);
    for (const symbol of next) this.seed(symbol);
    this.ensureConnection();
    this.sync();
    return true;
  }
  unsubscribe(id: string) {
    this.clients.delete(id);
    if (!this.clients.size) this.close();
    else this.sync();
  }
  private symbols() {
    return new Set([...this.clients.values()].flatMap((client) => [...client.symbols]));
  }
  private seed(symbol: string) {
    if (this.seeded.has(symbol)) return;
    const request = market
      .quote(symbol)
      .then((quote) => {
        this.pending.set(symbol, quote);
      })
      .catch(() => {})
      .finally(() => this.seeded.delete(symbol));
    this.seeded.set(symbol, request);
  }
  private setMode(mode: FeedMode) {
    this.mode = mode;
    quoteStore.setConnected(mode === 'streaming');
    this.clients.forEach((client) => client.status(mode));
  }
  private ensureConnection() {
    if (!this.flush) this.flush = setInterval(() => this.flushQuotes(), 250);
    if (this.socket || this.reconnect || !this.clients.size) return;
    const key = process.env.FINNHUB_API_KEY;
    if (!key) {
      this.setMode('polling');
      return;
    }
    this.setMode('connecting');
    const socket = this.connect('wss://ws.finnhub.io?token=' + encodeURIComponent(key));
    this.socket = socket;
    socket.on('open', () => {
      if (this.socket !== socket) return;
      this.retry = 0;
      this.subscribed.clear();
      this.setMode('streaming');
      this.sync();
    });
    socket.on('message', (raw) => {
      try {
        const body: unknown = JSON.parse(raw.toString());
        if (body && typeof body === 'object' && 'type' in body && body.type === 'error') {
          this.setMode('polling');
          socket.close();
          return;
        }
        const parsed = frame.safeParse(body);
        if (!parsed.success) return;
        const symbols = this.symbols();
        for (const trade of parsed.data.data) {
          if (!symbols.has(trade.s)) continue;
          const quote = quoteStore.trade({ symbol: trade.s, price: trade.p, timestamp: trade.t });
          if (quote) this.pending.set(trade.s, quote);
          else this.seed(trade.s);
        }
      } catch {
        /* Ignore malformed provider frames without exposing API credentials. */
      }
    });
    socket.on('error', () => this.setMode('polling'));
    socket.on('close', () => {
      if (this.socket !== socket) return;
      this.socket = undefined;
      this.subscribed.clear();
      this.setMode('polling');
      if (this.clients.size) {
        const delay = Math.min(60000, 2000 * 2 ** Math.min(this.retry++, 5));
        this.reconnect = setTimeout(() => {
          this.reconnect = undefined;
          this.ensureConnection();
        }, delay);
      }
    });
  }
  private sync() {
    if (this.socket?.readyState !== WebSocket.OPEN) return;
    const desired = this.symbols();
    for (const symbol of this.subscribed)
      if (!desired.has(symbol)) {
        this.socket.send(JSON.stringify({ type: 'unsubscribe', symbol }));
        this.subscribed.delete(symbol);
      }
    for (const symbol of desired)
      if (!this.subscribed.has(symbol)) {
        this.socket.send(JSON.stringify({ type: 'subscribe', symbol }));
        this.subscribed.add(symbol);
      }
  }
  private flushQuotes() {
    if (!this.pending.size) return;
    for (const client of this.clients.values()) {
      const quotes = [...this.pending.values()].filter((quote) => client.symbols.has(quote.symbol));
      if (quotes.length) client.quotes(quotes);
    }
    this.pending.clear();
  }
  close() {
    if (this.reconnect) clearTimeout(this.reconnect);
    if (this.flush) clearInterval(this.flush);
    this.reconnect = undefined;
    this.flush = undefined;
    const socket = this.socket;
    this.socket = undefined;
    socket?.close();
    this.subscribed.clear();
    this.pending.clear();
    this.setMode('polling');
  }
}
export const liveMarket = new LiveMarketHub();
