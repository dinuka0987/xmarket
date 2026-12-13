import { Decimal } from 'decimal.js';
type Trade = {
  symbol: string;
  transactionType: string;
  quantity: { toString(): string };
  price: { toString(): string };
  fees: { toString(): string };
  currency: string;
};
export function calculatePositions(trades: Trade[], currency = 'USD') {
  const positions = new Map<
    string,
    { symbol: string; quantity: Decimal; cost: Decimal; realized: Decimal }
  >();
  for (const t of trades) {
    if (t.currency !== currency)
      throw new Error(
        'Currency conversion is unavailable. Record transactions in your portfolio currency.',
      );
    const p = positions.get(t.symbol) ?? {
      symbol: t.symbol,
      quantity: new Decimal(0),
      cost: new Decimal(0),
      realized: new Decimal(0),
    };
    const qty = new Decimal(t.quantity.toString()),
      price = new Decimal(t.price.toString()),
      fees = new Decimal(t.fees.toString());
    if (qty.lte(0) || price.lte(0) || fees.lt(0)) throw new Error('Invalid transaction amounts');
    if (t.transactionType === 'BUY') {
      p.quantity = p.quantity.plus(qty);
      p.cost = p.cost.plus(qty.mul(price)).plus(fees);
    } else {
      if (qty.gt(p.quantity)) throw new Error('Cannot sell more shares than held');
      const basis = p.cost.div(p.quantity).mul(qty);
      p.realized = p.realized.plus(qty.mul(price).minus(fees).minus(basis));
      p.cost = p.cost.minus(basis);
      p.quantity = p.quantity.minus(qty);
    }
    positions.set(t.symbol, p);
  }
  return [...positions.values()].map((p) => ({
    symbol: p.symbol,
    quantity: p.quantity.toString(),
    cost: p.cost.toString(),
    averageCost: p.quantity.isZero() ? '0' : p.cost.div(p.quantity).toString(),
    realized: p.realized.toString(),
  }));
}
