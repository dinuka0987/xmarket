# XMarket UI redesign

The interface follows the supplied charcoal/orange reference images. Shared tokens in `src/styles/design-tokens.css` control surfaces, borders, typography, financial colors, spacing and light/dark appearances. `src/styles/app.css` styles the shared layout, all existing pages and responsive states.

The redesign adds a custom SVG X/trend brand, favicon and downloadable logo; grouped/collapsible navigation; mobile drawer; notification popover; refreshed login; portfolio summary cards; allocation visualization using the existing performance response; orange price charts with green/red candles; and native transaction/alert dialogs. Existing form submission handlers, authentication, APIs and database schema are retained.

No backend or provider code was changed. No production sample prices, chart series, news or market status were introduced. Unsupported metrics remain unavailable. Allocation requires complete current quote values and never substitutes missing prices with invented financial values. Browser fixtures under `e2e/redesign.spec.ts` are explicitly test-only.

Validation:

```powershell
npm.cmd run build -w frontend
npm.cmd run lint
npm.cmd run test -w frontend
npm.cmd run test:e2e -- frontend/e2e/redesign.spec.ts
```

Browser review covers all eleven workspace routes at 1440, 900 and 390 pixels, login-first behavior, light/dark appearance, sidebar collapse, notifications, drawer dismissal, dialogs, unchanged transaction submission payloads, and unavailable data. Review screenshots are written to ignored `artifacts/`. The UI respects prefers-reduced-motion and keeps horizontal scrolling inside financial tables.
