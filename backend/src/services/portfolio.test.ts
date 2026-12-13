import { describe, it, expect } from 'vitest';
import { calculatePositions } from './portfolio.js';
const buy = (quantity: string, price: string, fees = '0') => ({
  symbol: 'AAPL',
  transactionType: 'BUY',
  quantity,
  price,
  fees,
  currency: 'USD',
});
describe('portfolio accounting', () => {
  it('adds fees to cost basis', () => {
    expect(calculatePositions([buy('10', '100', '5')])[0].cost).toBe('1005');
  });
  it('uses weighted average cost for partial sales', () => {
    const p = calculatePositions([
      buy('10', '100', '5'),
      { ...buy('4', '120', '2'), transactionType: 'SELL' },
    ])[0];
    expect(p.quantity).toBe('6');
    expect(p.cost).toBe('603');
    expect(p.realized).toBe('76');
  });
  it('preserves exact fractional amounts', () => {
    const p = calculatePositions([buy('0.1', '0.2'), buy('0.2', '0.2')])[0];
    expect(p.quantity).toBe('0.3');
    expect(p.cost).toBe('0.06');
  });
  it('rejects overselling', () =>
    expect(() => calculatePositions([{ ...buy('1', '100'), transactionType: 'SELL' }])).toThrow(
      'more shares',
    ));
  it('rejects unconverted currencies', () =>
    expect(() => calculatePositions([{ ...buy('1', '100'), currency: 'EUR' }])).toThrow(
      'Currency conversion',
    ));
  it('closes positions without division by zero', () => {
    const p = calculatePositions([
      buy('1', '100'),
      { ...buy('1', '110'), transactionType: 'SELL' },
    ])[0];
    expect(p.averageCost).toBe('0');
    expect(p.realized).toBe('10');
  });
  it('rejects invalid amounts', () =>
    expect(() => calculatePositions([buy('-1', '100')])).toThrow('Invalid'));
});
