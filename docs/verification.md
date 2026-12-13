# Local verification

Verified on Windows with Node 24 using a local PostgreSQL instance:

- Prisma client generation and initial migration deployment.
- 56 backend tests, including eight real PostgreSQL authenticated-flow tests, Firebase verification/linking fixtures, Gemini regressions, shared-stream reconnection, quote ordering, high/low preservation, request deduplication, production configuration validation and transaction dates on long-running servers.
- 14 frontend component/authentication/live-update tests, including safe sign-in messages and crash recovery.
- Ten Chromium scenarios: all workspace routes at three screen widths, navigation and dialogs, registration/login/logout, persisted watchlists/transactions/alerts, chart controls and zoom bounds, streamed prices/portfolio estimates without reloads, AI conversation history and customer-facing error states. The complete suite uses isolated local-auth test servers when `XMARKET_E2E_ISOLATED=true`.
- A real compiled production-server smoke check: direct SPA navigation (including dotted stock symbols), API/asset 404s, private API no-store responses, immutable asset caching, disabled developer docs, origin protection, Firebase popup headers and CSP. Production configuration preflight is exercised with valid and invalid settings without external calls or secret output.
- Strict TypeScript checks and frontend/backend production builds.
- ESLint checks.
- npm dependency audit: zero reported vulnerabilities after dependency updates.
- Both development and production Docker Compose configuration validation; container builds were not executed because the Docker engine was not running.
- Six CI/CD deployment regression checks passed: connection validation, HTTP smoke checks, successful rollout, migration failure, container-health failure and public-health failure. Rollout tests use mocked Docker/curl commands and verify application rollback without database resets.
- GitHub Actions workflow passed actionlint; the release Compose override and Bash deployment script passed configuration/syntax checks. The remote pipeline has not run because this local repository has no Git remote or deployment host connected yet.
- Desktop screenshot inspection and automated 390-pixel mobile overflow/navigation check.

Deterministic provider tests validate request/normalization/error behavior using test fixtures. Browser search/chart tests also use explicit fixtures and verify login-first routing. Real Google OAuth, Firebase email delivery, live financial/AI providers, SMTP delivery and Redis worker execution require configured services and are not claimed as verified. See firebase-and-free-apis.md for account setup.

The existing local Firebase service-account file is present and its project matches the configured Firebase project. Native SMTP is not configured. No public deployment has been created. The production configuration template intentionally contains placeholders and fails preflight until actual hosting settings are supplied; see [Production deployment](production-deployment.md).
