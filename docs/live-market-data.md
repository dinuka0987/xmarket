# Automatic market prices

The application uses the configured Finnhub API key for a shared server-side trade-stream connection. The dashboard, active stock, watchlists and recorded holdings contribute to the subscribed symbols (40 unique symbols per API process). Credentials remain on the backend. Browser sessions are authenticated, Origin-checked and periodically revalidated.

Observed trades update prices, daily changes, portfolio estimates, unrealized profit/loss and allocation. The latest actual trade timestamp is displayed rather than substituting the browser's clock. Cost basis and realized profit/loss change only when transactions change. The UI never animates random or fabricated prices to simulate activity.

Historical lines/areas can show a latest observed quote. Existing current-period candles can update their close/high/low, but new candle opens and volume are not invented. Chart instances are retained across updates so live prices do not reset user zoom.

If streaming disconnects or is unavailable under the provider plan, the backend reconnects with backoff and automatic 60-second quote refresh remains active. Snapshot requests are cached and concurrent duplicates share one outbound request. Screener values update from current quotes; result membership is rechecked periodically. Price alerts continue using the separate one-minute BullMQ worker.

For personal portfolio values, first create a portfolio and record actual holdings. No brokerage balance is linked, and no example positions are inserted into user accounts. The displayed market value is an estimate from recorded quantities and available quotes. USD remains the supported portfolio currency; this change does not add FX conversions.

The US exchange-status endpoint is the source for open/closed labels. During weekends, holidays and closed sessions, prices may remain at the last actual trade. A connected provider socket does not mean that prices must move. Subscription coverage, latency, exchange permissions and licensing still apply.

Production streaming needs a persistent Node backend and a same-origin reverse proxy/host supporting WebSocket upgrades. Do not assume that a frontend-only static deployment will run the backend stream. Multiple API processes need coordinated provider connection/quote quotas before scaling horizontally.

Verified separately: a real Finnhub stream connection and a real provider market-status response. Unit and browser tests inject explicit test-only frames to verify updates, disconnection fallback, unchanged cost basis/realized P&L, ordering protection, candle integrity, and preserved chart instances. Closed-session live price movement cannot be verified by fabricating trades.
