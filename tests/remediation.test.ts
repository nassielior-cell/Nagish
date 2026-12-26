// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaults, validatePreferences, togglePreference } from '../src/preferences.ts';
import { invertRGB } from '../src/inversion.ts';
test('old v1 preferences migrate without losing existing settings; new fields default safely', () => {
  const old = validatePreferences({ textSize: 2, contrast: true, cursor: true, links: true });
  assert.equal(old.textSize, 2);
  assert.equal(old.contrast, true);
  assert.equal(old.cursor, true);
  for (const key of ['sepia', 'invert', 'blackYellow', 'blackCursor'] as const)
    assert.equal(old[key], false);
  assert.deepEqual(validatePreferences({ sepia: 'true', invert: 1 }), defaults());
});
test('last chosen page color and cursor win; media effects remain independent', () => {
  const p = defaults();
  for (const key of ['contrast', 'invert', 'blackYellow'] as const) {
    togglePreference(p, key);
    assert.equal(p[key], true);
    assert.equal([p.contrast, p.invert, p.blackYellow].filter(Boolean).length, 1);
  }
  togglePreference(p, 'sepia');
  togglePreference(p, 'grayscale');
  togglePreference(p, 'cursor');
  togglePreference(p, 'blackCursor');
  assert.equal(p.blackYellow && p.sepia && p.grayscale && p.blackCursor, true);
  assert.equal(p.cursor, false);
  togglePreference(p, 'blackCursor');
  assert.equal(p.blackCursor, false);
  const corrupt = validatePreferences({
    contrast: true,
    invert: true,
    blackYellow: true,
    cursor: true,
    blackCursor: true,
  });
  assert.equal(corrupt.blackYellow && corrupt.blackCursor, true);
  assert.equal(corrupt.contrast || corrupt.invert || corrupt.cursor, false);
});
test('solid sRGB inversion preserves alpha and refuses unsupported/invalid paint', () => {
  assert.equal(invertRGB('rgb(20, 50, 100)'), 'rgba(235, 205, 155, 1)');
  assert.equal(invertRGB('rgba(255, 0, 60, 0.5)'), 'rgba(0, 255, 195, 0.5)');
  for (const value of [
    'transparent',
    'rgba(0, 0, 0, 0)',
    'color(display-p3 1 0 0)',
    'rgb(300 0 0)',
    'url(evil)',
  ])
    assert.equal(invertRGB(value), undefined);
});
