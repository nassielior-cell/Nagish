// SPDX-License-Identifier: MPL-2.0
import { expect, test } from '@playwright/test';
import { SOURCE } from '../site/model.ts';
import { readFile } from 'node:fs/promises';

test('self-hosted versioned loader mounts once and points to corresponding source', async ({
  page,
  request,
}) => {
  const origin = 'http://127.0.0.1:4173';
  const version = JSON.parse(await readFile('package.json', 'utf8')).version;
  const base = '/widget/v/' + version + '/';
  const mounted: string[] = [];
  page.on('request', (r) => mounted.push(r.url()));
  await page.route('**/self-hosted', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html lang="en"><head><title>Local</title></head><body><main><button>Example</button></main><script defer src="${base}loader.js"></script><script defer src="${base}loader.js"></script></body></html>`,
    }),
  );
  await page.goto('/self-hosted');
  const widget = page.locator('[data-aw-root]');
  await expect(widget).toHaveCount(1);
  await expect(widget.locator('.launcher')).toBeVisible();
  expect(mounted.filter((url) => url.endsWith(base + 'widget.js'))).toHaveLength(1);
  expect(mounted.every((url) => url.startsWith(origin + '/'))).toBe(true);
  expect(await (await request.get(base + 'loader.js')).text()).toContain(SOURCE);
  expect(await (await request.get('/widget/SOURCE.txt')).text()).toContain(SOURCE);
  expect(await (await request.get('/widget/LICENSE.txt')).text()).toBe(
    await readFile('LICENSE', 'utf8'),
  );
  await page.goto('/en/');
  await page.locator('#statement-none').check();
  await page.locator('#statement-acknowledgement').check();
  expect(await page.locator('#installation-code').inputValue()).toContain(SOURCE);
});
