// SPDX-License-Identifier: MPL-2.0
import { test, expect } from '@playwright/test';
test.beforeEach(({ browserName }) => {
  test.skip(
    browserName !== 'chromium' || process.platform !== 'win32',
    'Stable Windows Chromium visual baselines only.',
  );
});
for (const state of ['english', 'hebrew', 'mobile'])
  test(`visual panel ${state}`, async ({ page }) => {
    if (state === 'mobile') await page.setViewportSize({ width: 390, height: 844 });
    // These accepted baselines include the configured statement action.
    // Separate statement-flow checks cover the no-URL installation.
    await page.route('**/lab/*.html', async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body: (await response.text()).replace(
          'data-aw-language="auto"',
          'data-aw-language="auto" data-aw-statement-url="/lab/statement.html"',
        ),
      });
    });
    await page.goto(state === 'hebrew' ? '/lab/rtl.html' : '/lab/shopify.html');
    await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
    await page.locator('[data-aw-root] .launcher').click();
    await expect(page.locator('[data-aw-root] .panel')).toHaveScreenshot(`panel-${state}.png`, {
      animations: 'disabled',
    });
  });
test('visual custom violet site panel', async ({ page }) => {
  await page.route('**/plain.html', async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()).replace(
        'data-aw-language="auto"',
        'data-aw-language="auto" data-aw-color="#a99be8" data-aw-statement-url="/lab/statement.html"',
      ),
    });
  });
  await page.goto('/lab/plain.html');
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
  await page.locator('[data-aw-root] .launcher').click();
  await expect(page.locator('[data-aw-root] .panel')).toHaveScreenshot('panel-custom-violet.png', {
    animations: 'disabled',
  });
});
