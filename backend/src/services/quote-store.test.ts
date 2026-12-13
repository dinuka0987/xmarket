import { describe, it, expect } from 'vitest';
import { QuoteStore } from './quote-store.js';
import type { Quote } from '../providers/market.js';
const quote: Quote = {
  symbol: 'TEST',
  price: 100,
  change: 1,
  changePercent: 1,
  high: 105,
  low: 95,
  previousClose: 99,
  timestamp: '2026-01-02T15:00:00Z',
  source: 'Test fixture',
  freshness: 'latest-available',
  currency: 'USD',
};
describe('live quote store', () => {
  it('merges real trade prices and recomputes daily changes', () => {
    const store = new QuoteStore();
    store.remember(quote);
    store.setConnected(true);
    const updated = store.trade({
      symbol: 'TEST',
      price: 110,
      timestamp: Date.parse('2026-01-02T15:01:00Z'),
    });
    expect(updated).toMatchObject({ price: 110, change: 11, freshness: 'streaming', high: 110 });
    expect(updated?.changePercent).toBeCloseTo((11 / 99) * 100);
  });
  it('ignores out of order ticks', () => {
    const store = new QuoteStore();
    store.remember(quote);
    store.trade({ symbol: 'TEST', price: 110, timestamp: Date.parse('2026-01-02T15:01:00Z') });
    store.trade({ symbol: 'TEST', price: 90, timestamp: Date.parse('2026-01-02T15:00:30Z') });
    expect(store.get('TEST')?.price).toBe(110);
  });
  it('retains intraday high after price falls and cached snapshots refresh', () => {
    const store = new QuoteStore();
    store.remember(quote);
    store.trade({ symbol: 'TEST', price: 120, timestamp: Date.parse('2026-01-02T15:01:00Z') });
    store.trade({ symbol: 'TEST', price: 108, timestamp: Date.parse('2026-01-02T15:02:00Z') });
    expect(store.remember(quote).high).toBe(120);
  });
  it('does not use a prior session previous-close to fabricate today change', () => {
    const store = new QuoteStore();
    store.remember(quote);
    expect(
      store.trade({ symbol: 'TEST', price: 120, timestamp: Date.parse('2026-01-05T15:01:00Z') })
        ?.price,
    ).toBe(100);
  });
  it('does not label disconnected prices as streaming', () => {
    const store = new QuoteStore();
    store.remember(quote);
    store.trade({ symbol: 'TEST', price: 110, timestamp: Date.parse('2026-01-02T15:01:00Z') });
    expect(store.get('TEST')?.freshness).toBe('latest-available');
  });
  it('rejects invalid prices and future timestamps', () => {
    const store = new QuoteStore();
    store.remember(quote);
    expect(store.trade({ symbol: 'TEST', price: NaN, timestamp: 1 })).toBeUndefined();
    expect(
      store.trade({ symbol: 'TEST', price: 100, timestamp: Date.now() + 120000 }),
    ).toBeUndefined();
  });
});
