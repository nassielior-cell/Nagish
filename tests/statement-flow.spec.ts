// SPDX-License-Identifier: MPL-2.0
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
for (const language of ['he', 'en'])
  for (const width of [320, 390, 1280])
    test(
      'explicit statement decision, exact clipboard and real preview ' + language + ' ' + width,
      async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        const errors: string[] = [],
          external: string[] = [];
        page.on('pageerror', (e) => errors.push(e.message));
        page.on('request', (r) => {
          if (new URL(r.url()).hostname !== '127.0.0.1') external.push(r.url());
        });
        await page.goto('/' + language + '/');
        await expect(page.locator('#copy-code')).toBeDisabled();
        await expect(page.locator('#installation-code')).toHaveValue('');
        await page.locator('#open-preview').click();
        const root = page.frameLocator('#preview').locator('[data-aw-root]');
        await expect(root.locator('.panel')).toBeVisible();
        await expect(root.locator('.statement-link, article,.back')).toHaveCount(0);
        await page.locator('#statement-existing').focus();
        await page.keyboard.press('Space');
        await expect(page.locator('#statement-url')).toBeVisible();
        await expect(page.locator('#copy-code')).toBeDisabled();
        await expect(page.locator('#statement-url')).toHaveAttribute('aria-invalid', 'true');
        await page.locator('#statement-url').fill('/pages/הצהרת-נגישות');
        await expect(page.locator('#copy-code')).toBeEnabled();
        await expect(root.locator('.statement-link')).toBeVisible();
        await root.locator('.statement-link').focus();
        await page.keyboard.press('Enter');
        await expect(page.locator('#preview-status')).toContainText('/pages/הצהרת-נגישות');
        const withUrl = await page.locator('#installation-code').inputValue();
        expect(withUrl).toContain('data-aw-statement-url="/pages/הצהרת-נגישות"');
        await page.evaluate(() =>
          Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: {
              writeText: (value: string) => {
                Reflect.set(window, 'statementClipboard', value);
                return Promise.resolve();
              },
            },
          }),
        );
        await page.locator('#copy-code').click();
        expect(await page.evaluate(() => Reflect.get(window, 'statementClipboard'))).toBe(withUrl);
        await page.locator('#statement-none').check();
        await expect(page.locator('#copy-code')).toBeDisabled();
        await expect(page.locator('#statement-url')).toBeHidden();
        await expect(root.locator('.statement-link, article,.back')).toHaveCount(0);
        await expect(page.locator('#statement-none-fields a')).toHaveAttribute(
          'href',
          '/' + language + '/statement/',
        );
        await page.locator('#statement-acknowledgement').check();
        await expect(page.locator('#copy-code')).toBeEnabled();
        const withoutUrl = await page.locator('#installation-code').inputValue();
        expect(withoutUrl).not.toContain('data-aw-statement-url');
        await page.locator('#copy-code').focus();
        await page.keyboard.press('Enter');
        expect(await page.evaluate(() => Reflect.get(window, 'statementClipboard'))).toBe(
          withoutUrl,
        );
        await page.locator('#statement-existing').check();
        await expect(root.locator('.statement-link')).toBeVisible();
        await page.locator('#statement-url').fill('https://example.com/statement');
        await expect(page.locator('#copy-code')).toBeDisabled();
        await expect(root.locator('.statement-link')).toHaveCount(0);
        await page.locator('#statement-none').check();
        await expect(page.locator('#copy-code')).toBeEnabled();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        const axe = await new AxeBuilder({ page })
          .exclude('#statement-preview')
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'])
          .analyze();
        expect(axe.violations).toEqual([]);
        expect(external).toEqual([]);
        expect(errors).toEqual([]);
      },
    );
for (const language of ['he', 'en'])
  test(
    'meaningful owner draft, missing facts and optional sections ' + language,
    async ({ page }) => {
      const uploads: string[] = [];
      page.on('request', (r) => {
        if (r.method() !== 'GET') uploads.push(r.url());
      });
      await page.goto('/' + language + '/statement/');
      await expect(page.locator('#copy-statement')).toBeDisabled();
      await expect(page.locator('#statement-completeness')).toContainText(
        language === 'he' ? 'הטיוטה אינה שלמה' : 'Draft incomplete',
      );
      await expect(page.locator('#statement-code')).toHaveValue('');
      await expect(page.frameLocator('#statement-preview').locator('article')).toHaveCount(0);
      await page.locator('#organization').fill('Owner <script> & site');
      await expect(page.locator('#copy-statement')).toBeDisabled();
      await page.locator('#contact-email').fill('reader@example.com');
      await expect(page.locator('#copy-statement')).toBeDisabled();
      await page.locator('#contact-email').fill('fixture@sample.local');
      await expect(page.locator('#copy-statement')).toBeEnabled();
      const html = await page.locator('#statement-code').inputValue();
      expect(html).toContain('Owner &lt;script&gt; &amp; site');
      expect(html).toContain('fixture@sample.local');
      expect(html).not.toMatch(
        /<script|Information unavailable|Information not supplied|fully compliant|legally certified|protected from lawsuits/,
      );
      const frame = page.frameLocator('#statement-preview');
      await expect(frame.locator('article')).toHaveAttribute(
        'dir',
        language === 'he' ? 'rtl' : 'ltr',
      );
      await expect(frame.locator('article h1')).toContainText(
        language === 'he' ? 'טיוטת' : 'draft',
      );
      await expect(frame.locator('article section')).toHaveCount(3);
      await expect(frame.locator('article img,article script')).toHaveCount(0);
      await page.locator('#contact-email').fill('');
      await page.locator('#contact-phone').fill('0000000');
      await expect(page.locator('#copy-statement')).toBeEnabled();
      await page.locator('#contact-phone').fill('call the owner');
      await expect(page.locator('#copy-statement')).toBeDisabled();
      await expect(page.locator('#statement-code')).toHaveValue('');
      expect(uploads).toEqual([]);
    },
  );
test('absolute HTTPS statement action navigates to the supplied destination by keyboard', async ({
  page,
}) => {
  await page.route('**/lab/plain.html', async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()).replace(
        'data-aw-language="auto"',
        'data-aw-language="auto" data-aw-statement-url="https://store.sample.local/pages/accessibility"',
      ),
    });
  });
  await page.route('https://store.sample.local/pages/accessibility', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<h1>Owner destination</h1>' }),
  );
  await page.goto('/lab/plain.html');
  await page.locator('[data-aw-root] .launcher').click();
  await page.locator('[data-aw-root] .statement-link').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('https://store.sample.local/pages/accessibility');
  await expect(page.locator('h1')).toHaveText('Owner destination');
});
