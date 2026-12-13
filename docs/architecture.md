# Architecture

The npm workspace separates a React/Vite client, an Express API, shared contracts, and deployment files. Strict TypeScript is enabled in both applications.

The client uses React Router, TanStack Query for remote data, Zustand for local theme preference, React Hook Form/Zod for account forms, Tailwind CSS, a shadcn-style Radix/CVA button, Lucide icons, and TradingView Lightweight Charts.

The server owns credentials, identity, authorization, provider normalization, calculations, and persistence. Prisma targets PostgreSQL. A separate BullMQ worker uses Redis to check alerts. Market requests use bounded in-process caching and in-flight request deduplication; this is per API process, not a distributed cache. A shared Finnhub trade WebSocket subscribes to the browser's dashboard, watched and held symbols, with up to 40 unique symbols per API process. Trade updates are batched at 250 milliseconds and merged with actual quote snapshots for daily-change reference values. Failed streams reconnect with backoff, while authenticated browser sockets and REST observers retain a 60-second quote fallback. The client updates quote and portfolio query caches without reloading the page.

## Identity and ownership

Passwords use Argon2id. Access JWTs last 15 minutes and refer to database-backed sessions. Refresh secrets are hashed, rotated atomically, and stored in HTTP-only cookies. Session lookup makes logout and password resets revoke access immediately. Browser writes must carry the configured Origin; CORS allows only that origin. Production cookies use Secure. User IDs come exclusively from verified sessions. Resource lookups and mutations enforce ownership.

Email verification and recovery tokens are random, hashed, expiring, and single-use. SMTP is required to deliver links; tokens are never returned to the browser or logged. Registration currently permits unverified accounts; verification status is visible in settings. USER/ADMIN roles are stored, but no administrator management interface is provided.

## Data providers

`MarketProvider` defines quote, search, company profile, history and news contracts. Finnhub implements quotes/search/profile/news; Twelve Data implements historical OHLCV. Zod validates provider payloads. Requests have timeouts, bounded retries for transient errors, and cache expiry. API keys remain server-side.

Quotes include source and provider timestamp. ETFs SPY, QQQ and DIA are explicitly labeled index proxies. Market movers and screener results cover a documented ten-symbol universe, not the entire exchange. There are no fabricated price series or fallback financial values. Missing subscriptions and credentials produce unavailable states. A quote timestamp is not proof of a real-time subscription.

## Accounting

PostgreSQL decimals and decimal.js preserve cost-basis arithmetic. Weighted average cost includes buy fees; sale fees reduce realized proceeds. Overselling, unsupported currencies and invalid amounts are rejected. Transactions are validated chronologically inside serializable transactions to prevent concurrent overselling. Only USD is currently supported. Brokerage execution, tax reporting, FX conversion and corporate-action adjustments are outside this implementation.

## AI

AI requests are authenticated. Users supply up to five context tickers and can opt into portfolio context. The backend retrieves quotes, company profiles and headlines, sends a bounded conversation to the AI provider, and persists messages. Prompts identify sources, dates, missing data and interpretation limits. These are application guardrails, not a guarantee that every model response is correct.

## Deployment boundaries

The included Compose stack is local development infrastructure. Before public deployment use HTTPS, strong unique database credentials, managed backups, a single trusted proxy configuration, a real email sender and provider licenses. Do not expose PostgreSQL or Redis publicly. For horizontal scaling, replace per-process market caching/rate limits with shared Redis controls and centralize outbound provider quotas.

Provider documentation: [Finnhub](https://finnhub.io/docs/api/quote), [Twelve Data](https://twelvedata.com/docs), [OpenAI](https://developers.openai.com/api/reference/resources/chat).
