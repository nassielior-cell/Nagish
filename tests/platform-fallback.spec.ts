// SPDX-License-Identifier: MPL-2.0
import { test, expect } from '@playwright/test';
for (const language of ['he', 'en'])
  test(`optional framework file failure and clipboard fallback ${language}`, async ({ page }) => {
    await page.route('**/assets/integration.js', (route) => route.abort());
    await page.goto(`/${language}/?platform=react`);
    await page.locator('#statement-none').check();
    await page.locator('#statement-acknowledgement').check();
    await expect(page.locator('#copy-code')).toBeEnabled();
    await expect(page.locator('#copy-integration')).toBeDisabled();
    await expect(page.locator('#framework-status')).toContainText(
      language === 'he' ? 'טוענים מחדש' : 'Reload',
    );
    await page.locator('#offset').selectOption('120');
    await expect(page.locator('#framework-status')).toContainText(
      language === 'he' ? 'טוענים מחדש' : 'Reload',
    );
    await page.unroute('**/assets/integration.js');
    await page.reload();
    await page.locator('#statement-none').check();
    await page.locator('#statement-acknowledgement').check();
    await expect(page.locator('#copy-integration')).toBeEnabled();
    await page.evaluate(() =>
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: () => Promise.reject(new Error('Clipboard denied')) },
      }),
    );
    await page.locator('#copy-integration').click();
    await expect(page.locator('#integration-code')).toBeVisible();
    await expect(page.locator('#integration-code')).toBeFocused();
    expect(
      await page
        .locator('#integration-code')
        .evaluate((el: HTMLTextAreaElement) => el.value.slice(el.selectionStart, el.selectionEnd)),
    ).toBe(await page.locator('#integration-code').inputValue());
    await expect(page.locator('#framework-status')).toContainText(
      language === 'he' ? 'הקוד נבחר' : 'Select and copy',
    );
    await expect(page.locator('#download-integration')).toBeEnabled();
  });
