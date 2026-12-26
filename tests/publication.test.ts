// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  publicationSettings,
  publicationMetadata,
  publicationHeaders,
} from '../site/publication.ts';
import { readFile } from 'node:fs/promises';

test('publication indexing rules preserve unique Pages security/header blocks', async () => {
  const source = await readFile('deploy/_headers', 'utf8');
  for (const status of ['prepared', 'public'] as const) {
    const headers = publicationHeaders(source, status);
    const rules = headers.split('\n').filter((line) => line.startsWith('/'));
    assert.equal(
      new Set(rules).size,
      rules.length,
      'Duplicate URL blocks discard earlier security headers on Pages',
    );
    assert.equal(headers.replace('  X-Robots-Tag: noindex, nofollow\n', ''), source);
    assert.match(headers, /Referrer-Policy: no-referrer/);
    assert.match(headers, /Content-Security-Policy:/);
    assert.match(
      headers,
      status === 'prepared' ? /\/\*\n {2}X-Robots-Tag:/ : /\/preview\/\*\n {2}X-Robots-Tag:/,
    );
  }
  assert.throws(() => publicationHeaders('', 'prepared'));
});

test('publication accepts only explicit root HTTPS origin and publication state', () => {
  assert.deepEqual(
    publicationSettings({ origin: 'https://nagish-public.pages.dev', status: 'prepared' }),
    { origin: 'https://nagish-public.pages.dev', status: 'prepared' },
  );
  for (const origin of [
    'http://example.com',
    'https://example.com/',
    'https://example.com/a',
    'https://u:fixture@sample.local',
    'javascript:alert(1)',
    'https://example.com?q=1',
  ])
    assert.throws(() => publicationSettings({ origin, status: 'prepared' }));
  for (const status of [null, 'approved', true])
    assert.throws(() => publicationSettings({ origin: 'https://example.com', status }));
});
test('prepared release remains non-indexed with stable canonical and language alternatives', () => {
  const settings = publicationSettings({
    origin: 'https://nagish-public.pages.dev',
    status: 'prepared',
  });
  const html = publicationMetadata('he', 'guides', settings);
  assert.match(html, /noindex, nofollow/);
  assert.match(html, /canonical" href="https:\/\/nagish-public.pages.dev\/he\/guides\//);
  assert.match(html, /hreflang="en" href="https:\/\/nagish-public.pages.dev\/en\/guides\//);
  assert.doesNotMatch(publicationMetadata('en', '', { ...settings, status: 'public' }), /noindex/);
});
