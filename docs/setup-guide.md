# Setup guide

For public hosting, see [Production deployment](production-deployment.md). The root Dockerfile serves the website, API and WebSocket together; `compose.production.yml` adds HTTPS and the production services.

Requirements: Node.js 24, npm, PostgreSQL and optionally Redis. Docker Compose can provide the services.

```powershell
npm ci
npm run setup
npm run db:generate
docker compose up -d postgres redis
npm run db:migrate
npm run dev
```

`npm run setup` creates `.env` only when missing and generates a local JWT secret. Edit `.env` to supply provider keys. Frontend: http://localhost:5173. Backend: http://localhost:4000/api/health. Keep `.env` out of Git.

If Docker is unavailable, `npm run db:local` starts an embedded PostgreSQL instance bound to 127.0.0.1:5432 with development credentials, stored under ignored `.local-postgres/`. Keep it running in another terminal. This is a development convenience; do not use it for public deployments. Run migrations after the database starts.

## Integrations

- FINNHUB_API_KEY: quotes, search, profiles, market/company news.
- TWELVE_DATA_API_KEY: historical charts; symbol/interval availability depends on your plan.
- OPENAI_API_KEY / OPENAI_MODEL: server-side Market AI requests, billed by the provider.
- SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASS / MAIL_FROM: email verification and recovery. Without SMTP these actions return a configuration error.
- REDIS_URL: background alert queue. Run `npm run worker` separately. Without the worker, alerts are saved but are not evaluated.

## Validation

```powershell
npm run lint
npm test
$env:TEST_DATABASE_URL='postgresql://xmarket:xmarket@localhost:5432/xmarket'
npm test
npm run build
npx playwright install chromium
$env:XMARKET_E2E_ISOLATED='true'
npm run test:e2e
```

Database tests skip unless TEST_DATABASE_URL is set. Use a disposable database with migrations applied. Browser tests create accounts and saved resources; use a development database. Provider tests and browser chart tests use explicit test fixtures; the application never serves these fixtures as live data. Real provider/SMTP calls need credentials and remain separate from deterministic CI tests.

## Full container stack

```powershell
docker compose up --build
```

Open http://localhost:8080. Compose supplies internal database/Redis URLs and the browser origin. Migrations run before backend/worker startup. This configuration uses HTTP development cookies. Public hosting requires NODE_ENV=production, HTTPS, a matching APP_ORIGIN and a secure reverse proxy. Secure cookies will not work over plain HTTP.

The Vite development server proxies API/WebSocket requests. For a separately hosted frontend, configure the host to proxy `/api` and `/ws` to your backend; the current client intentionally uses same-origin URLs. Use the included Nginx config as a reference. Never put server API keys in VITE_* variables.
