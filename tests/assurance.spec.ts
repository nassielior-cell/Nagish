// SPDX-License-Identifier: MPL-2.0
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
test('fixture server rejects Git metadata and encoded traversal outside public directories', async ({
  request,
}) => {
  for (const path of ['/.git/config', '/lab/%2e%2e%5c.git/config', '/dist/%2e%2e%5cpackage.json']) {
    const response = await request.get(path);
    expect([403, 404]).toContain(response.status());
  }
});
test('runtime SRI succeeds with generated hash and fails closed for altered code', async ({
  page,
}) => {
  await page.goto('/lab/plain.html');
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
  await expect(page.locator('[data-aw-root]')).toHaveCount(1);
  await page.route('**/widget.js', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()) + '\n/* altered asset */' });
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('failed');
  await page.locator('[data-cart]').click();
  await expect(page.locator('[data-count]')).toHaveText('Cart: 1');
});
test('axe closed launcher and combined preferences remain accessible', async ({
  page,
}, testInfo) => {
  await page.goto('/lab/plain.html');
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
  const results = [];
  for (const state of ['closed', 'combined']) {
    if (state === 'combined') {
      await page.locator('[data-aw-root] .launcher').click();
      for (const tile of await page.locator('[data-aw-root] .tile').all()) await tile.click();
    }
    const result = await new AxeBuilder({ page })
      .include('[data-aw-root]')
      .withTags([
        'wcag2a',
        'wcag2aa',
        'wcag21a',
        'wcag21aa',
        'wcag22a',
        'wcag22aa',
        'best-practice',
      ])
      .analyze();
    expect(result.violations).toEqual([]);
    results.push({
      state,
      violations: result.violations.length,
      passes: result.passes.length,
      incomplete: result.incomplete.map((rule) => rule.id),
    });
  }
  await testInfo.attach('axe-additional-states', {
    body: JSON.stringify(results),
    contentType: 'application/json',
  });
});
test('local initial-load impact includes an explicit no-loader comparison', async ({
  page,
}, testInfo) => {
  const collect = () =>
    page.evaluate(() => ({
      paint: performance
        .getEntriesByType('paint')
        .map((entry) => ({ name: entry.name, start: entry.startTime })),
      navigation: performance.getEntriesByType('navigation').map((entry) => ({
        domContentLoaded: (entry as PerformanceNavigationTiming).domContentLoadedEventEnd,
        load: (entry as PerformanceNavigationTiming).loadEventEnd,
      })),
      assets: performance
        .getEntriesByType('resource')
        .filter((entry) => entry.name.includes('/widget/'))
        .map((entry) => ({
          name: new URL(entry.name).pathname,
          start: entry.startTime,
          duration: entry.duration,
        })),
    }));
  const samples = [];
  for (let i = 0; i < 3; i++) {
    await page.route('**/plain.html', async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body: (await response.text()).replace(
          /<script[^>]*src="\/widget\/loader\.js"[^>]*><\/script>/,
          '',
        ),
      });
    });
    await page.goto('/lab/plain.html');
    await page.locator('[data-cart]').click();
    const baseline = await collect();
    expect(baseline.assets).toEqual([]);
    await page.unroute('**/plain.html');
    await page.goto('/lab/plain.html');
    await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
    await page.locator('[data-cart]').click();
    const widget = await collect();
    expect(widget.assets.some((asset) => asset.name.endsWith('widget.js'))).toBe(true);
    samples.push({ baseline, widget });
  }
  await testInfo.attach('load-comparison', {
    body: JSON.stringify(samples, null, 2),
    contentType: 'application/json',
  });
});
