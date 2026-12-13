# API reference

Interactive Swagger reference: `http://localhost:4000/api/docs/`. Machine-readable OpenAPI: `/api/openapi.json`.

Successful JSON uses `{ "data": ... }`, with optional `meta` for source/scope information. Failures use `{ "error": { "message": "..." } }`. Status codes distinguish validation (400), authentication (401), forbidden origin (403), inaccessible resources (404), conflicts (409), unsupported capability (422), rate limits (429), upstream failures (502), and missing configuration (503).

All browser mutations require `Origin: <APP_ORIGIN>`. Session cookies are HTTP-only. Login/registration set both cookies; refresh rotates the refresh secret; logout revokes its database session. Production requires HTTPS. Protected endpoints enforce resource ownership irrespective of role.

| Group          | Routes                                                                                                                                                          |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication | POST /auth/register, /login, /logout, /refresh, /forgot-password, /reset-password, /verify-email, /send-verification; GET /auth/me; PUT /auth/profile           |
| Stocks         | GET /stocks/search?q=, /stocks/market-overview, /stocks/top-gainers, /stocks/top-losers, /stocks/most-active, /stocks/:symbol, /stocks/:symbol/history?range=1Y |
| Watchlists     | GET/POST /watchlists; PUT/DELETE /watchlists/:id; POST /watchlists/:id/stocks; DELETE /watchlists/:id/stocks/:symbol; PUT /watchlists/:id/order                 |
| Portfolio      | GET/POST /portfolios; GET /portfolios/:id; POST /portfolios/:id/transactions; GET /portfolios/:id/performance                                                   |
| Screener       | GET /screener?minPrice=&maxPrice=&minChange=&sort=&direction=&page=; GET/POST /screener/saved                                                                   |
| News           | GET /news, /news/:symbol                                                                                                                                        |
| AI             | POST /ai/chat, /ai/stock-analysis, /ai/compare; GET /ai/conversations                                                                                           |
| Alerts         | GET/POST /alerts; PUT/DELETE /alerts/:id                                                                                                                        |
| Notifications  | GET /notifications; PUT /notifications/:id/read                                                                                                                 |
| Preferences    | GET/PUT /settings                                                                                                                                               |
| Operations     | GET /health, /ready, /openapi.json, /docs/                                                                                                                      |

All routes above use the `/api` prefix. `/ws` is cookie-authenticated and checks the browser Origin and revocable session. Send `{ "type":"subscribe", "symbols":["AAPL","MSFT"] }` (up to 40 symbols). The legacy `{ "symbol":"AAPL" }` subscription request is also accepted. The server emits `{ "type":"quotes", "data":[...] }` batches and `{ "type":"status", "mode":"connecting|streaming|polling" }`. A shared Finnhub trade stream produces observed price updates, with a 60-second quote fallback, exponential reconnection backoff, and timestamp checks. The provider key is never sent to the browser.

`GET /api/stocks/market-status` returns the provider's US exchange status and timestamp. `GET /api/stocks/quotes?symbols=AAPL,MSFT` returns available normalized quotes for up to 40 symbols. Quote `freshness` is `streaming` only for connected-stream observations; otherwise it remains `latest-available`. A connected stream does not imply that the exchange is open or that a trade has just happened.

Create a transaction with `{ "symbol":"AAPL", "transactionType":"BUY", "quantity":2, "price":100, "fees":1, "currency":"USD", "transactionDate":"2025-01-01T00:00:00Z" }`. Decimal values are serialized as strings in persisted records. Position valuations may be null if current quotes are unavailable; `complete` identifies whether total estimated value can be computed.

AI requests accept `{ "message":"Explain diversification", "symbols":["AAPL","MSFT"], "includePortfolio":false, "conversationId":"optional" }`. The analysis/compare routes share the chat implementation: include the requested comparison or analysis in the message and supply context symbols.
