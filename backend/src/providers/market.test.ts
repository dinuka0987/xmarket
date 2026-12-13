import { afterEach, describe, it, expect, vi } from 'vitest';
import { market, symbolSchema, providerFetch } from './market.js';
afterEach(() => vi.unstubAllGlobals());
describe('market provider', () => {
  it('shares simultaneous provider requests to conserve API quota', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const url = new URL('https://example.com/test-single-flight');
    const [first, second] = await Promise.all([providerFetch(url), providerFetch(url)]);
    expect(first).toEqual({ ok: true });
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('normalizes tickers and rejects malformed symbols', () => {
    expect(symbolSchema.parse('aapl')).toBe('AAPL');
    expect(symbolSchema.safeParse('<script>').success).toBe(false);
  });
  it('returns a configuration error without a key', async () => {
    delete process.env.FINNHUB_API_KEY;
    await expect(market.quote('AAPL')).rejects.toMatchObject({
      status: 503,
      message: 'Market data is temporarily unavailable. Please try again later.',
    });
  });
  it('normalizes a provider quote with source and timestamp', async () => {
    process.env.FINNHUB_API_KEY = 'test';
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({ c: 100, d: 1, dp: 1.01, h: 102, l: 98, pc: 99, t: 1730000000 }),
            { status: 200 },
          ),
        ),
    );
    const quote = await market.quote('TEST');
    expect(quote.price).toBe(100);
    expect(quote.source).toBe('Finnhub');
    expect(quote.timestamp).toBe(new Date(1730000000000).toISOString());
    expect(quote.freshness).toBe('latest-available');
    delete process.env.FINNHUB_API_KEY;
  });
  it('rejects malformed financial responses', async () => {
    process.env.FINNHUB_API_KEY = 'test2';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ c: 0 }), { status: 200 })),
    );
    await expect(market.quote('INVALID')).rejects.toThrow();
    delete process.env.FINNHUB_API_KEY;
  });
  it('does not invent historical prices without credentials', async () => {
    delete process.env.TWELVE_DATA_API_KEY;
    await expect(market.history('AAPL', '1Y')).rejects.toMatchObject({
      status: 503,
      message: 'Historical prices are temporarily unavailable. Please try again later.',
    });
  });
});
