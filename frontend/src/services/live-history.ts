import type { Quote } from '../types';
import type { Candle } from '../charts/PriceChart';
export function mergeHistoryQuote(
  history: Candle[],
  quote: Quote | undefined,
  range: string,
  type: string,
): Candle[] {
  if (!history.length || !quote || type === 'volume') return history;
  const last = history[history.length - 1];
  const time = Math.floor(Date.parse(quote.timestamp) / 1000);
  if (!Number.isFinite(time) || time < last.time) return history;
  const interval = range === '1D' ? 300 : range === '1W' ? 3600 : 86400;
  if (Math.floor(time / interval) === Math.floor(last.time / interval))
    return [
      ...history.slice(0, -1),
      {
        ...last,
        close: quote.price,
        high: Math.max(last.high, quote.price),
        low: Math.min(last.low, quote.price),
      },
    ];
  // A line can show an observed quote. Never invent an unobserved candle's open or volume.
  if (type === 'line' || type === 'area')
    return [
      ...history,
      { time, open: quote.price, high: quote.price, low: quote.price, close: quote.price },
    ];
  return history;
}
