// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backgroundKind } from '../src/contrast-media.ts';
test('only gradient-only computed backgrounds can be suppressed; image sources stay intact', () => {
  assert.equal(backgroundKind('none'), 'plain');
  for (const value of [
    'linear-gradient(rgb(0, 0, 0), rgb(255, 255, 255))',
    'repeating-conic-gradient(red, blue), radial-gradient(white, black)',
  ])
    assert.equal(backgroundKind(value), 'gradient');
  for (const value of [
    'url("a,b.png")',
    'linear-gradient(red,blue), url("product.png")',
    'image-set("product.avif" 1x)',
    'cross-fade(url(a),url(b),.5)',
    'paint(content)',
    'unknown-image()',
  ])
    assert.equal(backgroundKind(value), 'media');
});
