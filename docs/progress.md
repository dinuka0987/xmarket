# Development progress

Implemented source is available for all ten navigation views. Verification status must be read separately from implementation status.

- [x] Strict TypeScript workspace, React/Express applications
- [x] PostgreSQL schema, relationships, decimal values, initial migration
- [x] Registration, login/logout, revocable sessions, refresh rotation
- [x] Login-first routing and Firebase Google/email token exchange with verified-email linking
- [x] Configurable Gemini AI adapter for eligible free-tier accounts
- [x] Email verification/reset routes and UI (SMTP delivery needs configured service)
- [x] Dark/light responsive layout, loading/errors/empty states
- [x] Provider abstraction, backend-only keys, normalized quotes, timestamps
- [x] Shared Finnhub trade streaming, portfolio revaluation, quote timestamps, provider exchange status and 60-second fallback refresh
- [x] Search, stock details, historical chart intervals/types
- [x] Multiple persisted watchlists, rename/delete/reorder
- [x] Portfolio transactions, weighted cost basis, realized/unrealized P/L
- [x] Supported-field screener, sorting, saved filters, CSV
- [x] Source-attributed market/company news and headline filtering
- [x] Backend AI, conversation persistence, opt-in portfolio context
- [x] Price/percentage alerts, BullMQ worker, in-app notification history
- [x] Origin checks, rate limits, validation, ownership checks, security headers
- [x] Unit/API/UI tests and PostgreSQL integration tests
- [x] Dockerfiles, Compose, CI and setup documentation
- [x] Customer-facing error text without environment-variable or integration setup instructions
- [x] Unified production server, direct SPA navigation, immutable asset caching, private API no-store responses
- [x] Firebase frontend build arguments and Google popup-compatible production headers
- [x] HTTPS production Compose configuration, startup validation and configuration preflight
- [x] Local production HTTP smoke checks and isolated browser suite
- [x] GitHub Actions CI/CD source: validation, PostgreSQL/Redis container checks, GHCR releases, SSH deployment, health checks and application rollback
- [ ] Connect the GitHub repository and production server, then verify the first hosted pipeline run
- [x] Chromium browser flows: mobile navigation, registration/login/logout, watchlist persistence, portfolio transaction, alert creation, AI configuration state, stock search and chart controls
- [ ] Validate paid provider access and real SMTP delivery using supplied credentials
- [ ] Verify real Google OAuth and Firebase email delivery on the final production domain
- [ ] Verify BullMQ worker against a running Redis service
- [ ] Build/run the complete Docker stack on a working Docker daemon
- [ ] Production deployment and operational review

## Deliberate current limitations

The available quote adapter does not supply volume rankings, exchange-wide trending stocks, FTSE/Nikkei index quotes, P/E, earnings, dividend yield or 52-week metrics. The UI does not invent them. Screener supports price and change for a ten-symbol US universe. Portfolio valuation is latest-quote based; allocation visualization is implemented, while historical portfolio equity charts, daily portfolio P/L, FX conversions and corporate actions remain extensions. Chart MAX means the provider's requested history limit (5,000 bars), not guaranteed full listing history. News sentiment/comparisons are AI interpretations via prompts, not independently verified model outputs. Alerts use in-app notifications; email alert delivery and an admin console are outside the current product scope. Market status is not inferred from the user's clock. Production files are prepared but no public deployment has been performed.
