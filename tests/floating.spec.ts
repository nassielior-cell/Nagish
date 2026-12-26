// SPDX-License-Identifier: MPL-2.0
import { test, expect } from '@playwright/test';
for (const mode of ['top-layer', 'fixed-fallback'])
  test(`floating launcher above hostile content: ${mode}`, async ({ page }) => {
    if (mode === 'fixed-fallback')
      await page.addInitScript(() => {
        Object.defineProperty(HTMLElement.prototype, 'showPopover', {
          value: undefined,
          configurable: true,
        });
        Object.defineProperty(HTMLElement.prototype, 'hidePopover', {
          value: undefined,
          configurable: true,
        });
      });
    await page.goto('/lab/shopify.html');
    await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
    await page.evaluate(() => {
      document.body.style.transform = 'translateZ(0)';
      document.body.style.overflow = 'hidden';
      for (const [index, name] of [
        'fixed header',
        'sticky navigation',
        'overflow container',
        'floating cart',
        'cookie banner',
        'chat bubble',
        'mobile navigation',
      ].entries()) {
        const node = document.createElement('div');
        node.textContent = name;
        node.dataset.hostile = name;
        Object.assign(node.style, {
          position: index === 1 ? 'sticky' : 'fixed',
          zIndex: '2147483647',
          inset: '0',
          background: index % 2 ? '#ebe5e0' : '#e0ebec',
          overflow: 'hidden',
          transform: index === 2 ? 'translateZ(0)' : 'none',
        });
        document.body.append(node);
      }
      document.body.style.minHeight = '3000px';
    });
    const launcher = page.locator('[data-aw-root] .launcher');
    const before = await launcher.boundingBox();
    expect(before!.y).toBeGreaterThan(700);
    expect(
      await launcher.evaluate((node) => {
        const box = node.getBoundingClientRect();
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return hit === (node.getRootNode() as ShadowRoot).host;
      }),
    ).toBe(true);
    await page.evaluate(() => window.scrollTo(0, 1200));
    expect((await launcher.boundingBox())!.y).toBeCloseTo(before!.y, 0);
    await launcher.click();
    const panel = page.locator('[data-aw-root] .panel');
    await expect(panel).toBeVisible();
    expect(
      await panel.evaluate((node) => {
        const box = node.getBoundingClientRect();
        return (
          document.elementFromPoint(box.x + box.width / 2, box.y + 40) ===
          (node.getRootNode() as ShadowRoot).host
        );
      }),
    ).toBe(true);
    if (mode === 'top-layer') {
      expect(await launcher.evaluate((node) => node.matches(':popover-open'))).toBe(true);
      expect(await panel.evaluate((node) => node.matches(':popover-open'))).toBe(true);
    }
    await page.locator('[data-aw-root] .close').click();
    await expect(panel).toBeHidden();
  });
test('mobile safe offsets and right placement keep the launcher in the viewport', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/plain.html', async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()).replace(
        'data-aw-language="auto"',
        'data-aw-language="auto" data-aw-position="right" data-aw-offset="120"',
      ),
    });
  });
  await page.goto('/lab/plain.html');
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
  const box = await page.locator('[data-aw-root] .launcher').boundingBox();
  expect(844 - box!.y - box!.height).toBeGreaterThanOrEqual(120);
  expect(box!.x + box!.width).toBeLessThanOrEqual(378);
});
