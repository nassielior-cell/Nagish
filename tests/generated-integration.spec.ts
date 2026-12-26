// SPDX-License-Identifier: MPL-2.0
import { test, expect } from '@playwright/test';

for (const framework of ['react', 'next', 'pages'])
  for (const statement of ['with', 'without'])
    test(`generated ${framework} integration ${statement} statement: hydration, settings, navigation, Reset`, async ({
      page,
    }) => {
      const errors: string[] = [],
        consoleErrors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') consoleErrors.push(m.text());
      });
      await page.addInitScript(() =>
        localStorage.setItem('aw:prefs:v1:local', JSON.stringify({ textSize: 2, spacing: true })),
      );
      await page.goto(
        framework === 'react'
          ? `/dist/lab/integration-react-${statement}.html`
          : `http://127.0.0.1:4175/integration-${framework}/${statement}`,
      );
      const widget = page.locator('[data-aw-root]');
      await expect(widget).toHaveCount(1);
      await expect(widget.locator('.launcher')).toBeVisible();
      const script = page.locator('#nagish-widget-loader');
      await expect(script).toHaveCount(1);
      for (const [name, value] of Object.entries({
        'data-aw-color': '#563830',
        'data-aw-language': 'auto',
        'data-aw-default-language': 'en',
        'data-aw-position': 'right',
        'data-aw-offset': '72',
        crossorigin: 'anonymous',
        referrerpolicy: 'no-referrer',
      }))
        await expect(script).toHaveAttribute(name, value);
      await expect(page.locator('html')).toHaveAttribute('data-aw-preferences', /spacing/);
      expect(
        await page
          .locator('[data-integration-text]')
          .evaluate((el) => getComputedStyle(el).fontSize),
      ).not.toBe('16px');
      await page.getByRole('button', { name: 'Add item', exact: true }).click();
      await expect(page.getByRole('status').filter({ hasText: 'Items: 1' })).toBeVisible();
      await page
        .getByRole(framework === 'react' ? 'button' : 'link', { name: 'Change route', exact: true })
        .click();
      await expect(page.getByRole('heading', { name: 'Product', exact: true })).toBeVisible();
      await expect(widget).toHaveCount(1);
      await expect(script).toHaveCount(1);
      await expect(page.locator('html')).toHaveAttribute('data-aw-preferences', /spacing/);
      await widget.locator('.launcher').focus();
      await page.keyboard.press('Enter');
      await expect(widget.locator('.panel')).toBeVisible();
      await widget.getByRole('button', { name: 'Reset all preferences', exact: true }).click();
      await expect(page.locator('html')).not.toHaveAttribute('data-aw-preferences');
      expect(
        await page
          .locator('[data-integration-text]')
          .evaluate((el) => getComputedStyle(el).fontSize),
      ).toBe('16px');
      const action = widget.locator('.statement-link');
      if (statement === 'with') {
        const path = framework === 'react' ? '/lab/statement.html' : '/integration-statement';
        await expect(script).toHaveAttribute('data-aw-statement-url', path);
        await expect(action).toBeVisible();
        await action.focus();
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(new RegExp(path + '$'));
        expect((await page.locator('main,body').first().textContent())!.length).toBeGreaterThan(20);
      } else {
        await expect(script).not.toHaveAttribute('data-aw-statement-url');
        await expect(action).toHaveCount(0);
      }
      expect(errors).toEqual([]);
      expect(consoleErrors).toEqual([]);
    });
