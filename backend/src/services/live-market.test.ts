import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import type WebSocket from 'ws';
const { quote } = vi.hoisted(() => ({ quote: vi.fn() }));
vi.mock('../providers/market.js', () => ({ market: { quote } }));
import { LiveMarketHub } from './live-market.js';
import { quoteStore } from './quote-store.js';
class FakeSocket extends EventEmitter {
  readyState = 0;
  send = vi.fn();
  close = () => {
    this.readyState = 3;
    this.emit('close');
  };
}
let hub: LiveMarketHub;
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv('FINNHUB_API_KEY', 'test-only-key');
  quote.mockImplementation(async (symbol: string) =>
    quoteStore.remember({
      symbol,
      price: 100,
      previousClose: 99,
      high: 105,
      low: 95,
      change: 1,
      changePercent: 1,
      timestamp: new Date(Date.now() - 5000).toISOString(),
      source: 'Test fixture',
      freshness: 'latest-available',
      currency: 'USD',
    }),
  );
});
afterEach(() => {
  hub?.close();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
describe('shared provider stream', () => {
  it('shares one upstream connection and one symbol subscription across clients', async () => {
    const socket = new FakeSocket();
    const connect = vi.fn(() => socket as unknown as WebSocket);
    hub = new LiveMarketHub(connect);
    hub.subscribe('one', ['AAPL'], vi.fn(), vi.fn());
    hub.subscribe('two', ['AAPL'], vi.fn(), vi.fn());
    socket.readyState = 1;
    socket.emit('open');
    await vi.advanceTimersByTimeAsync(300);
    expect(connect).toHaveBeenCalledTimes(1);
    expect(socket.send).toHaveBeenCalledTimes(1);
    expect(JSON.parse(socket.send.mock.calls[0][0])).toEqual({ type: 'subscribe', symbol: 'AAPL' });
  });
  it('publishes normalized trade updates to subscribed clients', async () => {
    const socket = new FakeSocket();
    hub = new LiveMarketHub(() => socket as unknown as WebSocket);
    const receive = vi.fn();
    hub.subscribe('one', ['LIVETEST'], receive, vi.fn());
    socket.readyState = 1;
    socket.emit('open');
    await vi.advanceTimersByTimeAsync(300);
    socket.emit(
      'message',
      Buffer.from(
        JSON.stringify({ type: 'trade', data: [{ s: 'LIVETEST', p: 110, t: Date.now() }] }),
      ),
    );
    await vi.advanceTimersByTimeAsync(300);
    expect(receive).toHaveBeenLastCalledWith([
      expect.objectContaining({ symbol: 'LIVETEST', price: 110, freshness: 'streaming' }),
    ]);
  });
  it('switches to fallback and reconnects after a disconnect', async () => {
    const socket = new FakeSocket();
    const connect = vi.fn(() => socket as unknown as WebSocket);
    hub = new LiveMarketHub(connect);
    const status = vi.fn();
    hub.subscribe('one', ['AAPL'], vi.fn(), status);
    socket.readyState = 1;
    socket.emit('open');
    socket.close();
    expect(status).toHaveBeenLastCalledWith('polling');
    await vi.advanceTimersByTimeAsync(2000);
    expect(connect).toHaveBeenCalledTimes(2);
  });
  it('releases the upstream socket when the last browser leaves', () => {
    const socket = new FakeSocket();
    hub = new LiveMarketHub(() => socket as unknown as WebSocket);
    hub.subscribe('one', ['AAPL'], vi.fn(), vi.fn());
    hub.unsubscribe('one');
    expect(socket.readyState).toBe(3);
    expect(vi.getTimerCount()).toBe(0);
  });
});
