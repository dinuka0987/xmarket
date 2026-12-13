import { z } from 'zod';
import { AppError } from '../utils/errors.js';
import { quoteStore } from '../services/quote-store.js';
export const symbolSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9.^:-]{1,20}$/);
export const universe = [
  'SPY',
  'QQQ',
  'DIA',
  'NVDA',
  'AAPL',
  'MSFT',
  'AMZN',
  'GOOGL',
  'META',
  'TSLA',
];
export interface Quote {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  high: number;
  low: number;
  previousClose: number;
  timestamp: string;
  source: string;
  freshness: string;
  currency: string;
}
export interface MarketProvider {
  quote(symbol: string): Promise<Quote>;
  search(q: string): Promise<unknown[]>;
  history(symbol: string, range: string): Promise<unknown[]>;
  news(symbol?: string): Promise<unknown[]>;
  profile(symbol: string): Promise<unknown>;
}
const cache = new Map<string, { expires: number; value: unknown }>();
const inFlight = new Map<string, Promise<unknown>>();
export async function providerFetch(url: URL, ttl = 60000): Promise<unknown> {
  const key = url.toString();
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;
  const existing = inFlight.get(key);
  if (existing) return existing;
  const request = fetchProvider(url, ttl).finally(() => inFlight.delete(key));
  inFlight.set(key, request);
  return request;
}
async function fetchProvider(url: URL, ttl: number): Promise<unknown> {
  const key = url.toString();
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
      if (response.status === 429 || response.status >= 500) {
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
          continue;
        }
        throw new AppError(503, 'Market provider rate limit or outage. Please retry later.');
      }
      if (!response.ok)
        throw new AppError(
          502,
          'Market data is unavailable for this request. Please try another symbol or time range.',
        );
      const value: unknown = await response.json();
      if (cache.size >= 1000) cache.delete(cache.keys().next().value!);
      cache.set(key, { expires: Date.now() + ttl, value });
      return value;
    } catch (error) {
      if (error instanceof AppError) throw error;
      if (attempt === 2)
        throw new AppError(502, 'Market provider timed out or returned an invalid response.');
    }
  }
  throw new AppError(502, 'Market provider unavailable');
}
class FinnhubProvider implements MarketProvider {
  async request(path: string, params: Record<string, string> = {}) {
    if (!process.env.FINNHUB_API_KEY)
      throw new AppError(503, 'Market data is temporarily unavailable. Please try again later.');
    const url = new URL('https://finnhub.io/api/v1/' + path);
    Object.entries({ ...params, token: process.env.FINNHUB_API_KEY }).forEach(([k, v]) =>
      url.searchParams.set(k, v),
    );
    return providerFetch(url);
  }
  async quote(symbol: string): Promise<Quote> {
    const q = z
      .object({
        c: z.number().positive(),
        d: z.number().nullable(),
        dp: z.number().nullable(),
        h: z.number(),
        l: z.number(),
        pc: z.number().positive(),
        t: z.number().positive(),
      })
      .parse(await this.request('quote', { symbol }));
    return quoteStore.remember({
      symbol,
      price: q.c,
      change: q.d ?? q.c - q.pc,
      changePercent: q.dp ?? 0,
      high: q.h,
      low: q.l,
      previousClose: q.pc,
      timestamp: new Date(q.t * 1000).toISOString(),
      source: 'Finnhub',
      freshness: 'latest-available',
      currency: 'USD',
    });
  }
  async search(q: string) {
    const r = z
      .object({
        result: z.array(
          z.object({
            symbol: z.string(),
            description: z.string(),
            type: z.string(),
            displaySymbol: z.string(),
          }),
        ),
      })
      .parse(await this.request('search', { q }));
    return r.result.slice(0, 20);
  }
  async profile(symbol: string) {
    return z
      .object({
        name: z.string().optional(),
        ticker: z.string().optional(),
        logo: z.string().optional(),
        exchange: z.string().optional(),
        marketCapitalization: z.number().optional(),
        finnhubIndustry: z.string().optional(),
        weburl: z.string().optional(),
        currency: z.string().optional(),
      })
      .parse(await this.request('stock/profile2', { symbol }));
  }
  async history(symbol: string, range: string) {
    if (!process.env.TWELVE_DATA_API_KEY)
      throw new AppError(
        503,
        'Historical prices are temporarily unavailable. Please try again later.',
      );
    const counts: Record<string, number> = {
      '1D': 78,
      '1W': 35,
      '1M': 22,
      '3M': 66,
      '6M': 132,
      '1Y': 252,
      '5Y': 1260,
      MAX: 5000,
    };
    const url = new URL('https://api.twelvedata.com/time_series');
    Object.entries({
      symbol,
      interval: range === '1D' ? '5min' : range === '1W' ? '1h' : '1day',
      outputsize: String(counts[range] ?? 252),
      apikey: process.env.TWELVE_DATA_API_KEY,
      timezone: 'UTC',
    }).forEach(([k, v]) => url.searchParams.set(k, v));
    const r = z
      .object({
        values: z.array(
          z.object({
            datetime: z.string(),
            open: z.coerce.number(),
            high: z.coerce.number(),
            low: z.coerce.number(),
            close: z.coerce.number(),
            volume: z.coerce.number().optional(),
          }),
        ),
      })
      .safeParse(await providerFetch(url, 300000));
    if (!r.success)
      throw new AppError(502, 'Historical data unavailable for this symbol or subscription.');
    return r.data.values.reverse().map((v) => ({
      ...v,
      time: Math.floor(new Date(v.datetime.replace(' ', 'T') + 'Z').getTime() / 1000),
    }));
  }
  async news(symbol?: string) {
    const today = new Date().toISOString().slice(0, 10),
      from = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
    return z
      .array(
        z.object({
          id: z.number(),
          headline: z.string(),
          summary: z.string(),
          source: z.string(),
          url: z.string().url(),
          datetime: z.number(),
          image: z.string().optional(),
          category: z.string().optional(),
        }),
      )
      .parse(
        await this.request(
          symbol ? 'company-news' : 'news',
          symbol ? { symbol, from, to: today } : { category: 'general' },
        ),
      )
      .slice(0, 40);
  }
}
export const market: MarketProvider = new FinnhubProvider();
