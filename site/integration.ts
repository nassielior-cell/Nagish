// SPDX-License-Identifier: MPL-2.0
import { snippet, validateDraft, type Draft } from './model.ts';

export type Framework = 'react' | 'next';
// JavaScript string literals, including untrusted statement URLs, never become source code.
const literal = (value: string) =>
  JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

export function integrationFile(raw: Draft, origin: string, framework: Framework): string {
  snippet(raw, origin); // Use precisely the same validation and explicit statement decision.
  const draft = validateDraft(raw);
  const src = new URL(origin).origin + '/widget/loader.js';
  const attributes: Record<string, string> = {
    'data-aw-color': draft.color,
    'data-aw-language': draft.language,
    'data-aw-default-language': draft.defaultLanguage,
    'data-aw-position': draft.position,
    'data-aw-offset': String(draft.offset),
    ...(draft.statementUrl ? { 'data-aw-statement-url': draft.statementUrl } : {}),
  };
  if (framework === 'next')
    return `'use client';\n// Nagish integration · MPL-2.0 · https://github.com/nassielior-cell/Nagish/tree/v0.5.9

import Script from 'next/script';

export default function NagishWidget() {
  return (
    <Script
      id="nagish-widget-loader"
      strategy="afterInteractive"
      src={${literal(src)}}
      crossOrigin="anonymous"
      referrerPolicy="no-referrer"
${Object.entries(attributes)
  .map(([name, value]) => `      ${name}={${literal(value)}}`)
  .join('\n')}
    />
  );
}
`;
  return `// Nagish integration · MPL-2.0 · https://github.com/nassielior-cell/Nagish/tree/v0.5.9\nimport { useEffect } from 'react';

export default function NagishWidget() {
  useEffect(() => {
    const src = ${literal(src)};
    if (document.getElementById('nagish-widget-loader') ||
        Array.from(document.scripts).some((script) => script.src === src)) return;
    const script = document.createElement('script');
    script.id = 'nagish-widget-loader';
    script.src = src;
    script.defer = true;
    script.crossOrigin = 'anonymous';
    script.referrerPolicy = 'no-referrer';
${Object.entries(attributes)
  .map(([name, value]) => `    script.setAttribute(${literal(name)}, ${literal(value)});`)
  .join('\n')}
    document.body.appendChild(script);
    // The site-wide widget stays mounted across routes and Strict Mode remounts.
  }, []);
  return null;
}
`;
}
