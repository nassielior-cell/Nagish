// SPDX-License-Identifier: MPL-2.0
import { test, expect } from '@playwright/test';
import { SOURCE } from '../site/model.ts';
for (const language of ['he', 'en'])
  for (const width of [320, 390, 1280])
    test(`help and self-hosting: ${language} ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      for (const path of ['', 'support/']) {
        await page.goto(`/${language}/${path}`);
        const link = page.locator('.home-support a');
        await expect(link).toBeVisible();
        await expect(link).toHaveAttribute('href', SOURCE);
        await expect(link).toHaveAttribute('rel', 'noreferrer noopener');
        await expect(page.locator('a[href^="mailto:"],img[src*="qr"]')).toHaveCount(0);
        await expect(page.locator('.footer-note a[href="https://www.mozilla.org/MPL/2.0/"]')).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          width,
        );
      }
    });
test('generated statement markup is independently checked with axe', async ({ page, context }) => {
  await page.goto('/en/statement/');
  await page.locator('#organization').fill('Example organization');
  await page.locator('#contact-email').fill('fixture@sample.local');
  await page
    .locator('#target')
    .fill('Engineering target: WCAG 2.2 AA. Owner verification pending.');
  const html = await page.locator('#statement-code').inputValue();
  const output = await context.newPage();
  await output.setContent(
    `<!doctype html><html lang="en"><head><title>Statement review</title></head><body><main>${html}</main></body></html>`,
  );
  const AxeBuilder = (await import('@axe-core/playwright')).default;
  const results = await new AxeBuilder({ page: output })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  expect(results.violations).toEqual([]);
});
