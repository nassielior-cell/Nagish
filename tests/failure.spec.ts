// SPDX-License-Identifier: MPL-2.0
import { test, expect } from '@playwright/test';
test('stylesheet failure removes widget and restores host adaptations', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('aw:prefs:v1:local', JSON.stringify({ contrast: true, textSize: 2 })),
  );
  await page.route('**/ui.css', (route) => route.abort());
  await page.goto('/lab/plain.html');
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('failed');
  await expect(page.locator('[data-aw-root]')).toHaveCount(0);
  expect(await page.locator('html').getAttribute('data-aw-preferences')).toBeNull();
  expect(
    await page.locator('[data-text]').evaluate((node) => getComputedStyle(node).fontSize),
  ).toBe('16px');
  await page.locator('[data-cart]').click();
  await expect(page.locator('[data-count]')).toHaveText('Cart: 1');
});
test('destroy during an in-flight bundle load settles readiness and allows reinitialization', async ({
  page,
}) => {
  let release: () => void = () => undefined;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/widget.js', async (route) => {
    await pending;
    await route.continue();
  });
  await page.goto('/lab/plain.html', { waitUntil: 'domcontentloaded' });
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('loading');
  await page.evaluate(() => {
    window.AccessibilityWidget?.destroy();
  });
  release();
  await page.evaluate(() => window.AccessibilityWidget?.ready);
  await expect(page.locator('[data-aw-root]')).toHaveCount(0);
  await page.unroute('**/widget.js');
  await page.evaluate(() => window.AccessibilityWidget?.init());
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
  await expect(page.locator('[data-aw-root]')).toHaveCount(1);
});
test('dangerous statement and color attributes reject safely without configuration requests', async ({
  page,
}) => {
  for (const attribute of [
    'data-aw-statement-url="javascript:alert(1)"',
    'data-aw-color="red;url(evil)"',
  ]) {
    await page.route('**/plain.html', async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body: (await response.text()).replace('data-aw-language="auto"', attribute),
      });
    });
    await page.goto('/lab/plain.html');
    await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('failed');
    await page.locator('[data-cart]').click();
    await expect(page.locator('[data-count]')).toHaveText('Cart: 1');
    await page.unroute('**/plain.html');
  }
});
test('runtime adaptation error unwinds mutations and keeps host functional', async ({ page }) => {
  await page.goto('/lab/plain.html');
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
  await page.locator('[data-aw-root] .launcher').click();
  await page.getByRole('button', { name: 'High contrast', exact: true }).click();
  await page.evaluate(() => {
    const original = window.getComputedStyle;
    window.getComputedStyle = (node, pseudo) => {
      if (node.hasAttribute('data-text')) throw new Error('Injected font read failure');
      return original(node, pseudo);
    };
  });
  await page.getByRole('button', { name: 'Increase text size', exact: true }).click();
  await expect(page.locator('[data-aw-root]')).toHaveCount(0);
  expect(await page.locator('html').getAttribute('data-aw-preferences')).toBeNull();
  await page.locator('[data-cart]').click();
  await expect(page.locator('[data-count]')).toHaveText('Cart: 1');
});
test('repeated lifecycle cycles leave one stylesheet and no stale fonts', async ({ page }) => {
  await page.goto('/lab/plain.html');
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
  await page.locator('[data-aw-root] .launcher').click();
  await page.getByRole('button', { name: 'Increase text size', exact: true }).click();
  for (let i = 0; i < 8; i++) {
    await page.evaluate(() => window.AccessibilityWidget?.destroy());
    expect(await page.locator('[data-text]').getAttribute('style')).toBeNull();
    await expect(page.locator('link[href$="adaptations.css"]')).toHaveCount(0);
    await page.evaluate(() => window.AccessibilityWidget?.init());
    await expect(page.locator('[data-aw-root]')).toHaveCount(1);
    await expect(page.locator('link[href$="adaptations.css"]')).toHaveCount(1);
  }
});
test('200 percent CSS zoom preserves panel reflow and host operation', async ({ page }) => {
  await page.goto('/lab/plain.html');
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
  await page.evaluate(() => {
    document.body.style.zoom = '2';
  });
  await page.locator('[data-aw-root] .launcher').click();
  const p = page.locator('[data-aw-root] .panel');
  expect(await p.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
  await page.locator('[data-aw-root] .close').click();
  await page.locator('[data-cart]').click();
  await expect(page.locator('[data-count]')).toHaveText('Cart: 1');
});
test('body transform contexts do not trap the launcher or panel', async ({ page }) => {
  await page.goto('/lab/plain.html');
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
  await page.evaluate(() => {
    document.body.style.transform = 'translateZ(0)';
    document.body.style.overflow = 'hidden';
  });
  await expect(page.locator('[data-aw-root] .launcher')).toBeInViewport();
  await page.locator('[data-aw-root] .launcher').click();
  await expect(page.locator('[data-aw-root] .close')).toBeInViewport();
});
test('fractional fonts and originally empty style attributes restore exactly', async ({ page }) => {
  await page.goto('/lab/plain.html');
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
  await page.locator('[data-text]').evaluate((node) => {
    node.style.fontSize = '17.333333px';
  });
  await page.locator('h1').evaluate((node) => node.setAttribute('style', ''));
  const before = await page.locator('main').evaluate((node) => node.outerHTML);
  await page.locator('[data-aw-root] .launcher').click();
  await page.getByRole('button', { name: 'Increase text size', exact: true }).click();
  await page.getByRole('button', { name: 'Reset all preferences', exact: true }).click();
  expect(await page.locator('main').evaluate((node) => node.outerHTML)).toBe(before);
});
test('blocked storage keeps preferences usable and reports session-only persistence', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new Error('Storage denied');
      },
    });
  });
  await page.goto('/lab/plain.html');
  await expect.poll(() => page.evaluate(() => window.AccessibilityWidget?.status)).toBe('ready');
  await page.locator('[data-aw-root] .launcher').click();
  await page.getByRole('button', { name: 'Readable font', exact: true }).click();
  await expect(page.locator('[data-aw-root] .saved')).toContainText('Browser storage unavailable');
  await expect(page.getByRole('button', { name: 'Readable font', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});
