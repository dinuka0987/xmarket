import { describe, it, expect } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { applyQuoteBatch, mergeQuotes, revaluePortfolio } from './live-quotes';
import { mergeHistoryQuote } from './live-history';
import type { Quote } from '../types';
const q: Quote = {
  symbol: 'AAPL',
  price: 150,
  change: 5,
  changePercent: 3,
  high: 155,
  low: 140,
  previousClose: 145,
  timestamp: '2026-01-02T15:01:00Z',
  source: 'Test fixture',
  freshness: 'streaming',
  currency: 'USD',
};
describe('live UI updates', () => {
  it('revalues current holdings without changing cost basis or realized P/L', () => {
    const result = revaluePortfolio(
      {
        complete: true,
        positions: [
          {
            symbol: 'AAPL',
            quantity: '2',
            cost: '200',
            realized: '30',
            value: 250,
            unrealized: 50,
          },
        ],
      },
      { AAPL: q },
    );
    expect(result.positions[0]).toMatchObject({
      value: 300,
      unrealized: 100,
      cost: '200',
      realized: '30',
    });
  });
  it('does not create holdings for an empty portfolio', () =>
    expect(revaluePortfolio({ complete: true, positions: [] }, { AAPL: q }).positions).toEqual([]));
  it('does not overwrite newer prices with an older REST snapshot', () => {
    const previous = { AAPL: q };
    expect(mergeQuotes(previous, [{ ...q, price: 100, timestamp: '2026-01-02T15:00:00Z' }])).toBe(
      previous,
    );
  });
  it('updates overview, stock details, and portfolio queries together', () => {
    const client = new QueryClient();
    client.setQueryData(['overview'], [{ ...q, price: 100 }]);
    client.setQueryData(['stock', 'AAPL'], {
      quote: { ...q, price: 100 },
      profile: { name: 'Test' },
    });
    client.setQueryData(['performance', 'p1'], {
      complete: true,
      positions: [{ symbol: 'AAPL', quantity: '2', cost: '200', value: 200, unrealized: 0 }],
    });
    applyQuoteBatch(client, [q]);
    expect(client.getQueryData(['overview'])).toMatchObject([{ price: 150 }]);
    expect(client.getQueryData(['stock', 'AAPL'])).toMatchObject({
      quote: { price: 150 },
      profile: { name: 'Test' },
    });
    expect(client.getQueryData(['performance', 'p1'])).toMatchObject({
      positions: [{ value: 300, unrealized: 100 }],
    });
  });
  it('updates only an existing matching candle and retains actual open/volume', () => {
    const history = [
      {
        time: Math.floor(Date.parse('2026-01-02T15:00:00Z') / 1000),
        open: 145,
        high: 148,
        low: 144,
        close: 146,
        volume: 100,
      },
    ];
    expect(mergeHistoryQuote(history, q, '1D', 'candlestick')[0]).toMatchObject({
      open: 145,
      close: 150,
      high: 150,
      volume: 100,
    });
  });
  it('never invents the open or volume of a new candle', () => {
    const history = [
      {
        time: Math.floor(Date.parse('2026-01-02T14:00:00Z') / 1000),
        open: 145,
        high: 148,
        low: 144,
        close: 146,
        volume: 100,
      },
    ];
    expect(mergeHistoryQuote(history, q, '1D', 'candlestick')).toBe(history);
    expect(mergeHistoryQuote(history, q, '1D', 'volume')).toBe(history);
    expect(mergeHistoryQuote(history, q, '1D', 'line')).toHaveLength(2);
  });
});
