import type { QueryClient } from '@tanstack/react-query';
import type { Quote } from '../types';

export type QuoteMap = Record<string, Quote>;
export function mergeQuotes(previous: QuoteMap, incoming: Quote[]): QuoteMap {
  let updated = previous;
  for (const quote of incoming) {
    const old = previous[quote.symbol];
    if (old && Date.parse(old.timestamp) > Date.parse(quote.timestamp)) continue;
    if (
      old &&
      old.price === quote.price &&
      old.timestamp === quote.timestamp &&
      old.freshness === quote.freshness &&
      old.high === quote.high &&
      old.low === quote.low &&
      old.previousClose === quote.previousClose &&
      old.change === quote.change &&
      old.changePercent === quote.changePercent
    )
      continue;
    if (updated === previous) updated = { ...previous };
    updated[quote.symbol] = quote;
  }
  return updated;
}
interface LivePosition {
  symbol: string;
  quantity: string;
  cost: string;
  value: number | null;
  unrealized: number | null;
  quote?: Quote | null;
}
interface Performance {
  positions: LivePosition[];
  complete: boolean;
}
export function revaluePortfolio<T extends Performance>(portfolio: T, quotes: QuoteMap): T {
  const positions = portfolio.positions.map((position) => {
    const quote = quotes[position.symbol];
    if (
      !quote ||
      (position.quote && Date.parse(position.quote.timestamp) > Date.parse(quote.timestamp))
    )
      return position;
    const value = Number(position.quantity) * quote.price;
    return { ...position, quote, value, unrealized: value - Number(position.cost) };
  });
  return {
    ...portfolio,
    positions,
    complete: positions.every((position) => position.value !== null),
  };
}
export function cacheQuotes(client: QueryClient, quotes: Quote[]) {
  client.setQueryData<QuoteMap>(['live-quotes'], (previous) => mergeQuotes(previous ?? {}, quotes));
}
export function applyQuoteBatch(client: QueryClient, quotes: Quote[]) {
  cacheQuotes(client, quotes);
  const incoming = Object.fromEntries(quotes.map((quote) => [quote.symbol, quote]));
  client.setQueriesData<Quote[]>({ queryKey: ['overview'] }, (previous) =>
    previous?.map((quote) =>
      Date.parse(incoming[quote.symbol]?.timestamp ?? '') >= Date.parse(quote.timestamp)
        ? incoming[quote.symbol]
        : quote,
    ),
  );
  for (const quote of quotes)
    client.setQueryData<{ quote: Quote; profile: unknown }>(['stock', quote.symbol], (previous) =>
      previous && Date.parse(quote.timestamp) >= Date.parse(previous.quote.timestamp)
        ? { ...previous, quote }
        : previous,
    );
  client.setQueriesData<Performance>({ queryKey: ['performance'] }, (previous) =>
    previous ? revaluePortfolio(previous, incoming) : previous,
  );
}
