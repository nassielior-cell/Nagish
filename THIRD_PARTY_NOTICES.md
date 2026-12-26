# Third-party notices

The visitor runtime and its CSS contain no third-party dependencies. Launcher geometry and fixture illustrations are original; no competitor assets are used. System fonts are requested, not redistributed.

Build and test dependencies are not included in the visitor bundle:

- axe-core and @axe-core/playwright — Deque Systems, Inc.; **MPL-2.0**. Unmodified QA tooling. https://github.com/dequelabs/axe-core
- Playwright / @playwright/test — Microsoft Corporation; **Apache-2.0**. https://github.com/microsoft/playwright
- TypeScript — Microsoft Corporation; **Apache-2.0**. https://github.com/microsoft/TypeScript
- esbuild — Evan Wallace; **MIT**. https://github.com/evanw/esbuild
- React / React DOM — Meta Platforms, Inc. and affiliates; **MIT**. Compatibility SPA/Next.js fixtures only. https://github.com/facebook/react
- Next.js — Vercel, Inc.; **MIT**. The real compatibility host fixture only; excluded from the public website and visitor widget. https://github.com/vercel/next.js
- ESLint / typescript-eslint / globals / Prettier — their upstream contributors; **MIT**.
- @types packages — DefinitelyTyped contributors; **MIT**.
- sharp — Lovell Fuller and contributors, Apache-2.0. Optional image tooling used by Next.js. https://github.com/lovell/sharp

The lockfile records direct and transitive versions. Tools and their license files are installed separately via npm. This project does not redistribute those packages. See [source and license scope](https://github.com/nassielior-cell/Nagish/tree/v0.5.9).
