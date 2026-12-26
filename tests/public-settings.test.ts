// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { publicSettings } from '../site/settings.ts';
import { renderPage, pages } from '../site/render.ts';

test('public contact configuration publishes no placeholder or empty contact action in either locale', async () => {
  const settings = publicSettings(JSON.parse(await readFile('site/settings.json', 'utf8')));
  for (const language of ['he', 'en'] as const)
    for (const page of pages) {
      const html = renderPage(language, page, settings.accessibilityContactEmail);
      assert.doesNotMatch(html, /mailto:"|example\.com/);
      if (!settings.accessibilityContactEmail)
        assert.doesNotMatch(html, /mailto:|id="accessibility-contact"/);
      else {
        assert.ok(settings.accessibilityContactEmail);
        assert.ok(
          html.includes(`id="help-contact" href="mailto:${settings.accessibilityContactEmail}"`),
        );
        assert.match(html, /without a guaranteed response time|ללא זמן מענה מובטח/);
        assert.match(html, /professional accessibility certification|הסמכת נגישות מקצועית/);
      }
      assert.equal((html.match(/src="\/widget\/loader.js"/g) ?? []).length, 1);
      assert.match(html, /data-aw-language="auto" data-aw-default-language="he"/);
      assert.ok(html.includes(`data-aw-statement-url="/${language}/accessibility/"`));
      const empty = renderPage(language, page);
      assert.doesNotMatch(empty, /mailto:|id="accessibility-contact"/);
    }
});
test('configured public contact is localized with isolated address and exact safe mailto', () => {
  // Synthetic validation input only; this never sends email.
  const settings = publicSettings({ accessibilityContactEmail: 'accessibility+feedback@w3.org' });
  for (const language of ['he', 'en'] as const) {
    const html = renderPage(language, 'accessibility', settings.accessibilityContactEmail);
    assert.match(html, /id="accessibility-contact" href="mailto:accessibility\+feedback@w3\.org"/);
    assert.match(html, /<bdi>accessibility\+feedback@w3\.org<\/bdi>/);
    assert.match(
      html,
      language === 'he' ? /פנייה בנושא נגישות בדוא״ל/ : /Email accessibility feedback/,
    );
    assert.doesNotMatch(html, /not yet available|עדיין אינם זמינים/);
  }
});
test('public contact configuration rejects header injection, malformed and reserved placeholders', () => {
  for (const email of [
    null,
    42,
    'mailto:fixture@sample.local',
    'fixture@sample.local?subject=secret',
    'fixture@sample.local\r\nBcc:fixture@sample.local',
    '<script>@w3.org',
    'x@localhost',
    'x@example.com',
    'x@example.org',
    'x@x.invalid',
    'x@x.test',
    'x@x.example',
    'x@x..org',
    'x'.repeat(65) + '@w3.org',
  ])
    assert.throws(() => publicSettings({ accessibilityContactEmail: email }));
  assert.throws(() => publicSettings(null));
  assert.deepEqual(publicSettings({ accessibilityContactEmail: '   ' }), {
    accessibilityContactEmail: '',
  });
});
