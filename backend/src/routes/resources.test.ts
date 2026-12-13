import { afterEach, describe, expect, it, vi } from 'vitest';
import { transactionSchema } from './resources.js';

afterEach(() => vi.useRealTimers());
const trade = {
  symbol: 'AAPL',
  transactionType: 'BUY',
  quantity: 1,
  price: 100,
  transactionDate: '2030-01-01T12:00:00Z',
};
describe('transaction dates on a long-running server', () => {
  it('accepts today’s transactions after the server has been running for days', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2030-01-01T12:00:00Z'));
    expect(transactionSchema.safeParse(trade).success).toBe(true);
    vi.setSystemTime(new Date('2030-01-04T12:00:00Z'));
    expect(
      transactionSchema.safeParse({ ...trade, transactionDate: '2030-01-04T12:00:00Z' }).success,
    ).toBe(true);
  });
  it('still rejects future dates relative to the time of each request', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2029-12-29T12:00:00Z'));
    expect(transactionSchema.safeParse(trade).success).toBe(false);
  });
});
