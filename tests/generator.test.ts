// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { validateConfig } from '../src/config.ts';
import { hostLanguage, resolveLanguage, languageStore } from '../src/language.ts';
import { statementURL } from '../src/url.ts';
import { deriveTheme, contrast, normalizeColor } from '../src/theme.ts';
import { snippet, statementHTML, escapeHTML, validateDraft } from '../site/model.ts';
const draft = {
  language: 'auto',
  defaultLanguage: 'he',
  color: '#67d4ed',
  position: 'left',
  offset: 24,
  statementUrl: '/pages/accessibility',
  statementChoice: 'existing',
} as const;
test('AUTO resolves supported regional languages, fallback, manual preference and fixed mode', () => {
  for (const value of ['he', 'he-IL', 'HE-il']) assert.equal(hostLanguage(value), 'he');
  for (const value of ['en', 'en-US', 'en-GB']) assert.equal(hostLanguage(value), 'en');
  for (const value of ['', 'fr', 'hebrew', 'english', null])
    assert.equal(hostLanguage(value), undefined);
  assert.equal(resolveLanguage('auto', 'he', 'en-US'), 'en');
  assert.equal(resolveLanguage('auto', 'en', 'fr'), 'en');
  assert.equal(resolveLanguage('auto', 'he', 'en', 'he'), 'he');
  assert.equal(resolveLanguage('en', 'he', 'he'), 'en');
  assert.equal(validateConfig({}).defaultLanguage, 'he');
});
test('manual language accepts only supported stored values, remains optional and resettable', () => {
  const memory = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => memory.get(k),
      setItem: (k: string, v: string) => memory.set(k, v),
      removeItem: (k: string) => memory.delete(k),
    },
  });
  const s = languageStore();
  assert.equal(s.read(), undefined);
  s.write('en');
  assert.equal(s.read(), 'en');
  memory.set('aw:language:v1', 'evil');
  assert.equal(s.read(), undefined);
  s.clear();
  assert.equal(memory.size, 0);
  languageStore(false).write('he');
  assert.equal(memory.size, 0);
});
test('statement addresses reject dangerous protocols, credentials, network paths and encoded controls', () => {
  for (const value of [
    'javascript:alert(1)',
    'data:text/html,<script>',
    'vbscript:evil',
    'http://example.com',
    '//evil.test',
    '/\\evil.test',
    '/%2f%2fevil.test',
    '/%5cevil',
    '/%00',
    '/%252f%252fevil.test',
    '/%255cevil',
    '/%250a',
    '/%22onclick=evil',
    'https://example.com/statement',
    'https://preview.example.org/statement',
    'https://store.sample.local/%00',
    'https:/store.sample.local/statement',
    'https://store.sample.local/bad%',
    'https://user:fixture@sample.local',
    '/x\n',
    '/x" data-evil="yes',
    '/bad%',
    'https://x.test/a b',
  ])
    assert.throws(() => statementURL(value), value);
  for (const value of [
    '/pages/accessibility',
    '/path?one=1&two=2',
    'https://store.sample.local/pages/accessibility',
  ])
    assert.equal(statementURL(value), value);
  assert.equal(statementURL(''), undefined);
});
test('snippet requires an explicit product decision and does not invent a statement', () => {
  assert.throws(() =>
    snippet({ ...draft, statementChoice: undefined }, 'https://store.sample.local'),
  );
  assert.throws(() => snippet({ ...draft, statementUrl: '' }, 'https://store.sample.local'));
  assert.throws(() => snippet({ ...draft, statementChoice: 'none' }, 'https://store.sample.local'));
  const code = snippet(
    {
      ...draft,
      statementChoice: 'none',
      statementAcknowledged: true,
      statementUrl: 'javascript:evil',
    },
    'https://store.sample.local',
  );
  assert.doesNotMatch(code, /data-aw-statement-url|javascript:/);
});
test('draft requires owner facts and valid contact; a name alone is insufficient', () => {
  assert.throws(() =>
    statementHTML('en', {
      organization: 'Owner',
      contact: { name: 'Owner', email: '', phone: '' },
    }),
  );
  assert.throws(() =>
    statementHTML('en', {
      organization: 'Owner',
      contact: { name: '', email: 'reader@example.com', phone: '' },
    }),
  );
  assert.throws(() =>
    statementHTML('en', {
      organization: 'Owner',
      contact: { name: '', email: '<img onerror=evil>', phone: '' },
    }),
  );
  assert.throws(() =>
    statementHTML('en', {
      organization: 'Owner',
      contact: { name: '', email: '', phone: 'Call me' },
    }),
  );
  assert.match(
    statementHTML('en', {
      organization: 'Owner',
      contact: { name: '', email: '', phone: '0000000' },
    }),
    /Owner contact/,
  );
});
test('strict colors derive safe text, hover, focus and borders even at extremes', () => {
  for (const value of ['red', '#fff', ' #123456', '#123456;evil', 'url(x)', null, {}])
    assert.throws(() => normalizeColor(value));
  for (const value of [
    '#ffffff',
    '#000000',
    '#67d4ed',
    '#a99be8',
    '#ffff00',
    '#ee0066',
    '#777777',
  ]) {
    const x = deriveTheme(value);
    assert.ok(contrast(x.accent, x.foreground) >= 4.5);
    assert.ok(contrast(x.hover, x.foreground) >= 4.5);
    assert.ok(contrast(x.ink, x.soft) >= 4.5);
    assert.ok(contrast(x.border, x.soft) >= 3);
    assert.ok(contrast(x.focus, '#ffffff') >= 4.5);
  }
});
test('snippet is short, validated, escaped, host independent and needs no site identifier', () => {
  const code = snippet(draft, 'https://preview.example.com');
  assert.ok(code.length < 500);
  assert.match(code, /data-aw-language="auto"/);
  assert.doesNotMatch(code, /data-site|supabase|JSON/);
  const quoted = snippet(
    { ...draft, statementUrl: '/statement?one=1&two=2' },
    'https://preview.example.com',
  );
  assert.match(quoted, /one=1&amp;two=2/);
  assert.throws(() => snippet({ ...draft, color: 'evil' }, 'https://preview.example.com'));
  assert.throws(() => snippet(draft, 'http://insecure.test'));
  assert.throws(() => validateDraft({ ...draft, offset: NaN }));
});
test('statement HTML escapes all supplied fields and never infers certification', () => {
  const attack = '<img src=x onerror=alert(1)><script>evil()</script>"&';
  const html = statementHTML('he', {
    organization: attack,
    target: attack,
    measures: [attack],
    limitations: [attack],
    evidence: attack,
    environments: [attack],
    physical: [attack],
    contact: { name: attack, email: 'fixture@sample.local', phone: '0000000' },
  });
  assert.doesNotMatch(html, /<img|<script|onerror="/);
  assert.match(html, /&lt;img/);
  assert.match(html, /dir="rtl"/);
  assert.throws(() => statementHTML('en', {}), /Incomplete draft/);
  const minimal = statementHTML('en', {
    organization: 'Owner site',
    contact: { name: '', email: 'fixture@sample.local', phone: '' },
  });
  assert.match(minimal, /Accessibility statement draft/);
  assert.match(minimal, /No assessment evidence was supplied/);
  assert.doesNotMatch(
    minimal,
    /Information not supplied|Known limitations|Tested environments|Last reviewed|Physical accessibility/,
  );
  assert.equal(escapeHTML('\'"<&>'), '&#39;&quot;&lt;&amp;&gt;');
});
test('prototype-like unknown fields do not enter the snippet or generated output', () => {
  const c = validateConfig(
    JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}'),
  );
  assert.equal(Reflect.get({}, 'polluted'), undefined);
  assert.equal(c.theme.accent, '#67d4ed');
});
