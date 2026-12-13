<p align="center">
  <img src="frontend/public/favicon.svg" alt="XMarket logo" width="76" />
</p>

<h1 align="center">XMarket</h1>

<p align="center">Stock research, portfolio tracking, and AI insights in one workspace.</p>

<p align="center">
  <a href="#screenshots">Screenshots</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#get-your-api-keys">API setup</a> ·
  <a href="#firebase-authentication">Firebase</a> ·
  <a href="#deployment">Deployment</a> ·
  <a href="#cicd-with-github-actions">CI/CD</a>
</p>

XMarket is a full-stack TypeScript application built with React, Express, PostgreSQL, and Prisma. Research stocks, organize watchlists, record investment transactions, follow market news, and ask an AI assistant questions with optional market and portfolio context.

**XMarket tracks investments; it does not place brokerage orders.** Financial data comes from your configured providers. Missing integrations show an unavailable state rather than fabricated prices.

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Technology stack](#technology-stack)
- [Requirements](#requirements)
- [Quick start](#quick-start)
- [Get your API keys](#get-your-api-keys)
- [Firebase authentication](#firebase-authentication)
- [Environment variables](#environment-variables)
- [Email delivery](#email-delivery)
- [Run with Docker](#run-with-docker)
- [Using XMarket](#using-xmarket)
- [How live prices work](#how-live-prices-work)
- [Project structure](#project-structure)
- [Architecture](#architecture)
- [Commands and testing](#commands-and-testing)
- [Deployment](#deployment)
- [CI/CD with GitHub Actions](#cicd-with-github-actions)
- [Upload this project to GitHub](#upload-this-project-to-github)
- [Troubleshooting](#troubleshooting)
- [Current scope and limitations](#current-scope-and-limitations)
- [Further documentation](#further-documentation)
- [Contributing and license](#contributing-and-license)

## Features

| Area           | Included functionality                                                                                                                 |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication | Login-first routing, Firebase Google/email sign-in, native email/password fallback, HTTP-only sessions, refresh-token rotation, logout |
| Dashboard      | Market overview, quote timestamps, exchange status, portfolio summary, allocation, watchlist, movers, news                             |
| Stock research | Company/symbol search, company profiles, historical charts, multiple ranges and chart types                                            |
| Live prices    | Shared Finnhub trade stream, reconnect handling, automatic 60-second snapshot fallback                                                 |
| Watchlists     | Multiple saved lists, add/remove symbols, rename, reorder                                                                              |
| Portfolios     | Buy/sell records, fees, weighted cost basis, realized/unrealized P&L, quote-based valuation, allocation                                |
| Screener       | Price and daily-change filters, sorting, saved screens, CSV export                                                                     |
| News           | Market/company headlines, source links, headline filtering                                                                             |
| AI insights    | Gemini or OpenAI, saved conversations, optional stock symbols and portfolio context                                                    |
| Alerts         | Price/percentage conditions, Redis/BullMQ evaluation, in-app notifications                                                             |
| Interface      | Responsive desktop/mobile layouts, collapsible navigation, dark/light themes                                                           |
| Delivery       | Automated checks, production Docker image, HTTPS stack, GitHub Actions workflow                                                        |

## Screenshots

These screenshots show the actual application rendered with **sample UI-test data**. Names, prices, and portfolio amounts are illustrative; new accounts start with their own empty workspace.

### Dashboard

![XMarket dashboard with market prices, portfolio summary, chart and watchlist](docs/images/dashboard.png)

<details>
<summary>View login, portfolio, AI, light theme, and mobile previews</summary>

### Google and email login

![XMarket login page with Google and email sign-in](docs/images/login.png)

### Portfolio and allocation

![XMarket holdings, valuation and allocation](docs/images/portfolio.png)

### AI research workspace

![XMarket Intelligence research conversation](docs/images/ai-insights.png)

### Light theme

![XMarket dashboard in light mode](docs/images/light-theme.png)

### Mobile dashboard

<img src="docs/images/mobile.png" alt="XMarket responsive mobile dashboard" width="320" />

</details>

The image files are included in `docs/images/`, so they display on GitHub without an external image host.

## Technology stack

| Layer             | Technologies                                                                |
| ----------------- | --------------------------------------------------------------------------- |
| Frontend          | React 19, TypeScript, Vite, React Router                                    |
| Styling/UI        | Tailwind CSS, custom design tokens, Lucide icons, reusable components       |
| Client data/state | TanStack Query, Zustand, React Hook Form, Zod                               |
| Charts            | TradingView Lightweight Charts                                              |
| Backend           | Node.js, Express 5, TypeScript, WebSocket                                   |
| Database          | PostgreSQL, Prisma ORM                                                      |
| Authentication    | Firebase Authentication/Admin SDK, JWT cookies, Argon2 for native passwords |
| Background jobs   | Redis, BullMQ                                                               |
| Integrations      | Finnhub, Twelve Data, Gemini or OpenAI, optional SMTP                       |
| Testing           | Vitest, Testing Library, Supertest, Playwright, Node test runner            |
| Deployment        | Docker Compose, Caddy HTTPS proxy, GitHub Actions, GHCR                     |

## Requirements

- **Node.js 24.x**, using a recent patch release, with npm.
- **Git** to clone and push the repository.
- **PostgreSQL**: use the included local launcher, Docker, or your own server.
- **Redis** for background price alerts.
- Internet access and provider accounts for market data, charts, Google sign-in, and AI.
- **Docker Desktop/Engine** if you choose container-based services/deployment.

Commands below use **Windows PowerShell** with `npm.cmd`. On macOS/Linux, use `npm` instead and adjust local file paths.

## Quick start

### 1. Get the project

Replace `YOUR_USERNAME` with the GitHub repository owner:

```bash
git clone https://github.com/YOUR_USERNAME/xmarket.git
cd xmarket
```

If you already have the project locally, open a terminal in its root folder:

```powershell
cd D:\PROJECTS\xmarket
```

### 2. Install and initialize

Stop existing app/database processes using this project's `node_modules` before reinstalling, especially on Windows. Continue only after each command succeeds.

```powershell
npm.cmd ci
npm.cmd run setup
npm.cmd run db:generate
```

`setup` creates root `.env` from [.env.example](.env.example), generates a local JWT secret, and preserves an existing `.env`. Firebase SDK dependencies are already included; you do not need a separate `npm install firebase` command.

### 3. Configure the integrations

Open the **root `.env`**, beside `package.json`, and follow [API setup](#get-your-api-keys) and [Firebase authentication](#firebase-authentication).

You can start without external keys to use native accounts and saved records. Quotes, charts, Google sign-in, and AI need their corresponding integrations. Firebase requires both its browser settings and backend Admin credentials.

### 4. Start PostgreSQL

Choose **one** database option.

**Option A: included local PostgreSQL launcher**

In **terminal 1**, run this and leave it open:

```powershell
npm.cmd run db:local
```

Wait for the ready message. Its development-only connection is:

```dotenv
DATABASE_URL=postgresql://xmarket:xmarket@localhost:5432/xmarket
```

Data persists in the ignored `.local-postgres/` directory. This launcher is for local development.

**Option B: Docker PostgreSQL and Redis**

With Docker running:

```powershell
docker compose up -d postgres redis
```

Both run in the background. Default database credentials match the URL above; Redis uses `redis://localhost:6379`. Do not run Docker PostgreSQL and `db:local` together on port 5432.

**Option C: existing PostgreSQL**

Create a database and set its connection URL in root `.env`. The local launcher's credentials do not apply to an external database.

### 5. Migrate and start the application

In **terminal 2**, from the project root:

```powershell
npm.cmd run db:migrate
npm.cmd run dev
```

Open **[http://localhost:5173](http://localhost:5173)**. Signed-out visitors see login first. Create an account or use **Continue with Google** after configuring Firebase.

| Service              | Local address                    |
| -------------------- | -------------------------------- |
| Frontend             | http://localhost:5173            |
| API health           | http://localhost:4000/api/health |
| Database readiness   | http://localhost:4000/api/ready  |
| Interactive API docs | http://localhost:4000/api/docs/  |
| PostgreSQL           | `localhost:5432`                 |
| Redis, when started  | `localhost:6379`                 |

Use `localhost` consistently; another hostname/IP changes the browser origin and can affect authentication.

### 6. Enable alert evaluation

With Redis running, open **terminal 3**:

```powershell
npm.cmd run worker
```

Alerts can be saved without the worker, but evaluation requires both Redis and the worker.

### Starting again on another day

With the included launcher, start `npm.cmd run db:local` in one terminal and `npm.cmd run dev` in another. Start the worker if using alerts. Stop foreground processes with Ctrl+C.

With Docker services, start `docker compose up -d postgres redis`, then the app and optional worker. Stop the background services with `docker compose stop postgres redis`.

Installation/setup is not needed every day. Use `npm.cmd ci` when the lockfile changes, `db:generate` after Prisma schema/client changes, and `db:migrate` when new migrations are available.

## Get your API keys

For the full experience, configure **Finnhub + Twelve Data + Firebase + one AI provider**. PostgreSQL and Redis do not require external API keys.

Provider-plan details were checked on **13 December 2026**. Quotas, models, and access can change; check the provider dashboard before relying on a free tier.

| Service                 | Purpose                                                  | Get it here                                                | Free option                                                                                                    |
| ----------------------- | -------------------------------------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Finnhub                 | Quotes, search, company details, news, live trades       | [Register](https://finnhub.io/register), then Dashboard    | [Free developer pricing](https://api.finnhub.io/pricing) currently lists 60 calls/minute                       |
| Twelve Data             | Historical charts                                        | [Sign up](https://twelvedata.com/), then account API keys  | Basic currently lists 8 credits/minute and 800/day; see [pricing](https://twelvedata.com/pricing)              |
| Firebase Authentication | Google/email sign-in                                     | [Firebase Console](https://console.firebase.google.com/)   | No-cost Spark/authentication options; see [pricing](https://firebase.google.com/pricing)                       |
| Gemini Developer API    | AI research assistant                                    | [AI Studio API keys](https://aistudio.google.com/api-keys) | Limited free access for eligible models/projects; see [pricing](https://ai.google.dev/gemini-api/docs/pricing) |
| OpenAI API              | Optional AI alternative                                  | [API keys](https://platform.openai.com/api-keys)           | Credits/billing depend on the account; free access is not guaranteed                                           |
| SMTP provider           | Native recovery/verification and the in-app resend route | Your email provider's SMTP settings                        | Provider-dependent; optional for Firebase's own email flows                                                    |

A free key does not guarantee every endpoint, exchange, live feed, or public data-distribution right. Check the provider's access and usage terms for your intended use.

### Finnhub: prices, search, company details, news, streaming

1. Register at [Finnhub](https://finnhub.io/register).
2. Sign in and open **Dashboard**.
3. Copy the API key. Finnhub documents Dashboard as the key location in its [API reference](https://finnhub.io/docs/api).
4. Add it to root `.env`:

```dotenv
FINNHUB_API_KEY=your-finnhub-api-key
```

One key powers the current Finnhub features; no separate news API key is needed. Endpoint/streaming access depends on your plan.

### Twelve Data: historical charts

1. Create a [Twelve Data](https://twelvedata.com/) account; select Basic if it meets your needs.
2. Open the account/dashboard **API keys** area.
3. Copy the key into root `.env`:

```dotenv
TWELVE_DATA_API_KEY=your-twelve-data-api-key
```

Twelve Data supplies chart values. Lightweight Charts draws them without a TradingView API key. Review [plan limits](https://twelvedata.com/pricing) for symbol, interval, and usage coverage.

### Gemini: AI insights

1. Open [Google AI Studio](https://aistudio.google.com/api-keys).
2. Select/import a Google Cloud project and create an API key.
3. Check that project's available models and quotas.
4. Add these values to root `.env`:

```dotenv
AI_PROVIDER=gemini
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-3.5-flash-lite
```

That model is the project's current default, not a guarantee of access for every account. If unavailable, select an accessible text-generation model and update `GEMINI_MODEL`. See Google's [key setup](https://ai.google.dev/gemini-api/docs/api-key), [models](https://ai.google.dev/gemini-api/docs/models), and [pricing](https://ai.google.dev/gemini-api/docs/pricing).

### OpenAI: optional AI alternative

Instead of Gemini, create an [OpenAI API key](https://platform.openai.com/api-keys), review billing, and set:

```dotenv
AI_PROVIDER=openai
OPENAI_API_KEY=your-openai-api-key
OPENAI_MODEL=gpt-4.1-mini
```

Use a model accessible to your account and compatible with this app's chat-completions adapter. Only the selected provider's key is needed. OpenAI API usage is billed separately from ChatGPT subscriptions; see the [official quickstart](https://developers.openai.com/api/docs/quickstart).

Restart the app after changing integration settings. Deployed frontends must be rebuilt when `VITE_*` values change.

## Firebase authentication

Google accounts, including Gmail addresses, sign in through **Firebase Authentication**. XMarket does not read Gmail and does not need the Gmail API, Firestore, Firebase Storage, or Firebase Hosting.

### 1. Create a project and web app

1. Open [Firebase Console](https://console.firebase.google.com/) and create/select a project.
2. In **Project settings → General**, register a **Web app** with the `</>` icon.
3. Copy these web configuration values into root `.env`:

```dotenv
VITE_FIREBASE_API_KEY=your-firebase-web-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project-id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_APP_ID=your-firebase-web-app-id
FIREBASE_PROJECT_ID=your-project-id
```

The four `VITE_FIREBASE_*` fields are public web-app identifiers, separate from private Admin credentials. Analytics and `measurementId` are not required.

### 2. Enable methods and domains

In **Authentication → Sign-in method**, enable **Google** and **Email/Password**. Choose a support email when requested.

In **Authentication → Settings → Authorized domains**, add `localhost` for development. At deployment, add your actual hostname, such as `app.your-domain.com`, without the protocol/path. You can retain localhost.

See Firebase's [Google sign-in](https://firebase.google.com/docs/auth/web/google-signin) and [email/password](https://firebase.google.com/docs/auth/web/password-auth) guides.

### 3. Configure backend Firebase Admin

In **Project settings → Service accounts → Firebase Admin SDK**, generate a private service-account JSON key. Save it **outside the repository**, then set its absolute path:

```dotenv
GOOGLE_APPLICATION_CREDENTIALS=C:/Users/YOUR_WINDOWS_USER/firebase-keys/xmarket-service-account.json
```

Keep `FIREBASE_PROJECT_ID` equal to the browser project's ID. Use forward slashes for a Windows path.

A deployed server can instead supply these fields through its environment/secret manager:

```dotenv
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_CLIENT_EMAIL=your-service-account-email
FIREBASE_PRIVATE_KEY="your-private-key-with-escaped-newlines"
```

Preserve the entire private key, including its header/footer, with escaped `\n` line breaks. Never prefix Admin credentials with `VITE_`. If using a JSON file in a container, explicitly mount it and use its container path; the Windows host path is not available automatically.

See the [Firebase Admin setup guide](https://firebase.google.com/docs/admin/setup).

### 4. Restart and sign in

Restart `npm.cmd run dev`, open http://localhost:5173, and select **Continue with Google**. The backend verifies the ID token and creates an HTTP-only application session. Portfolios/watchlists remain in PostgreSQL.

When all four Firebase browser values are present, the email login/registration and password-recovery UI uses Firebase too. Without them, Google sign-in is hidden and native email/password accounts remain available. New registrations require at least 12 password characters.

Native users are not automatically imported into Firebase. A verified Firebase identity with the same email can link an existing local account. After verifying an email, sign out and sign in again to refresh the application's verification status.

## Environment variables

Use [.env.example](.env.example) locally and [.env.production.example](.env.production.example) for hosting. Put real values only in your own private environment files.

### Core application and storage

| Variable            | Local example / purpose                                                                          |
| ------------------- | ------------------------------------------------------------------------------------------------ |
| `NODE_ENV`          | `development` locally; `production` for public hosting                                           |
| `APP_ORIGIN`        | `http://localhost:5173`; exact origin without path/trailing slash                                |
| `PORT`              | `4000`; backend port                                                                             |
| `DATABASE_URL`      | `postgresql://xmarket:xmarket@localhost:5432/xmarket`                                            |
| `REDIS_URL`         | `redis://localhost:6379`; alert queue                                                            |
| `JWT_SECRET`        | Generated by setup; at least 32 characters                                                       |
| `TRUST_PROXY`       | `0` locally; included production proxy uses `1`                                                  |
| `SERVE_FRONTEND`    | Unset locally; production serves the built website by default; `false` supports separate hosting |
| `ENABLE_API_DOCS`   | On locally and hidden by default in production                                                   |
| `POSTGRES_PASSWORD` | Docker local default `xmarket`; replace for production Compose                                   |

### Integrations

| Variable(s)                                                                                              | Used for                                                    |
| -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `FINNHUB_API_KEY`                                                                                        | Quotes, search, profiles, news, trade stream                |
| `TWELVE_DATA_API_KEY`                                                                                    | Historical charts                                           |
| `AI_PROVIDER`                                                                                            | `gemini` or `openai`; local template defaults to `openai`   |
| `GEMINI_API_KEY`, `GEMINI_MODEL`                                                                         | Selected Gemini integration                                 |
| `OPENAI_API_KEY`, `OPENAI_MODEL`                                                                         | Selected OpenAI integration                                 |
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` | Firebase browser configuration; set all four                |
| `FIREBASE_PROJECT_ID`                                                                                    | Firebase server project                                     |
| `GOOGLE_APPLICATION_CREDENTIALS`                                                                         | Admin service-account JSON path when using file credentials |
| `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`                                                          | Alternative Admin environment credentials                   |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`                                          | Application SMTP delivery                                   |

Only public browser configuration belongs in `VITE_*` values: Vite bundles these into frontend code. Keep market/AI keys, session secrets, SMTP passwords, and Firebase Admin credentials server-side.

## Email delivery

Firebase sends verification after Firebase registration and resets through the Firebase recovery UI. Configure its email templates in Firebase Console.

Native recovery/verification endpoints and **Settings → Send verification email** use the application's SMTP route. For those routes, supply your provider's actual settings:

```dotenv
SMTP_HOST=smtp.your-provider.com
SMTP_PORT=587
SMTP_USER=your-smtp-username
SMTP_PASS=your-smtp-password
MAIL_FROM="XMarket <noreply@your-domain.com>"
```

This example does not create a mailbox/SMTP account. Use a supported sender and provider settings. Without SMTP, those application email routes show an unavailable message.

## Run with Docker

For the **local full stack**, create/configure root `.env` first. Stop conflicting processes on ports 5432/4000/8080 as needed, then run:

```powershell
docker compose up --build
```

Open **http://localhost:8080**. This starts PostgreSQL, Redis, migrations, backend, frontend, and worker.

For Google sign-in in containers, use Admin environment fields or explicitly mount a service-account file. The Windows JSON path is not mounted automatically.

Local Compose uses development HTTP cookies. Do not set `NODE_ENV=production` for this plain-HTTP stack. Stop with Ctrl+C, or `docker compose stop` if started in the background. The database persists in its named volume.

## Using XMarket

1. **Sign in:** create an account or continue with Google.
2. **Research:** search companies/tickers and open stock details/charts.
3. **Watch:** create a watchlist, add symbols, and reorder them.
4. **Track:** create a portfolio and record real buy/sell quantities, prices, fees, and dates.
5. **Ask AI:** add optional symbols and portfolio context. Enabling portfolio context sends the included data to your selected AI provider.
6. **Set alerts:** choose a symbol, condition, and threshold; run the worker for evaluation.
7. **Review:** check notifications and change themes in the header/settings.

Portfolio balances come from your transactions and available quotes. Example holdings or brokerage balances are not inserted into a new account.

## How live prices work

- One backend Finnhub connection shares trade subscriptions across signed-in clients.
- Dashboard symbols, the active stock, watchlists, and holdings contribute up to **40 unique symbols per backend process**.
- Observed trades update quotes, estimated holdings, unrealized P&L, and allocation.
- If streaming disconnects/is unavailable, automatic **60-second** snapshots remain enabled while the backend reconnects.
- Historical requests have a separate cache; the chart is not guaranteed tick-by-tick OHLCV history.
- Cost basis and realized P&L change with transactions, not price ticks.
- Closed markets can retain the last actual trade. A connected stream does not guarantee a new price every second.

See [Live market data](docs/live-market-data.md).

## Project structure

```text
xmarket/
├── frontend/
│   ├── src/
│   │   ├── charts/             # Historical charts
│   │   ├── components/         # Shared UI, portfolio, notifications
│   │   ├── hooks/              # Live-market bridge
│   │   ├── layouts/            # App shell/navigation
│   │   ├── pages/              # Market, auth, workspace
│   │   ├── services/           # API/Firebase clients and calculations
│   │   ├── stores/             # Preferences and connection state
│   │   └── styles/             # Theme tokens and layout
│   ├── e2e/                   # Playwright scenarios
│   └── public/                # Logo/favicon
├── backend/
│   ├── src/
│   │   ├── config/            # Runtime environment and Prisma
│   │   ├── middleware/        # Authentication
│   │   ├── providers/         # Market data adapter
│   │   ├── routes/            # HTTP endpoints
│   │   ├── services/          # Accounting, AI, Firebase, live quotes
│   │   ├── jobs/              # Alert worker
│   │   └── websocket/         # Authenticated subscriptions
│   └── prisma/               # Schema and migrations
├── shared/                    # Shared type definitions
├── scripts/                   # Setup, database, verification, deployment
├── docs/images/               # README screenshots
├── deploy/                    # HTTPS and image-release overrides
├── .github/                   # CI/CD and Actions dependency updates
├── .env.example               # Safe local template
├── .env.production.example    # Safe production template
├── Dockerfile                 # Combined production image
├── docker-compose.yml         # Local full stack
└── compose.production.yml     # Production stack and HTTPS
```

## Architecture

```mermaid
flowchart LR
    UI["React browser app"] -->|"API and session cookies"| API["Express API"]
    UI -->|"Live quote WebSocket"| API
    UI -->|"Google / email sign-in"| Firebase["Firebase Authentication"]
    API -->|"Verify ID token"| Firebase
    API --> DB[("PostgreSQL / Prisma")]
    API --> Market["Finnhub / Twelve Data"]
    API --> AI["Gemini or OpenAI"]
    Worker["Alert worker"] --> Redis[("Redis / BullMQ")]
    Worker --> DB
    Worker --> Market
    API --> SMTP["Optional SMTP"]
```

Local Vite proxies `/api` and `/ws` to Express. In production, Node serves the compiled frontend, API, and WebSocket behind Caddy on one HTTPS origin.

## Commands and testing

Run commands from the project root.

| Command                        | Purpose                                                   |
| ------------------------------ | --------------------------------------------------------- |
| `npm.cmd ci`                   | Install locked dependencies                               |
| `npm.cmd run setup`            | Create local `.env` if missing                            |
| `npm.cmd run db:local`         | Run included PostgreSQL launcher                          |
| `npm.cmd run db:generate`      | Generate Prisma Client                                    |
| `npm.cmd run db:migrate`       | Apply committed migrations                                |
| `npm.cmd run dev`              | Start frontend/backend development servers                |
| `npm.cmd run worker`           | Start alert worker                                        |
| `npm.cmd run lint`             | Check frontend/backend code                               |
| `npm.cmd test`                 | Run backend/frontend tests                                |
| `npm.cmd run build`            | Compile backend/build frontend                            |
| `npm.cmd run verify`           | Lint, tests, build                                        |
| `npm.cmd run test:production`  | Verify actual compiled production server                  |
| `npm.cmd run test:deployment`  | Validate connection settings and mocked rollout/rollback  |
| `npm.cmd run test:e2e`         | Chromium browser scenarios                                |
| `npm.cmd run check:production` | Validate private `.env.production` settings               |
| `npm.cmd start`                | Run compiled backend; production also serves the frontend |
| `npm.cmd run format`           | Format source/docs                                        |

### Standard checks

```powershell
npm.cmd run verify
npm.cmd run test:production
npm.cmd run test:deployment
```

### Browser tests

Keep a development database available. Install Chromium once and run isolated servers so tests do not register accounts in your real Firebase project:

```powershell
npx.cmd playwright install chromium
$env:XMARKET_E2E_ISOLATED='true'
npm.cmd run test:e2e
```

Isolated servers use **5175/4005**. Persistence scenarios create test accounts/records in the configured development database. Financial responses and Firebase verification use test fixtures where appropriate.

### Database integration tests

These skip unless `TEST_DATABASE_URL` is set. Use a disposable database with migrations. With Docker PostgreSQL, create the test database once:

```powershell
docker compose exec postgres createdb -U xmarket xmarket_test
```

In a fresh test terminal, for that database:

```powershell
$env:TEST_DATABASE_URL='postgresql://xmarket:xmarket@localhost:5432/xmarket_test'
$env:DATABASE_URL=$env:TEST_DATABASE_URL
npm.cmd run db:migrate
npm.cmd test
```

Close that terminal afterward to discard its environment overrides. GitHub Actions creates an isolated database service for these checks. See [Verification scope](docs/verification.md) for local checks and external-service limits.

## Deployment

See [Production deployment](docs/production-deployment.md) for complete instructions. The included stack uses a Linux server, Docker, PostgreSQL, Redis, an alert worker, and Caddy HTTPS.

1. Copy `.env.production.example` to private `.env.production`.
2. Set your actual `DOMAIN` and exact HTTPS `APP_ORIGIN`.
3. Generate separate production JWT/database secrets; fill in database, provider, and Firebase credentials.
4. Add the deployed hostname to Firebase Authorized domains.
5. Configure DNS and ports 80/443.
6. Validate and start the stack.

Create the private production file only if it does not already exist:

```powershell
if (!(Test-Path .env.production)) {
  Copy-Item .env.production.example .env.production
}
```

Run the following command twice to generate separate values for `JWT_SECRET` and `POSTGRES_PASSWORD`:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

For the included Compose stack, set `DATABASE_URL` to `postgresql://xmarket:YOUR_GENERATED_DATABASE_PASSWORD@postgres:5432/xmarket`, using the same generated database password. Keep `REDIS_URL=redis://redis:6379`, `TRUST_PROXY=1`, and `ENABLE_API_DOCS=false`. Replace all example hostnames, secrets, and provider settings before running:

```powershell
npm.cmd run check:production
docker compose --env-file .env.production -f compose.production.yml config --quiet
docker compose --env-file .env.production -f compose.production.yml up --build -d
```

For a managed container host:

| Process           | Command                                  |
| ----------------- | ---------------------------------------- |
| Web               | `node backend/dist/server.js`            |
| Release migration | `node scripts/prisma.mjs migrate deploy` |
| Separate worker   | `node backend/dist/jobs/worker.js`       |

Supply the four public Firebase build arguments when building the image. A frontend-only static upload does not run Express, the database, worker, or persistent quote stream. Separately hosted frontends must route `/api` and `/ws` to a compatible backend.

## CI/CD with GitHub Actions

The workflow is [.github/workflows/ci.yml](.github/workflows/ci.yml).

```text
Git push / pull request
        |
        v
Lint + unit/API/database tests + build + browser checks
        |
        v
Linux image + database migration + website + Redis worker checks
        |
        v
Successful default-branch push with CD_ENABLED=true
        |
        v
Publish immutable image to GitHub Container Registry
        |
        v
SSH deploy -> migrate -> restart -> public health checks
        |
        v
Success, or attempt previous-app rollback on health failure
```

CI runs after the repository is pushed. Deployment stays skipped until its server/connection is configured. Local saves alone do not trigger a remote pipeline.

### One-time GitHub configuration

Under **Settings → Secrets and variables → Actions → Variables**, add:

| Variable                    | Value                                                |
| --------------------------- | ---------------------------------------------------- |
| `VITE_FIREBASE_API_KEY`     | Public Firebase web key                              |
| `VITE_FIREBASE_AUTH_DOMAIN` | Public Firebase auth domain                          |
| `VITE_FIREBASE_PROJECT_ID`  | Firebase project ID                                  |
| `VITE_FIREBASE_APP_ID`      | Firebase web app ID                                  |
| `APP_ORIGIN`                | Production HTTPS origin                              |
| `DEPLOY_HOST`               | Server hostname/IPv4                                 |
| `DEPLOY_USER`               | Linux deployment user                                |
| `DEPLOY_PORT`               | SSH port; default `22`                               |
| `DEPLOY_PATH`               | Server application directory; default `/opt/xmarket` |
| `CD_ENABLED`                | `true` after preparing the server/connection         |

Create the GitHub environment **production** and add its secrets:

| Secret               | Value                            |
| -------------------- | -------------------------------- |
| `DEPLOY_SSH_KEY`     | Dedicated deployment private key |
| `DEPLOY_KNOWN_HOSTS` | Verified SSH host-key entries    |

Put the completed private `.env.production` in `DEPLOY_PATH` on the server. Database/API/Admin secrets stay there rather than becoming frontend variables.

After setup, successful default-branch pushes deploy automatically. Pull requests do not deploy. Failed migrations stop before replacing the app; failed health checks attempt to restore the previous application image. Migrations/volumes are not automatically reversed.

See [CI/CD setup](docs/ci-cd.md) for registry access, server preparation, environment controls, and rollback.

## Upload this project to GitHub

### First upload to an empty repository

1. Create an empty repository in [your GitHub account](https://github.com/new), named `xmarket` or your preferred name.
2. Open a terminal in this project's root.
3. Review `git status --short`. Actual environment files, service-account JSON, database storage, dependencies, and build output should not be committed. Keep private credential files outside the repository.
4. Run:

```powershell
git init
git add .
git status --short
git commit -m "Initial XMarket project with documentation and CI/CD"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/xmarket.git
git push -u origin main
```

Replace the owner/repository with your actual URL. If `origin` exists, inspect `git remote -v` and use the correct remote. For a repository with commits, integrate on a branch/pull request rather than overwriting history.

Include **README.md and docs/images/**: screenshot links depend on that folder. Key values shown here are placeholders, not usable credentials.

### Later changes

```powershell
git add .
git commit -m "Describe your changes"
git push
```

Watch **Actions** for the run. Configure production once as above to deploy successful default-branch updates automatically.

## Troubleshooting

| Problem                                                  | Check                                                                                       |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| PowerShell blocks `npm.ps1`                              | Use `npm.cmd`/`npx.cmd`; no execution-policy change is needed                               |
| `EPERM` unlinking native modules during `npm ci`         | Stop app/local database terminals, then retry; do not continue after a failed installation  |
| `prisma`, `concurrently`, or `embedded-postgres` missing | Successfully rerun `npm.cmd ci` before later commands                                       |
| Port 5173/4000 occupied                                  | Check whether the app already runs; stop the earlier app before starting another            |
| Database connection refused                              | Start PostgreSQL, wait for readiness, verify `DATABASE_URL`                                 |
| Port 5432 occupied                                       | Do not run the included launcher and Docker PostgreSQL together                             |
| Docker engine unavailable                                | Start Docker Desktop/Engine, or use the local launcher                                      |
| Google button missing                                    | Set all four `VITE_FIREBASE_*` values and restart Vite                                      |
| Google login fails on a domain                           | Enable Google, authorize that hostname, allow the popup, verify matching Admin/web projects |
| Firebase works locally, fails in Docker                  | Mount the service-account file or use Admin environment fields                              |
| Email action unavailable                                 | Check whether it uses Firebase delivery or the application's SMTP route                     |
| Quotes/news unavailable                                  | Check Finnhub key, endpoint permissions, quotas, connectivity                               |
| Charts unavailable                                       | Check Twelve Data key, symbol/interval access, credit limits                                |
| AI unavailable                                           | Match `AI_PROVIDER` to the populated key; check model access/quota/billing and restart      |
| Prices unchanged                                         | Check timestamps, exchange status, stream/fallback, and whether a new trade occurred        |
| Portfolio values empty                                   | Create a portfolio and record holdings; valuation also needs quotes                         |
| Alerts absent                                            | Start Redis/worker, check the condition and in-app notifications                            |
| Tests use real Firebase                                  | Set `XMARKET_E2E_ISOLATED=true` for browser tests                                           |
| Database tests skipped                                   | Set `TEST_DATABASE_URL` to a migrated test database                                         |
| Production preflight fails                               | Replace template placeholders and supply the named settings                                 |
| Actions deployment skipped                               | Check default branch, `CD_ENABLED`, server variables, and environment secrets               |

## Current scope and limitations

- Portfolios support **USD**, without automatic FX conversion or corporate-action adjustments.
- SPY/QQQ/DIA are **ETF proxies**, not numerical S&P 500/Nasdaq 100/Dow Jones index values.
- Screener/mover results cover a configured ten-symbol US universe, not an entire exchange.
- Broader fundamentals, exchange-wide volume rankings, and historical portfolio equity are outside the current implementation.
- Provider permissions, quotas, timestamps, and licensing apply. `MAX` requests up to 5,000 historical bars, not guaranteed full listing history.
- Price alerts use in-app notifications; email price-alert delivery is not implemented.
- AI responses are educational interpretations and can contain mistakes.
- Multiple backend instances need coordinated streaming, caches, and rate limits before scaling.
- Public hosting, DNS, real OAuth/email delivery, and the first hosted pipeline run need the owner's external service configuration.

## Further documentation

| Guide                                                  | Contents                                    |
| ------------------------------------------------------ | ------------------------------------------- |
| [Setup](docs/setup-guide.md)                           | Local services and development              |
| [Firebase/free APIs](docs/firebase-and-free-apis.md)   | Authentication and integration details      |
| [Live market data](docs/live-market-data.md)           | Streaming and fallback                      |
| [Architecture](docs/architecture.md)                   | Boundaries/data flow                        |
| [Database design](docs/database-design.md)             | Schema and relationships                    |
| [API reference](docs/api-documentation.md)             | Endpoints/contracts                         |
| [Production deployment](docs/production-deployment.md) | HTTPS, containers, environment, updates     |
| [CI/CD](docs/ci-cd.md)                                 | GitHub settings, server connection, rollout |
| [Verification](docs/verification.md)                   | Local checks and external limits            |
| [Scope](docs/progress.md)                              | Implemented capabilities and remaining work |

## Contributing and license

Create a branch, make a focused change, run relevant checks, and open a pull request describing the result and validation.

No `LICENSE` file is included yet. Choose and add the intended license before describing this repository as open source.
