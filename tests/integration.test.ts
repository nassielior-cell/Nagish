// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { transform } from 'esbuild';
import { integrationFile } from '../site/integration.ts';
import type { Draft } from '../site/model.ts';

const draft: Draft = {
  language: 'he',
  defaultLanguage: 'en',
  color: '#563830',
  position: 'right',
  offset: 120,
  statementChoice: 'existing',
  statementUrl: '/pages/הצהרת-נגישות?one=1&two=2',
};
for (const framework of ['react', 'next'] as const) {
  test(`complete ${framework} file compiles and includes every configuration value`, async () => {
    const file = integrationFile(draft, 'https://nagish-public.pages.dev', framework);
    await transform(file, { loader: 'jsx' });
    for (const value of [
      '#563830',
      '"he"',
      '"en"',
      '"right"',
      '"120"',
      draft.statementUrl,
      '/widget/loader.js',
      'anonymous',
      'no-referrer',
    ])
      assert.ok(file.includes(value), value);
    const none = integrationFile(
      { ...draft, statementChoice: 'none', statementAcknowledged: true },
      'https://nagish-public.pages.dev',
      framework,
    );
    assert.ok(!none.includes('data-aw-statement-url'));
    await transform(none, { loader: 'jsx' });
    assert.throws(() =>
      integrationFile(
        { ...draft, statementChoice: undefined },
        'https://nagish-public.pages.dev',
        framework,
      ),
    );
    assert.throws(() =>
      integrationFile(
        { ...draft, statementChoice: 'none', statementAcknowledged: false },
        'https://nagish-public.pages.dev',
        framework,
      ),
    );
    assert.throws(() =>
      integrationFile(
        { ...draft, statementUrl: 'javascript:alert(1)' },
        'https://nagish-public.pages.dev',
        framework,
      ),
    );
    assert.throws(() => integrationFile(draft, 'http://store.sample.local', framework));
    for (const statementUrl of [
      "/pages/owner's-statement",
      '/%22onclick=evil',
      '/%253cscript%253e',
    ])
      assert.throws(() =>
        integrationFile({ ...draft, statementUrl }, 'https://nagish-public.pages.dev', framework),
      );
  });
}
