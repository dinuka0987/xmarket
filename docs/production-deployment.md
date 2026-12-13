# Deploy XMarket

XMarket now has a production server that serves the built React website, API and authenticated live-price WebSocket from one HTTPS origin. The root Dockerfile builds this server. The production Compose file adds PostgreSQL, Redis, the alert worker, database migrations and a Caddy HTTPS proxy.

The application source has passed local validation. No public deployment has been created. Container runtime verification still requires a running Docker engine; real Google OAuth, provider entitlements and email delivery must be verified on your actual domain.

For automated updates, follow [CI/CD setup](ci-cd.md). The release pipeline uses `deploy/compose.release.yml` to run a validated registry image, while this guide also supports building directly on the server.

## Prepare production settings

Copy `.env.production.example` to `.env.production`. Keep the resulting file private; it is excluded from Git and Docker build contexts. Keep your local `.env` for local development.

Set `DOMAIN` to your public hostname, for example `app.your-domain.com`, and `APP_ORIGIN` to the exact corresponding HTTPS origin, for example `https://app.your-domain.com`. Do not add a path or trailing slash. Point the domain's DNS records to the deployment server and allow inbound ports 80 and 443. Caddy obtains and renews certificates for the configured hostname when it is reachable. See [Caddy automatic HTTPS](https://caddyserver.com/docs/automatic-https).

Generate two separate secrets, one for `JWT_SECRET` and one for `POSTGRES_PASSWORD`:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Set `DATABASE_URL` to `postgresql://xmarket:YOUR_GENERATED_PASSWORD@postgres:5432/xmarket`, using the same password as `POSTGRES_PASSWORD`. The hexadecimal password produced above needs no URL escaping. Leave `REDIS_URL=redis://redis:6379` for the included private Redis service. Managed deployments can instead use their supplied PostgreSQL and Redis URLs.

Copy your existing Finnhub, Twelve Data and selected AI provider settings into the production environment. Supply the four public `VITE_FIREBASE_*` identifiers during the build. Changes to these four fields require rebuilding the frontend.

Configure Firebase Admin separately, using `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY`. Put the private key in a quoted environment value with escaped `\n` newlines, or use a hosting secret manager. Alternatively mount a service-account file at the path specified by `GOOGLE_APPLICATION_CREDENTIALS`; a Windows file path will not exist inside a Linux container. Service-account files and private keys are never frontend build arguments.

In Firebase Authentication, enable Google and Email/Password sign-in and add your production hostname to Authorized domains. You can retain localhost for development. Test Google sign-in on the final domain. See [Firebase Google authentication](https://firebase.google.com/docs/auth/web/google-signin).

Firebase sends its own registration verification and password-reset emails. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `MAIL_FROM` for the application's native-account recovery and verification routes. Missing delivery services produce a temporary-unavailability message for customers, with no setup instructions in the website.

Run the configuration check before deploying:

```powershell
npm.cmd run check:production
```

This checks settings without printing secrets or making paid provider calls. It cannot prove that credentials, DNS, mail delivery or subscriptions work remotely.

## Deploy the included stack

On the deployment server, after configuring `.env.production`:

```powershell
docker compose --env-file .env.production -f compose.production.yml config --quiet
docker compose --env-file .env.production -f compose.production.yml up --build -d
docker compose --env-file .env.production -f compose.production.yml ps
```

Open the HTTPS address in `APP_ORIGIN`. Caddy forwards HTTP and WebSocket traffic to the same application, preserving the session-cookie flow. See [Caddy reverse proxy](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy). PostgreSQL, Redis and the application port are private to the Compose network. Only the HTTPS proxy exposes public ports. Migrations run before the web server and worker start.

The worker checks alerts every minute. Live stock trades update through the shared Finnhub connection; unavailable streaming falls back to automatic snapshots. A closed market does not produce artificial price changes.

For a managed container host, build the same root Dockerfile with the four Firebase build arguments, set the production environment, run `node scripts/prisma.mjs migrate deploy` as the release command, and run `node backend/dist/server.js` as the web process. Run `node backend/dist/jobs/worker.js` as a separate worker using the same database and Redis. The application reads the platform's `PORT`. Set `TRUST_PROXY` to the verified number of reverse proxies in front of it; the included Caddy stack uses one.

## Verify the release

```powershell
npm.cmd run verify
npm.cmd run test:production
$env:XMARKET_E2E_ISOLATED='true'
npm.cmd run test:e2e
```

The isolated browser suite uses separate ports 5175/4005 and disables live Firebase/provider calls. Persistence tests create test accounts in the configured development database. Database integration tests additionally require `TEST_DATABASE_URL` pointing at a migrated test database.

After deployment, verify `/api/health` and `/api/ready`, then test Google login, email recovery, saving a watchlist, recording a transaction, charts, AI, alert notifications and logout. `/api/ready` checks PostgreSQL. Developer API documentation is hidden by default in production. Authenticated API responses are not cached; hashed frontend assets are cached, while application HTML is not.

Review service status with `docker compose --env-file .env.production -f compose.production.yml ps` and logs with `docker compose --env-file .env.production -f compose.production.yml logs --tail 100 web worker proxy`. Do not post logs or environment files containing credentials.

## Updates and data

Back up PostgreSQL and verify that the backup can be restored before applying schema changes. Keep production volumes when updating the application. Rebuild and repeat the deployment command to update the image. Reverting an application image does not automatically revert database migrations.

Use one web instance with the current shared quote hub. Multiple instances each open their own upstream market connection and have separate local rate limits and caches; horizontal scaling needs a shared market gateway and rate-limit storage. Provider access, quotas and data freshness remain dependent on your subscriptions. Portfolio accounting supports USD transactions and does not apply stock splits or currency conversion automatically.
