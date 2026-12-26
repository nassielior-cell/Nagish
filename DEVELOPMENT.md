# Development and self-hosting

Follow the [local build instructions](README.md#how-to-run-locally). The build replaces `dist`. It also writes test inputs to `.cache` and `fixtures/next/generated`. Keep those paths free of other files.

## Serve independently

For a complete copy, set `origin` in [deploy/publication.json](deploy/publication.json) to your own HTTPS origin without a trailing slash. Use `prepared` for a staging build and `public` after review. Rebuild. Serve **only** `dist/site` at the origin root. Apply [the response headers](deploy/_headers) or equivalent rules on your server. Check canonical URLs, language routes, source links, support text, privacy terms and the generated script URL on HTTPS. The loopback build uses its local origin. HTTPS uses the configured origin.

For a widget-only installation, copy the complete `dist/site/widget` folder to `/widget`. Serve CSS, JavaScript, SVG and text with correct MIME types. A cross-origin deployment needs CORS on widget assets. The host policy must permit that origin for scripts, styles and images. Keep the existing CSP narrow. If blocked, test a same-origin installation.

This example uses a pinned loader on your own site. Use your own statement path and verify that it works.

```html
<!-- Nagish 0.5.9 · MPL-2.0 · https://github.com/nassielior-cell/Nagish/tree/v0.5.9 -->
<script defer crossorigin="anonymous" referrerpolicy="no-referrer"
  src="/widget/v/0.5.9/loader.js" data-aw-color="#563830"
  data-aw-language="auto" data-aw-default-language="en"
  data-aw-position="right" data-aw-offset="72"
  data-aw-statement-url="/accessibility/"></script>
```

A script runs with the host page's privileges. Review your copy and follow [usage and source distribution guidance](LICENSING.md). Use a staging page to check keyboard, touch targets and critical journeys after installation. A display preference cannot repair missing form labels.

## Updates

The generated embed uses `/widget/loader.js`. Revalidating this file lets a future release select a new runtime. The loader embeds the SHA-384 integrity value of the versioned JavaScript. This check does not authenticate the loader or styles themselves. The optional version-specific loader follows only its own folder.

Preserve old immutable folders and take a private snapshot of your deployment before an update. For changed code, increase the package version, update source links, notices and header rules, rerun [the tests](TESTING.md), then compare all files at reused URLs. Maintain a corresponding source copy for every release you distribute. Roll back by restoring the complete known-good deployment. This repository builds the current release only.
