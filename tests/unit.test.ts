// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { validateConfig } from '../src/config.ts';
import { defaults, validatePreferences, preferenceStore } from '../src/preferences.ts';
test('missing or malformed configuration has safe defaults', () => {
  for (const value of [
    null,
    undefined,
    [],
    4,
    '<script>',
    { siteId: '../bad', language: 'xx', placement: 'top', offset: Infinity },
  ]) {
    const c = validateConfig(value);
    assert.equal(c.siteId, 'local');
    assert.equal(c.language, 'auto');
    assert.equal(c.placement, 'right');
    assert.equal(c.offset, 24);
  }
});
test('validated identity and placement are bounded', () => {
  const c = validateConfig({ siteId: 'store_1', language: 'he', placement: 'left', offset: 99999 });
  assert.equal(c.siteId, 'store_1');
  assert.equal(c.language, 'he');
  assert.equal(c.placement, 'left');
  assert.equal(c.offset, 240);
  assert.equal(validateConfig({ offset: -10 }).offset, 16);
});
test('statement strings and lists are bounded; HTML remains inert plain text', () => {
  const c = validateConfig({
    statements: {
      en: {
        organization: 'a'.repeat(10000),
        measures: Array(100).fill('b'.repeat(3000)),
        contact: { email: '<img onerror=evil()>' },
      },
    },
  });
  assert.equal(c.statements.en?.organization.length, 500);
  assert.equal(c.statements.en?.measures.length, 20);
  assert.equal(c.statements.en?.measures[0]?.length, 1000);
  assert.equal(c.statements.en?.contact.email, '<img onerror=evil()>');
});
test('assessment status requires evidence and never defaults to conformant', () => {
  for (const status of ['assessed', 'partial', 'fully compliant', undefined])
    assert.equal(
      validateConfig({ statements: { en: { status } } }).statements.en?.status,
      'not-assessed',
    );
  assert.equal(
    validateConfig({
      statements: { en: { status: 'partial', evidence: 'Owner report, scope 2026' } },
    }).statements.en?.status,
    'partial',
  );
});
test('statement dates reject impossible calendar dates', () => {
  for (const updated of ['2026-99-99', '2026-02-30', 'yesterday', null])
    assert.equal(validateConfig({ statements: { en: { updated } } }).statements.en?.updated, '');
  assert.equal(
    validateConfig({ statements: { en: { updated: '2026-10-07' } } }).statements.en?.updated,
    '2026-10-07',
  );
});
test('preferences accept only bounded integers and actual booleans', () => {
  for (const textSize of [-2, 5, 1.1, NaN, Infinity, '2', null])
    assert.equal(validatePreferences({ textSize }).textSize, 0);
  for (const textSize of [-1, 0, 1, 2, 3, 4])
    assert.equal(validatePreferences({ textSize }).textSize, textSize);
  assert.deepEqual(validatePreferences({ contrast: 'true', cursor: 1, unknown: true }), defaults());
  assert.equal(validatePreferences({ contrast: true }).contrast, true);
});
test('preference store scopes only validated display preferences and reset removes them', () => {
  const memory = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => memory.set(k, v),
      removeItem: (k: string) => memory.delete(k),
    },
  });
  const store = preferenceStore('site-a');
  store.write({ ...defaults(), links: true });
  assert.equal(store.read().links, true);
  assert.equal(preferenceStore('site-b').read().links, false);
  assert.equal(memory.size, 1);
  store.clear();
  assert.equal(memory.size, 0);
});
test('corrupt and oversized storage fail safely', () => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => '{broken' },
  });
  assert.deepEqual(preferenceStore('corrupt').read(), defaults());
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => 'a'.repeat(5000) },
  });
  assert.deepEqual(preferenceStore('oversized').read(), defaults());
});
test('denied browser storage does not interrupt display preference operation', () => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get: () => {
      throw new Error('Denied');
    },
  });
  const store = preferenceStore('denied');
  assert.deepEqual(store.read(), defaults());
  assert.doesNotThrow(() => store.write(defaults()));
  assert.doesNotThrow(() => store.clear());
});
