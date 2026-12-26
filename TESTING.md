# Reproducing the checks

From a clean checkout with Node.js 22.18+ and npm, run the following in order.

```sh
npm ci --ignore-scripts --no-fund --no-audit
npm run lint
npm run typecheck
npm run test:unit
npm run build
npm run build:fixtures
npx playwright install chromium firefox webkit
npm run test:browser
```

The build enforces bundle budgets and checks the pre-existing 0.5.9 widget hashes. The Next.js fixture build disables framework telemetry. Set `NEXT_TELEMETRY_DISABLED=1` in your shell for the test server as well. Playwright needs ports 4173–4175 free on loopback and the browser system libraries installed. For a focused run use `npx playwright test tests/generator.spec.ts --project=chromium`.

The [integration tests](tests/generated-integration.spec.ts) mount generated React and Next.js files, navigate locally and use a simulated cart. [Host tests](tests/universal-hardening.spec.ts) check layout and interactions under display changes. [Statement tests](tests/statement-flow.spec.ts) exercise draft validation. Outgoing actions in navigation tests are intercepted locally.

Visual snapshots run only on Windows Chromium. Two historical comparisons per engine require optional frozen 0.5.6 and 0.5.8 asset directories under `dist/site/widget/v/`. They skip by default. To reproduce with trusted archived files, supply those directories after the build and set `NAGISH_LEGACY=1`. These comparisons deliberately reproduce old failures, then verify current behavior.

For a manual review, install on a disposable page, test English and Hebrew, switch direction, use Tab and Escape, vary text size and contrast, and check the form and cart with the panel closed. Reload, reset, then remove the script and reload. Inspect requests and storage before and after. Automated checks and viewport emulation cannot establish compliance or physical device behavior.
