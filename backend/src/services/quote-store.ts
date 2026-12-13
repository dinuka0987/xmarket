import type { Quote } from '../providers/market.js';
export interface Trade {
  symbol: string;
  price: number;
  timestamp: number;
}
const sessionDate = (time: number) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(time);

export class QuoteStore {
  private snapshots = new Map<string, Quote>();
  private trades = new Map<string, Trade>();
  private connected = false;
  setConnected(connected: boolean) {
    this.connected = connected;
  }
  remember(quote: Quote): Quote {
    if (this.snapshots.size >= 500 && !this.snapshots.has(quote.symbol))
      this.snapshots.delete(this.snapshots.keys().next().value!);
    const previous = this.snapshots.get(quote.symbol);
    if (
      previous &&
      sessionDate(Date.parse(previous.timestamp)) === sessionDate(Date.parse(quote.timestamp))
    )
      quote = {
        ...quote,
        high: Math.max(previous.high, quote.high),
        low: previous.low > 0 && quote.low > 0 ? Math.min(previous.low, quote.low) : quote.low,
      };
    this.snapshots.set(quote.symbol, quote);
    return this.get(quote.symbol)!;
  }
  trade(trade: Trade): Quote | undefined {
    if (
      !Number.isFinite(trade.price) ||
      trade.price <= 0 ||
      !Number.isFinite(trade.timestamp) ||
      trade.timestamp <= 0 ||
      trade.timestamp > Date.now() + 60000
    )
      return;
    if ((this.trades.get(trade.symbol)?.timestamp ?? 0) > trade.timestamp) return;
    this.trades.set(trade.symbol, trade);
    const snapshot = this.snapshots.get(trade.symbol);
    if (snapshot && sessionDate(trade.timestamp) === sessionDate(Date.parse(snapshot.timestamp)))
      this.snapshots.set(trade.symbol, {
        ...snapshot,
        high: Math.max(snapshot.high, trade.price),
        low: snapshot.low > 0 ? Math.min(snapshot.low, trade.price) : trade.price,
      });
    if (this.trades.size > 500) this.trades.delete(this.trades.keys().next().value!);
    return this.get(trade.symbol);
  }
  get(symbol: string): Quote | undefined {
    const quote = this.snapshots.get(symbol);
    if (!quote) return;
    const trade = this.trades.get(symbol);
    // A prior session's previous-close reference cannot safely price today's P/L.
    if (
      !trade ||
      trade.timestamp < Date.parse(quote.timestamp) ||
      sessionDate(trade.timestamp) !== sessionDate(Date.parse(quote.timestamp))
    )
      return quote;
    const change = trade.price - quote.previousClose;
    return {
      ...quote,
      price: trade.price,
      change,
      changePercent:
        quote.previousClose > 0 ? (change / quote.previousClose) * 100 : quote.changePercent,
      high: Math.max(quote.high, trade.price),
      low: quote.low > 0 ? Math.min(quote.low, trade.price) : trade.price,
      timestamp: new Date(trade.timestamp).toISOString(),
      source: 'Finnhub trade stream',
      freshness: this.connected ? 'streaming' : 'latest-available',
    };
  }
}
export const quoteStore = new QuoteStore();
