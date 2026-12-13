# Firebase login and free API setup

Signed-out visitors now go to `/auth` before opening any dashboard page. Existing sessions can continue into the workspace. Google sign-in works with Google accounts, including Gmail addresses. The app does not read Gmail and does not need the Gmail API.

## Create your Firebase project

1. Open [Firebase Console](https://console.firebase.google.com/) and create a project on the no-cost Spark plan. Analytics is optional.
2. In Project settings → General, register a **Web app** using the `</>` icon. Firebase Hosting and Firestore are not required.
3. Copy the Web app configuration into the **root `.env`**:

   ```dotenv
   VITE_FIREBASE_API_KEY=your-web-api-key
   VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your-project-id
   VITE_FIREBASE_APP_ID=your-web-app-id
   FIREBASE_PROJECT_ID=your-project-id
   ```

4. Under Authentication → Sign-in method, enable **Google** (choose a support email) and **Email/Password**.
5. Under Authentication → Settings → Authorized domains, add **localhost** and, later, your deployed domain. New projects may not include localhost automatically. Open the app at `http://localhost:5173`, rather than an arbitrary LAN IP.
6. Under Project settings → Service accounts → Firebase Admin SDK, generate a private service-account key. Save its JSON **outside the repository**, such as `C:/Users/Dinuka/firebase-keys/xmarket-service-account.json`. Never send this file in chat or place it in the frontend.
7. Set the absolute path in root `.env`:

   ```dotenv
   GOOGLE_APPLICATION_CREDENTIALS=C:/Users/Dinuka/firebase-keys/xmarket-service-account.json
   ```

   Alternatively, deployed servers can use FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY (a quoted value with escaped `\n` newlines) from their secret manager. Never prefix Admin credentials with VITE_. The Firebase Admin project must match the Web app project.

8. Keep PostgreSQL running, then run:

   ```powershell
   npm.cmd run db:generate
   npm.cmd run db:migrate
   npm.cmd run dev
   ```

Restart Vite after changing `.env`; deployed frontends need rebuilding because VITE_* values are bundled. The four Web app identifiers are public browser configuration. Service accounts, market API keys and AI keys remain server secrets.

Open http://localhost:5173, select **Continue with Google**, and choose your Google account. The backend verifies the Firebase token and issues HTTP-only application cookies. PostgreSQL continues storing portfolios and watchlists. Firebase client persistence is in memory; tokens are not saved in localStorage.

## Email login and existing accounts

When all four Firebase web fields are configured, email registration/login and password recovery use Firebase too. Firebase sends its verification/reset emails, so SMTP is unnecessary for these Firebase flows. Follow the verification email and sign in again to update the application's verification status. Google email identities are generally already verified.

Until Firebase is configured, local email/password login remains available and the Google button is hidden. Local accounts are not imported automatically into Firebase. To preserve an existing local account's portfolio, sign in with a **verified Firebase identity using the same email**. The backend will link it; unverified Firebase emails cannot link existing local accounts. After linking, the Firebase UID is the identity key.

Actual Google OAuth, Firebase email delivery and live provider calls require your project credentials. Automated tests use explicit verification fixtures; they do not claim to test your real Firebase project.

## Which free APIs are needed?

Choose one provider for each feature you want. You do not need every provider mentioned in the original plan.

| Feature                                        | Service and configuration                                                                                    | Free-plan limits                                                                                                                                                              |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Google/email login                             | [Firebase Authentication](https://firebase.google.com/pricing), fields above                                 | No-cost Google/email authentication options; Identity Platform lists a 50,000 MAU no-cost allowance. Phone/SMS is billed separately.                                          |
| Quotes, stock search, company details and news | [Finnhub](https://finnhub.io/), FINNHUB_API_KEY                                                              | Free developer key available; check dashboard rate limits, endpoint/instrument access, and license. Premium data remains unavailable.                                         |
| Historical charts                              | [Twelve Data Basic](https://twelvedata.com/pricing), TWELVE_DATA_API_KEY                                     | Currently 8 credits/minute and 800/day. Basic is for personal/internal use; public redistribution and commercial applications need appropriate licensing.                     |
| Educational AI                                 | [Gemini Developer API](https://ai.google.dev/gemini-api/docs/pricing), AI_PROVIDER=gemini and GEMINI_API_KEY | Limited free access for eligible models/regions. Quotas and availability change. Free-tier content may be used to improve Google products; do not send sensitive information. |
| Optional AI alternative                        | OpenAI, AI_PROVIDER=openai and OPENAI_API_KEY                                                                | Optional when using Gemini. API billing/credits depend on your account; do not assume unlimited free usage.                                                                   |
| Account/portfolio storage                      | Local PostgreSQL                                                                                             | No external API key, Firestore or Firebase database needed.                                                                                                                   |
| Background alerts                              | Local Redis/BullMQ                                                                                           | No alert-provider key; a running worker and market-provider quota are needed.                                                                                                 |

Free plans can support a small personal/development version, not unlimited public production usage. Data licensing may require payment even if an API key is free.

## Get your market keys

Sign up at [Finnhub](https://finnhub.io/) and [Twelve Data](https://twelvedata.com/), select free development plans where offered, and copy dashboard keys into root `.env`:

```dotenv
FINNHUB_API_KEY=your-finnhub-key
TWELVE_DATA_API_KEY=your-twelve-data-key
```

No separate Alpha Vantage, Polygon, FMP, TradingView, or news API key is required by the current adapters. Lightweight Charts renders the chart; Twelve Data supplies the values. Prices are never fabricated when a subscription does not allow a request.

## Enable the free AI option

Get a key from [Google AI Studio](https://aistudio.google.com/api-keys), check your account's model/region eligibility, and set:

```dotenv
AI_PROVIDER=gemini
GEMINI_API_KEY=your-gemini-key
GEMINI_MODEL=gemini-3.5-flash-lite
```

The model is configurable because availability can change; choose a supported free text model from your account if the example is unavailable. The app uses the documented [Gemini OpenAI-compatible API](https://ai.google.dev/gemini-api/docs/openai). An OpenAI key is not needed as well, and the app does not silently fall back to paid OpenAI calls if Gemini quota runs out.

## Troubleshooting

- Missing Google button: add all four VITE_FIREBASE_* fields and restart the frontend.
- Unauthorized domain: add localhost in Firebase Authorized domains.
- Popup blocked: allow popups for localhost.
- Operation not allowed: enable Google and Email/Password providers.
- Token verification error: check Admin credentials and matching project IDs.
- Existing email cannot link: verify the Firebase email first.
- Provider permission/quota failure: check the selected provider's entitlements, not unrelated API keys.

References: [Google sign-in](https://firebase.google.com/docs/auth/web/google-signin), [server token verification](https://firebase.google.com/docs/auth/admin/verify-id-tokens), [localhost authorization](https://firebase.google.com/docs/auth/faq-and-troubleshooting). Pricing checked December 12, 2026; confirm current terms before deployment.
